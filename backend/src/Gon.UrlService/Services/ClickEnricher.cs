using System.Security.Cryptography;
using System.Text;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using UAParser;

namespace Gon.UrlService.Services;

public sealed class ClickEnricher(GeoLocator geo, IConfiguration config)
{
    private static readonly Parser UaParser = Parser.GetDefault();

    /// <summary>What a user agent tells us, parsed once. UA parsing is regex-heavy and the same few hundred UAs repeat constantly.</summary>
    private sealed record UaInfo(bool Bot, string Device, string? Browser, string? Os);
    private const int UaCacheSize = 10_000;
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, UaInfo> _uaCache = new();

    private UaInfo Describe(string ua)
    {
        if (_uaCache.TryGetValue(ua, out var cached)) return cached;
        var info = UaParser.Parse(ua);
        var result = new UaInfo(IsBot(info, ua), DeviceType(info, ua),
            Truncate(info.UA.Family is "Other" ? null : info.UA.Family, 60), Truncate(info.OS.Family is "Other" ? null : info.OS.Family, 60));
        if (_uaCache.Count >= UaCacheSize) _uaCache.Clear(); // crude but bounded; refills with the common UAs within seconds
        _uaCache[ua] = result;
        return result;
    }
    private readonly byte[] _salt = Encoding.UTF8.GetBytes(config["Analytics:VisitorSalt"] ?? config["Jwt:SigningKey"] ?? "gon");

    /// <summary>Returns null for crawlers and link-preview bots so they do not inflate click counts.</summary>
    public ClickEvent? Enrich(ClickSignal s)
    {
        var ua = s.UserAgent ?? string.Empty;
        var info = Describe(ua);
        if (info.Bot)
        {
            return null;
        }

        var (source, refHost) = TrafficSource.Classify(s.Referrer, ua);
        var (country, city) = geo.Locate(s.Ip, s.CountryHeader, s.CityHeader);

        return new ClickEvent
        {
            LinkId = s.LinkId,
            OccurredAt = s.OccurredAt,
            VisitorHash = Convert.ToHexStringLower(HMACSHA256.HashData(_salt, Encoding.UTF8.GetBytes($"{s.Ip}|{ua}"))),
            Source = Truncate(source, 40)!,
            ReferrerHost = Truncate(refHost, 255),
            Device = info.Device,
            Browser = info.Browser,
            Os = info.Os,
            Country = country,
            City = Truncate(city, 100),
        };
    }

    private static bool IsBot(ClientInfo info, string ua) => info.Device.IsSpider || LooksLikeBot(ua);

    /// <summary>Crawlers, link-preview fetchers and command-line clients.</summary>
    public static bool LooksLikeBot(string ua) =>
        ua.Length == 0
        || ua.Contains("bot", StringComparison.OrdinalIgnoreCase)
        || ua.Contains("facebookexternalhit", StringComparison.OrdinalIgnoreCase)
        || ua.Contains("Zalo-Crawler", StringComparison.OrdinalIgnoreCase)
        || ua.Contains("preview", StringComparison.OrdinalIgnoreCase)
        || ua.StartsWith("curl/", StringComparison.OrdinalIgnoreCase)
        || ua.StartsWith("Wget", StringComparison.OrdinalIgnoreCase);

    private static string DeviceType(ClientInfo info, string ua)
    {
        if (ua.Contains("iPad", StringComparison.Ordinal) || ua.Contains("Tablet", StringComparison.OrdinalIgnoreCase)
            || (ua.Contains("Android", StringComparison.Ordinal) && !ua.Contains("Mobile", StringComparison.Ordinal)))
        {
            return "tablet";
        }
        if (ua.Contains("Mobi", StringComparison.Ordinal) || info.OS.Family is "iOS" or "Android")
        {
            return "mobile";
        }
        return "desktop";
    }

    private static string? Truncate(string? v, int max) => v is null ? null : v.Length > max ? v[..max] : v;
}

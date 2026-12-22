using System.Net;
using MaxMind.GeoIP2;

namespace Gon.UrlService.Services;

/// <summary>Country/city lookup. Uses a MaxMind GeoLite2-City database when one is configured, otherwise the
/// CF-IPCountry / CF-IPCity headers that Cloudflare adds in front of the service.</summary>
public sealed class GeoLocator : IDisposable
{
    private readonly DatabaseReader? _reader;

    public GeoLocator(IConfiguration config, ILogger<GeoLocator> logger)
    {
        var path = config["GeoIp:DatabasePath"];
        if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
        {
            _reader = new DatabaseReader(path);
            logger.LogInformation("GeoLite2 database loaded from {Path}", path);
        }
    }

    public (string? Country, string? City) Locate(string? ip, string? countryHeader, string? cityHeader)
    {
        if (_reader is not null && IPAddress.TryParse(ip, out var address) && _reader.TryCity(address, out var r) && r is not null)
        {
            return (r.Country.IsoCode, r.City.Names.GetValueOrDefault("vi") ?? r.City.Name);
        }

        var country = countryHeader is { Length: 2 } c && c != "XX" && c != "T1" ? c.ToUpperInvariant() : null;
        var city = string.IsNullOrWhiteSpace(cityHeader) ? null : Uri.UnescapeDataString(cityHeader);
        return (country, city);
    }

    public void Dispose() => _reader?.Dispose();
}

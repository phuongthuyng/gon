namespace Gon.UrlService.Services;

public sealed class ShortLinkOptions
{
    /// <summary>Base of short links, e.g. https://gon.vn.</summary>
    public string ShortBaseUrl { get; set; } = "http://localhost:8080";
    /// <summary>Base of the web app used for the expired / not-found / unlock pages.</summary>
    public string WebBaseUrl { get; set; } = "http://localhost:8080";
    /// <summary>IANA time zone used for "today" and daily buckets.</summary>
    public string TimeZone { get; set; } = "Asia/Ho_Chi_Minh";
    public int FreeStatsDays { get; set; } = 30;
    public int ProStatsDays { get; set; } = 365;
    public int ExpiringSoonDays { get; set; } = 7;

    public IReadOnlyCollection<string> OwnHosts =>
        new[] { ShortBaseUrl, WebBaseUrl }.Select(u => Uri.TryCreate(u, UriKind.Absolute, out var x) ? x.Host : null)
            .OfType<string>().Where(h => h != "localhost").Distinct().ToArray();
}

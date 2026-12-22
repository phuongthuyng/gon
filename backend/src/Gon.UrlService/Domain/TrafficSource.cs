namespace Gon.UrlService.Domain;

/// <summary>Classifies where a click came from. In-app browsers (Zalo, Facebook, TikTok…) often send no Referer,
/// so the user agent is checked first.</summary>
public static class TrafficSource
{
    private static readonly (string Needle, string Source)[] UserAgentHints =
    [
        ("Zalo", "Zalo"),
        ("FBAN", "Facebook"), ("FBAV", "Facebook"), ("FB_IAB", "Facebook"),
        ("Messenger", "Messenger"),
        ("Instagram", "Instagram"),
        ("musical_ly", "TikTok"), ("BytedanceWebview", "TikTok"), ("TikTok", "TikTok"),
        ("Line/", "LINE"),
        ("Telegram", "Telegram"),
        ("LinkedInApp", "LinkedIn"),
    ];

    private static readonly (string Host, string Source)[] ReferrerHosts =
    [
        ("zalo.me", "Zalo"), ("zaloapp.com", "Zalo"),
        ("facebook.com", "Facebook"), ("fb.com", "Facebook"), ("fb.me", "Facebook"),
        ("messenger.com", "Messenger"),
        ("instagram.com", "Instagram"),
        ("tiktok.com", "TikTok"),
        ("youtube.com", "YouTube"), ("youtu.be", "YouTube"),
        ("t.co", "X"), ("twitter.com", "X"), ("x.com", "X"),
        ("linkedin.com", "LinkedIn"), ("lnkd.in", "LinkedIn"),
        ("t.me", "Telegram"), ("telegram.org", "Telegram"),
        ("reddit.com", "Reddit"),
        ("threads.net", "Threads"),
        ("mail.google.com", "Email"), ("outlook.live.com", "Email"), ("mail.yahoo.com", "Email"),
        ("google.", "Google"), ("bing.com", "Bing"), ("coccoc.com", "Cốc Cốc"), ("duckduckgo.com", "DuckDuckGo"),
    ];

    public static (string Source, string? ReferrerHost) Classify(string? referrer, string? userAgent)
    {
        string? host = null;
        if (!string.IsNullOrWhiteSpace(referrer) && Uri.TryCreate(referrer, UriKind.Absolute, out var uri))
        {
            host = uri.Host.StartsWith("www.", StringComparison.OrdinalIgnoreCase) ? uri.Host[4..] : uri.Host;
            host = host.ToLowerInvariant();
        }

        if (!string.IsNullOrEmpty(userAgent))
        {
            foreach (var (needle, source) in UserAgentHints)
            {
                if (userAgent.Contains(needle, StringComparison.OrdinalIgnoreCase))
                {
                    return (source, host);
                }
            }
        }

        if (host is null)
        {
            return ("Direct", null);
        }

        foreach (var (h, source) in ReferrerHosts)
        {
            if (h.EndsWith('.') ? host.StartsWith(h, StringComparison.Ordinal) || host.Contains("." + h, StringComparison.Ordinal)
                : host == h || host.EndsWith("." + h, StringComparison.Ordinal))
            {
                return (source, host);
            }
        }
        return (host.Length > 40 ? host[..40] : host, host);
    }
}

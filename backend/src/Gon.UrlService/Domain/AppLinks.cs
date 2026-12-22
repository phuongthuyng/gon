namespace Gon.UrlService.Domain;

/// <summary>An app that can open a destination directly on a phone.</summary>
/// <param name="Name">Shown on the "Đang mở …" page.</param>
/// <param name="AndroidPackage">Android package; opened through an intent:// URL with the web URL as fallback.</param>
/// <param name="IosUrl">Custom-scheme URL for iOS, or null when the app has no reliable scheme (the browser is used).</param>
public sealed record AppTarget(string Name, string AndroidPackage, string? IosUrl);

/// <summary>
/// Maps destinations to the apps Vietnamese users have installed (Shopee, TikTok, Lazada, Tiki, YouTube, Facebook,
/// Instagram). Android support is broad thanks to intent:// fallbacks; on iOS only apps with a stable URL scheme are
/// opened directly.
/// </summary>
public static class AppLinks
{
    private sealed record App(string Name, string[] Hosts, string AndroidPackage, Func<Uri, string?> Ios);

    private static readonly App[] Apps =
    [
        new("Shopee", ["shopee.vn", "s.shopee.vn", "shope.ee", "vn.shp.ee"], "com.shopee.vn", _ => null),
        new("TikTok", ["tiktok.com", "vt.tiktok.com", "vm.tiktok.com"], "com.ss.android.ugc.trill", _ => null),
        new("Lazada", ["lazada.vn", "s.lazada.vn"], "com.lazada.android", _ => null),
        new("Tiki", ["tiki.vn"], "vn.tiki.app.tikiandroid", _ => null),
        new("YouTube", ["youtube.com", "youtu.be"], "com.google.android.youtube", u => "youtube://" + u.Host + u.PathAndQuery),
        new("Facebook", ["facebook.com", "fb.com", "fb.watch"], "com.facebook.katana",
            u => "fb://facewebmodal/f?href=" + Uri.EscapeDataString(u.AbsoluteUri)),
        new("Instagram", ["instagram.com"], "com.instagram.android", _ => null),
    ];

    /// <summary>Supported app for this URL, if any (matches the host and its subdomains).</summary>
    public static string? AppName(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var u) ? Find(u)?.Name : null;

    /// <summary>The app to open for this visitor, or null when the browser should simply be redirected.</summary>
    public static AppTarget? Match(string url, string userAgent)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || Find(uri) is not { } app)
        {
            return null;
        }
        var android = userAgent.Contains("Android", StringComparison.OrdinalIgnoreCase);
        var ios = userAgent.Contains("iPhone", StringComparison.Ordinal) || userAgent.Contains("iPad", StringComparison.Ordinal);
        if (android)
        {
            return new AppTarget(app.Name, app.AndroidPackage, null);
        }
        if (ios && app.Ios(uri) is { } iosUrl)
        {
            return new AppTarget(app.Name, string.Empty, iosUrl);
        }
        return null;
    }

    /// <summary>intent:// URL that opens the app's handler for this https link, falling back to the web page.</summary>
    public static string AndroidIntent(string url, string package)
    {
        var u = new Uri(url);
        return $"intent://{u.Authority}{u.PathAndQuery}{u.Fragment}#Intent;scheme={u.Scheme};package={package};" +
               $"S.browser_fallback_url={Uri.EscapeDataString(url)};end";
    }

    private static App? Find(Uri uri)
    {
        var host = uri.Host.ToLowerInvariant();
        return Apps.FirstOrDefault(a => a.Hosts.Any(h => host == h || host.EndsWith("." + h, StringComparison.Ordinal)));
    }
}

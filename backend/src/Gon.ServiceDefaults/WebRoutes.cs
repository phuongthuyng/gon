namespace Gon.ServiceDefaults;

public static class WebRoutes
{
    /// <summary>Single-segment paths that belong to the web app and must never be treated as short codes.</summary>
    public static readonly string[] Pages =
    [
        "login", "register", "dashboard", "links", "stats", "qr", "settings", "account", "pricing", "upgrade",
        "forgot-password", "reset-password", "verify-email", "terms", "privacy", "report", "expired", "not-found",
        "unlock", "assets", "auth", "blocked", "about", "contact", "bio", "bulk", "admin", "developers", "invoices", "blog", "preview",
    ];

    /// <summary>Link-preview and search bots, which get server-rendered HTML for bio pages (the SPA needs JavaScript).</summary>
    public static bool IsPreviewBot(string? userAgent) =>
        !string.IsNullOrEmpty(userAgent) && PreviewBot.IsMatch(userAgent);

    private static readonly System.Text.RegularExpressions.Regex PreviewBot = new(
        "facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|WhatsApp|Zalo|Googlebot|bingbot|Applebot|"
        + "Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely|DuckDuckBot|YandexBot|coccocbot",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.Compiled);
}

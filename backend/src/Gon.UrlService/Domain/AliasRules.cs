using System.Text.RegularExpressions;

namespace Gon.UrlService.Domain;

public static partial class AliasRules
{
    public const int MinLength = 3;
    public const int MaxLength = 50;

    /// <summary>Paths used by the web app, the API or that could be mistaken for official pages.</summary>
    public static readonly HashSet<string> Reserved = new(StringComparer.OrdinalIgnoreCase)
    {
        "api", "app", "admin", "sitemap", "preview", "administrator", "assets", "static", "public", "health", "metrics", "status",
        "login", "logout", "register", "signup", "signin", "auth", "oauth", "callback", "sso",
        "dashboard", "links", "link", "stats", "analytics", "qr", "settings", "account", "profile", "billing",
        "pricing", "upgrade", "pro", "checkout", "payment", "payments",
        "forgot-password", "reset-password", "verify-email",
        "terms", "privacy", "legal", "about", "contact", "help", "support", "docs", "blog", "faq", "report",
        "expired", "not-found", "404", "500", "error", "unlock", "blocked",
        "bio", "bulk", "developers", "developer", "api-keys", "invoice", "invoices", "security", "webhooks",
        "gon", "www", "mail", "email", "root", "system", "official", "security", "null", "undefined",
        "favicon.ico", "robots.txt", "sitemap.xml", "manifest.json", "sw.js",
    };

    [GeneratedRegex("^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$")]
    private static partial Regex Pattern();

    public static string Normalize(string alias) => alias.Trim().ToLowerInvariant();

    /// <summary>Returns a Vietnamese error message, or null when the alias is acceptable.</summary>
    public static string? Validate(string alias)
    {
        if (alias.Length < MinLength || alias.Length > MaxLength)
        {
            return $"Alias cần dài từ {MinLength} đến {MaxLength} ký tự.";
        }
        if (!Pattern().IsMatch(alias))
        {
            return "Alias chỉ gồm chữ thường không dấu, số và dấu gạch ngang (không ở đầu hoặc cuối).";
        }
        if (alias.Contains("--"))
        {
            return "Alias không được chứa hai dấu gạch ngang liên tiếp.";
        }
        if (Reserved.Contains(alias))
        {
            return "Alias này được hệ thống giữ lại. Vui lòng chọn alias khác.";
        }
        return null;
    }
}

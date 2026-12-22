using System.Text.RegularExpressions;

namespace Gon.UrlService.Domain;

public static partial class BioRules
{
    public const int MaxItems = 30;
    public static readonly string[] Themes = ["brand", "light", "dark", "lime", "sunset"];

    [GeneratedRegex("^[a-z0-9](?:[a-z0-9._]{1,28}[a-z0-9])$")]
    private static partial Regex HandlePattern();

    private static readonly HashSet<string> Reserved =
    [
        "admin", "api", "gon", "support", "help", "login", "register", "dashboard", "settings", "bio", "about", "contact",
        "terms", "privacy", "report", "official", "root", "system", "www", "mail",
    ];

    public static string Normalize(string? handle) => (handle ?? string.Empty).Trim().TrimStart('@').ToLowerInvariant();

    public static string? Validate(string handle)
    {
        if (handle.Length is < 3 or > 30 || !HandlePattern().IsMatch(handle))
        {
            return "Tên trang dài 3–30 ký tự, gồm chữ thường không dấu, số, dấu chấm hoặc gạch dưới.";
        }
        if (handle.Contains("..", StringComparison.Ordinal) || Reserved.Contains(handle))
        {
            return "Tên trang này không dùng được.";
        }
        return null;
    }
}

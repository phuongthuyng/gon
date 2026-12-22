using System.Text.RegularExpressions;
using Gon.UrlService.Data;

namespace Gon.UrlService.Domain;

/// <summary>Validation and matching for tags, click limits and device/country redirect rules.</summary>
public static partial class LinkRules
{
    public const int MaxTags = 5;
    public const int MaxTagLength = 24;
    public const int MaxTargets = 5;
    public const int MaxClickLimit = 1_000_000;
    public static readonly string[] OsValues = ["ios", "android", "windows", "macos"];

    [GeneratedRegex(@"^[\p{L}\p{N}][\p{L}\p{N} _-]*$")]
    private static partial Regex TagPattern();

    [GeneratedRegex("^[A-Z]{2}$")]
    private static partial Regex CountryPattern();

    /// <summary>Lower-cases, trims and de-duplicates tags; returns an error message for invalid input.</summary>
    public static (string[] Tags, string? Error) NormalizeTags(IEnumerable<string>? input)
    {
        var tags = (input ?? []).Select(t => Regex.Replace(t.Trim().ToLowerInvariant(), @"\s+", " ")).Where(t => t.Length > 0).Distinct().ToArray();
        if (tags.Length > MaxTags) return ([], $"Tối đa {MaxTags} thẻ cho mỗi link.");
        if (tags.FirstOrDefault(t => t.Length > MaxTagLength || !TagPattern().IsMatch(t)) is { } bad)
            return ([], $"Thẻ \"{bad}\" không hợp lệ: tối đa {MaxTagLength} ký tự, gồm chữ, số, khoảng trắng, - hoặc _.");
        return (tags, null);
    }

    public static string? ValidateMaxClicks(int? max) =>
        max is null or (>= 1 and <= MaxClickLimit) ? null : $"Giới hạn lượt nhấp phải từ 1 đến {MaxClickLimit:N0}.";

    /// <summary>Checks kinds and values; URLs are checked by the caller (same rules as the main destination).</summary>
    public static string? ValidateTargets(IReadOnlyList<LinkTarget> targets)
    {
        if (targets.Count > MaxTargets) return $"Tối đa {MaxTargets} quy tắc chuyển hướng.";
        foreach (var t in targets)
        {
            if (t.Kind == "os" && !OsValues.Contains(t.Value)) return "Hệ điều hành phải là ios, android, windows hoặc macos.";
            if (t.Kind == "country" && !CountryPattern().IsMatch(t.Value)) return "Mã quốc gia gồm 2 chữ cái, ví dụ VN.";
            if (t.Kind is not ("os" or "country")) return "Loại quy tắc phải là os hoặc country.";
        }
        return null;
    }

    public static string? OsOf(string? userAgent)
    {
        if (string.IsNullOrEmpty(userAgent)) return null;
        if (userAgent.Contains("iPhone") || userAgent.Contains("iPad") || userAgent.Contains("iPod")) return "ios";
        if (userAgent.Contains("Android", StringComparison.OrdinalIgnoreCase)) return "android";
        if (userAgent.Contains("Windows")) return "windows";
        if (userAgent.Contains("Macintosh") || userAgent.Contains("Mac OS X")) return "macos";
        return null;
    }

    /// <summary>The destination for this visitor: the first rule that matches, otherwise the link's own URL.</summary>
    public static string Pick(string defaultUrl, IReadOnlyList<LinkTarget>? targets, string? userAgent, string? country)
    {
        if (targets is not { Count: > 0 }) return defaultUrl;
        var os = OsOf(userAgent);
        foreach (var t in targets)
        {
            if (t.Kind == "os" && t.Value == os) return t.Url;
            if (t.Kind == "country" && country is not null && t.Value.Equals(country, StringComparison.OrdinalIgnoreCase)) return t.Url;
        }
        return defaultUrl;
    }
}

using System.Text.RegularExpressions;

namespace Gon.UrlService.Domain;

public sealed record PixelIds(string? Facebook, string? TikTok)
{
    public bool Any => Facebook is not null || TikTok is not null;
}

public static partial class Pixels
{
    [GeneratedRegex("^[0-9]{10,20}$")]
    private static partial Regex FacebookId();

    [GeneratedRegex("^[A-Z0-9]{15,30}$")]
    private static partial Regex TikTokId();

    public static string? ValidateFacebook(string? id) =>
        string.IsNullOrWhiteSpace(id) || FacebookId().IsMatch(id.Trim()) ? null : "Pixel ID của Facebook gồm 10–20 chữ số.";

    public static string? ValidateTikTok(string? id) =>
        string.IsNullOrWhiteSpace(id) || TikTokId().IsMatch(id.Trim().ToUpperInvariant()) ? null : "Pixel ID của TikTok gồm 15–30 chữ cái in hoa và số.";
}

namespace Gon.ServiceDefaults;

/// <summary>Settings shared by every service that issues or validates access tokens.</summary>
public sealed class JwtOptions
{
    public const string Section = "Jwt";

    public string Issuer { get; set; } = "gon-auth";
    public string Audience { get; set; } = "gon-api";

    /// <summary>HMAC-SHA256 key. Must be at least 32 characters. Never commit it: set Jwt__SigningKey.</summary>
    public string SigningKey { get; set; } = string.Empty;

    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 30;
}

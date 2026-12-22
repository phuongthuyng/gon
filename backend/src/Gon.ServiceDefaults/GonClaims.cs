namespace Gon.ServiceDefaults;

public static class GonClaims
{
    public const string Plan = "plan";
    public const string EmailVerified = "email_verified";
    public const string Locale = "locale";
    public const string Role = "role";
    public const string AdminRole = "admin";
    public const string AdminPolicy = "admin";

    /// <summary>Admins are configured with Admin__Emails (comma separated); the role travels in the access token.</summary>
    public static bool IsAdmin(this System.Security.Claims.ClaimsPrincipal user) => user.HasClaim(Role, AdminRole);

    public static Guid? GetUserId(this System.Security.Claims.ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirst("sub")?.Value, out var id) ? id : null;
}

public static class Plans
{
    public const string Free = "free";
    public const string Pro = "pro";

    public const int FreeMonthlyLinkLimit = 50;
    public const int FreeBulkRows = 50;
    public const int ProBulkRows = 1000;
}

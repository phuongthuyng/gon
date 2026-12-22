namespace Gon.AuthService.Services;

/// <summary>Accounts with admin rights, from Admin__Emails (comma separated). Admins must have a verified email.</summary>
public sealed class AdminList(IConfiguration config)
{
    private readonly HashSet<string> _emails = new(
        (config["Admin:Emails"] ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
        StringComparer.OrdinalIgnoreCase);

    public bool IsAdmin(string? email) => email is not null && _emails.Contains(email);
}

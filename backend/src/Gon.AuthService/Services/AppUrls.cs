namespace Gon.AuthService.Services;

/// <summary>Public URL of the web app, used to build links in emails and payment redirects.</summary>
public sealed class AppUrls(IConfiguration config)
{
    public string Web { get; } = (config["App:PublicUrl"] ?? "http://localhost:8080").TrimEnd('/');

    public string VerifyEmail(Guid userId, string token) => $"{Web}/verify-email?uid={userId}&token={Uri.EscapeDataString(token)}";
    public string ResetPassword(string email, string token) => $"{Web}/reset-password?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(token)}";
    public string Dashboard => $"{Web}/dashboard";
    public string Billing => $"{Web}/settings/billing";
    public string BillingReturn => $"{Web}/settings/billing?status=success";
    public string BillingCancel => $"{Web}/settings/billing?status=cancelled";
}

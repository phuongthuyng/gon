using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Identity;

namespace Gon.AuthService.Data;

public sealed class AppUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string Locale { get; set; } = "vi";
    public string Plan { get; set; } = Plans.Free;
    public DateTimeOffset? PlanExpiresAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastLoginAt { get; set; }

    /// <summary>Set by an admin; a banned account cannot sign in or refresh its session.</summary>
    public DateTimeOffset? BannedAt { get; set; }
    public string? BanReason { get; set; }

    /// <summary>The PlanExpiresAt we last sent a renewal reminder for (one reminder per paid period).</summary>
    public DateTimeOffset? RenewalRemindedFor { get; set; }

    /// <summary>The plan that is actually in force right now (a lapsed Pro subscription falls back to Free).</summary>
    public string EffectivePlan(DateTimeOffset now) =>
        Plan == Plans.Pro && (PlanExpiresAt is null || PlanExpiresAt > now) ? Plans.Pro : Plans.Free;
}

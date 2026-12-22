using System.Collections.Concurrent;
using System.Security.Claims;
using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Services;

/// <summary>
/// Keeps url.user_profiles in step with the email / name / locale carried by the caller's access token, so
/// background jobs (weekly report, expiry warnings) can reach users without calling the auth service.
/// Runs at most every few hours per user and per process.
/// </summary>
public sealed class ProfileSync(IServiceScopeFactory scopes, TimeProvider clock, ILogger<ProfileSync> logger)
{
    private static readonly TimeSpan Every = TimeSpan.FromHours(6);
    private readonly ConcurrentDictionary<Guid, (DateTimeOffset At, string Fingerprint)> _seen = new();

    public async Task TouchAsync(ClaimsPrincipal user, CancellationToken ct)
    {
        if (!Guid.TryParse(user.FindFirstValue("sub"), out var id))
        {
            return;
        }
        var email = user.FindFirstValue("email");
        var name = user.FindFirstValue("name");
        var locale = user.FindFirstValue(GonClaims.Locale) ?? "vi";
        var verified = user.FindFirstValue(GonClaims.EmailVerified) == "true";
        var plan = user.FindFirstValue(GonClaims.Plan) ?? Plans.Free;
        var fingerprint = $"{email}|{name}|{locale}|{verified}|{plan}";
        var now = clock.GetUtcNow();
        if (_seen.TryGetValue(id, out var last) && last.Fingerprint == fingerprint && now - last.At < Every)
        {
            return;
        }
        _seen[id] = (now, fingerprint);

        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            var profile = await db.UserProfiles.FindAsync([id], ct);
            if (profile is null)
            {
                profile = new UserProfile { UserId = id };
                db.UserProfiles.Add(profile);
            }
            profile.Email = email;
            profile.DisplayName = name?.Length > 100 ? name[..100] : name;
            profile.Locale = locale;
            profile.EmailVerified = verified;
            profile.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            // API keys act with the owner's plan; keep it current (and so an expired Pro stops applying to keys too).
            await db.ApiKeys.Where(k => k.UserId == id && k.RevokedAt == null && k.Plan != plan)
                .ExecuteUpdateAsync(s => s.SetProperty(k => k.Plan, plan), ct);
        }
        catch (DbUpdateException ex)
        {
            // Two requests racing to create the same profile: the other one won, which is fine.
            logger.LogDebug(ex, "Profile sync for {UserId} skipped", id);
            _seen.TryRemove(id, out _);
        }
    }
}

using Gon.AuthService.Data;
using Gon.ServiceDefaults;
using Microsoft.EntityFrameworkCore;

namespace Gon.AuthService.Services;

/// <summary>
/// PayOS takes one-off payments, so Pro does not renew by itself. Seven days before a Pro period ends we email the user
/// once (per period) with a link to pay again. Claimed with a conditional UPDATE so it is sent once even with several instances.
/// </summary>
public sealed class RenewalReminders(IServiceScopeFactory scopes, IConfiguration config, TimeProvider clock, ILogger<RenewalReminders> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!(config.GetValue<bool?>("Email:JobsEnabled") ?? EmailProviders.Enabled(config))) return;
        await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        do
        {
            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Renewal reminder run failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<int> RunOnceAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AuthDbContext>();
        var email = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        var urls = scope.ServiceProvider.GetRequiredService<AppUrls>();
        var now = clock.GetUtcNow();
        var due = await db.Users
            .Where(u => u.Plan == Plans.Pro && u.PlanExpiresAt > now && u.PlanExpiresAt <= now.AddDays(7) && u.EmailConfirmed && u.BannedAt == null
                        && (u.RenewalRemindedFor == null || u.RenewalRemindedFor != u.PlanExpiresAt))
            .Take(100).ToListAsync(ct);
        var sent = 0;
        foreach (var u in due)
        {
            var claimed = await db.Users.Where(x => x.Id == u.Id && (x.RenewalRemindedFor == null || x.RenewalRemindedFor != x.PlanExpiresAt))
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.RenewalRemindedFor, x => x.PlanExpiresAt), ct);
            if (claimed == 0) continue;
            try
            {
                var (subject, html) = EmailTemplates.ProRenewal(u.DisplayName, u.PlanExpiresAt!.Value, urls.Billing);
                await email.SendAsync(u.Email!, subject, html, ct);
                sent++;
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Could not send renewal reminder to {UserId}", u.Id);
            }
        }
        return sent;
    }
}

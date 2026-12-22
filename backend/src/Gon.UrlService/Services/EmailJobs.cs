using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Gon.UrlService.Services;

/// <summary>
/// Hourly background job for the URL service's emails:
///  - "your links expire within 3 days" (one email per user, each link warned once);
///  - the weekly report, sent on Monday from 08:00 Vietnam time to users who kept it on.
/// Each email is claimed with a conditional UPDATE before sending, so two instances never send the same one.
/// Runs only when an email provider is configured (or Email:JobsEnabled=true), so nothing is marked sent in development.
/// </summary>
public sealed class EmailJobs(IServiceScopeFactory scopes, IConfiguration config, IOptions<ShortLinkOptions> options, TimeProvider clock,
    ILogger<EmailJobs> logger) : BackgroundService
{
    private const int Batch = 100;
    public static readonly TimeSpan VnOffset = TimeSpan.FromHours(7);

    private bool Enabled => config.GetValue<bool?>("Email:JobsEnabled") ?? EmailProviders.Enabled(config);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!Enabled)
        {
            logger.LogInformation("Email jobs are off: no email provider configured");
            return;
        }
        await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); // let the app finish starting
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Email job run failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<(int Expiry, int Weekly)> RunOnceAsync(CancellationToken ct, DateTimeOffset? at = null)
    {
        var now = at ?? clock.GetUtcNow();
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
        var email = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        return (await ExpiryWarningsAsync(db, email, now, ct), await WeeklyReportsAsync(db, email, now, ct));
    }

    private string Web(string path) => options.Value.WebBaseUrl.TrimEnd('/') + path;
    private string Short(string code) => options.Value.ShortBaseUrl.TrimEnd('/') + "/" + code;

    private async Task<int> ExpiryWarningsAsync(UrlDbContext db, IEmailSender email, DateTimeOffset now, CancellationToken ct)
    {
        var soon = now.AddDays(3);
        var due = await db.Links
            .Where(l => l.UserId != null && l.DisabledAt == null && l.ExpiryWarnedAt == null && l.ExpiresAt > now && l.ExpiresAt <= soon)
            .Join(db.UserProfiles.Where(p => p.Email != null && p.EmailVerified), l => l.UserId, p => p.UserId, (l, p) => new { l.Id, l.Code, l.Title, l.ExpiresAt, p.UserId, p.Email, p.DisplayName })
            .OrderBy(x => x.UserId).Take(Batch * 5).ToListAsync(ct);

        var sent = 0;
        foreach (var user in due.GroupBy(x => x.UserId))
        {
            var ids = user.Select(x => x.Id).ToList();
            // Claim: only links nobody else has warned about yet.
            var claimed = await db.Links.Where(l => ids.Contains(l.Id) && l.ExpiryWarnedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(l => l.ExpiryWarnedAt, now), ct);
            if (claimed == 0) continue;
            var first = user.First();
            var (subject, html) = EmailTemplates.LinksExpiring(first.DisplayName ?? "bạn",
                user.Select(x => new ExpiringLink(Short(x.Code), x.Title, x.ExpiresAt!.Value)).OrderBy(x => x.ExpiresAt).ToList(),
                Web("/dashboard?status=expiring"), Web("/settings/integrations"));
            if (await TrySendAsync(email, first.Email!, subject, html, ct)) sent++;
        }
        return sent;
    }

    /// <summary>Monday 08:00 Vietnam time of the current week, in UTC.</summary>
    public static DateTimeOffset WeekStart(DateTimeOffset utcNow)
    {
        var local = utcNow.ToOffset(VnOffset);
        var monday = local.Date.AddDays(-(((int)local.DayOfWeek + 6) % 7)).AddHours(8);
        var start = new DateTimeOffset(monday, VnOffset);
        return (start > local ? start.AddDays(-7) : start).ToUniversalTime(); // Npgsql only writes UTC offsets
    }

    private async Task<int> WeeklyReportsAsync(UrlDbContext db, IEmailSender email, DateTimeOffset now, CancellationToken ct)
    {
        var weekStart = WeekStart(now);
        if (now - weekStart > TimeSpan.FromDays(2)) return 0; // only Monday/Tuesday; a missed week is skipped, not sent late
        var from = weekStart.AddDays(-7);
        var prevFrom = weekStart.AddDays(-14);

        var profiles = await db.UserProfiles
            .Where(p => p.WeeklyReport && p.EmailVerified && p.Email != null && (p.WeeklyReportSentAt == null || p.WeeklyReportSentAt < weekStart))
            .Where(p => db.Links.Any(l => l.UserId == p.UserId))
            .OrderBy(p => p.UserId).Take(Batch).ToListAsync(ct);

        var sent = 0;
        foreach (var p in profiles)
        {
            var claimed = await db.UserProfiles.Where(x => x.UserId == p.UserId && (x.WeeklyReportSentAt == null || x.WeeklyReportSentAt < weekStart))
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.WeeklyReportSentAt, now), ct);
            if (claimed == 0) continue;

            var mine = db.ClickEvents.Where(c => db.Links.Any(l => l.Id == c.LinkId && l.UserId == p.UserId));
            var clicks = await mine.LongCountAsync(c => c.OccurredAt >= from && c.OccurredAt < weekStart, ct);
            var previous = await mine.LongCountAsync(c => c.OccurredAt >= prevFrom && c.OccurredAt < from, ct);
            var newLinks = await db.Links.CountAsync(l => l.UserId == p.UserId && l.CreatedAt >= from && l.CreatedAt < weekStart, ct);
            if (clicks == 0 && previous == 0 && newLinks == 0) continue; // nothing to tell: skip quietly (still marked for this week)
            var top = await mine.Where(c => c.OccurredAt >= from && c.OccurredAt < weekStart)
                .GroupBy(c => c.LinkId).Select(g => new { LinkId = g.Key, Count = g.LongCount() })
                .OrderByDescending(x => x.Count).Take(3)
                .Join(db.Links, x => x.LinkId, l => l.Id, (x, l) => new { l.Code, l.Title, x.Count })
                .ToListAsync(ct);
            var (subject, html) = EmailTemplates.WeeklyReport(p.DisplayName ?? "bạn", clicks, previous, newLinks,
                top.OrderByDescending(x => x.Count).Select(x => new ReportLink(Short(x.Code), x.Title, x.Count)).ToList(),
                Web("/stats"), Web("/settings/integrations"));
            if (await TrySendAsync(email, p.Email!, subject, html, ct)) sent++;
        }
        return sent;
    }

    private async Task<bool> TrySendAsync(IEmailSender email, string to, string subject, string html, CancellationToken ct)
    {
        try
        {
            await email.SendAsync(to, subject, html, ct);
            return true;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Could not send \"{Subject}\"", subject);
            return false;
        }
    }
}

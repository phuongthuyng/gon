using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Services;

/// <summary>
/// Keeps the promises in the privacy policy and terms: click details older than 24 months are deleted, and links made
/// by guests (no account) that nobody opened for 12 months are removed. Runs daily; every step is idempotent.
/// </summary>
public sealed class DataRetention(IServiceScopeFactory scopes, TimeProvider clock, ILogger<DataRetention> logger) : BackgroundService
{
    public const int ClickMonths = 24;
    public const int GuestLinkMonths = 12;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        do
        {
            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Data retention run failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<(int Clicks, int GuestLinks)> RunOnceAsync(CancellationToken ct, DateTimeOffset? at = null)
    {
        var now = at ?? clock.GetUtcNow();
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
        var cache = scope.ServiceProvider.GetRequiredService<LinkCache>();

        var clickCutoff = now.AddMonths(-ClickMonths);
        var clicks = 0;
        int batch;
        do
        {
            // In chunks so one run never holds a huge transaction.
            var ids = await db.ClickEvents.Where(c => c.OccurredAt < clickCutoff).OrderBy(c => c.Id).Select(c => c.Id).Take(10_000).ToListAsync(ct);
            batch = ids.Count == 0 ? 0 : await db.ClickEvents.Where(c => ids.Contains(c.Id)).ExecuteDeleteAsync(ct);
            clicks += batch;
        } while (batch > 0);

        var linkCutoff = now.AddMonths(-GuestLinkMonths);
        var stale = db.Links.Where(l => l.UserId == null && (l.LastClickedAt ?? l.CreatedAt) < linkCutoff);
        var codes = await stale.Select(l => l.Code).Take(10_000).ToListAsync(ct);
        var guestLinks = codes.Count == 0 ? 0 : await db.Links.Where(l => codes.Contains(l.Code) && l.UserId == null).ExecuteDeleteAsync(ct);
        await cache.InvalidateAsync(codes);

        if (clicks + guestLinks > 0) logger.LogInformation("Retention removed {Clicks} old clicks and {Links} unused guest links", clicks, guestLinks);
        return (clicks, guestLinks);
    }
}

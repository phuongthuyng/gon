using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Microsoft.Extensions.Options;

namespace Gon.UrlService.Services;

/// <summary>Drains the click queue in batches: inserts click events and bumps the per-link counter with a single
/// atomic UPDATE per link (no read-modify-write race, unlike the original implementation).</summary>
public sealed class ClickWriter(ClickQueue queue, ClickEnricher enricher, IServiceScopeFactory scopes, WebhookQueue webhooks,
    IOptions<ShortLinkOptions> options, ILogger<ClickWriter> logger)
    : BackgroundService
{
    private const int MaxBatch = 500;
    private static readonly TimeSpan MaxWait = TimeSpan.FromSeconds(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var reader = queue.Reader;
        var batch = new List<ClickSignal>(MaxBatch);

        while (await WaitSafeAsync(reader, stoppingToken))
        {
            using (var window = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken))
            {
                window.CancelAfter(MaxWait);
                try
                {
                    while (batch.Count < MaxBatch)
                    {
                        if (reader.TryRead(out var item))
                        {
                            batch.Add(item);
                            continue;
                        }
                        if (!await reader.WaitToReadAsync(window.Token))
                        {
                            break;
                        }
                    }
                }
                catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
                {
                    // batch window elapsed
                }
                catch (OperationCanceledException)
                {
                    // shutting down: flush what we have below
                }
            }

            await FlushAsync(batch);
            batch.Clear();
        }

        // Drain anything left after the channel completes.
        while (reader.TryRead(out var rest))
        {
            batch.Add(rest);
        }
        await FlushAsync(batch);
    }

    private static async Task<bool> WaitSafeAsync(System.Threading.Channels.ChannelReader<ClickSignal> reader, CancellationToken ct)
    {
        try
        {
            return await reader.WaitToReadAsync(ct);
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }

    /// <summary>Writes a batch. Returns false if it could not be stored (the caller may retry; duplicates are skipped by StreamId).</summary>
    public async Task<bool> FlushAsync(IReadOnlyCollection<ClickSignal> signals)
    {
        if (signals.Count == 0)
        {
            return true;
        }

        try
        {
            var events = new List<ClickEvent>(signals.Count);
            foreach (var s in signals)
            {
                if (enricher.Enrich(s) is { } e)
                {
                    e.StreamId = s.StreamId;
                    events.Add(e);
                }
            }
            if (events.Count == 0)
            {
                return true;
            }

            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();

            var existing = await db.Links.Where(l => events.Select(e => e.LinkId).Distinct().Contains(l.Id))
                .Select(l => l.Id).ToListAsync();
            var known = existing.ToHashSet();
            events.RemoveAll(e => !known.Contains(e.LinkId));

            var strategy = db.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var tx = await db.Database.BeginTransactionAsync();
                // A batch retried after a crash may contain clicks already stored: keep only new ones.
                var streamIds = events.Where(e => e.StreamId != null).Select(e => e.StreamId!).ToList();
                if (streamIds.Count > 0)
                {
                    var seen = (await db.ClickEvents.Where(c => c.StreamId != null && streamIds.Contains(c.StreamId)).Select(c => c.StreamId!).ToListAsync()).ToHashSet();
                    if (seen.Count > 0)
                    {
                        events.RemoveAll(e => e.StreamId != null && seen.Contains(e.StreamId));
                        GonMetrics.ClicksDeduplicated.Add(seen.Count);
                    }
                }
                db.ClickEvents.AddRange(events);
                await db.SaveChangesAsync();

                // One UPDATE for the whole batch (not one per link): counters are bumped atomically in SQL, so concurrent
                // writers never lose increments, and a batch spread over hundreds of links still costs one round trip.
                var groups = events.GroupBy(e => e.LinkId)
                    .Select(g => (Id: g.Key, Count: g.LongCount(), Last: g.Max(e => e.OccurredAt).UtcDateTime)).ToArray();
                await db.Database.ExecuteSqlRawAsync(
                    $"""
                    UPDATE {UrlDbContext.Schema}.links AS l
                    SET "Clicks" = l."Clicks" + v.n,
                        "LastClickedAt" = GREATEST(COALESCE(l."LastClickedAt", v.last), v.last)
                    FROM unnest(@ids, @counts, @lasts) AS v(id, n, last)
                    WHERE l."Id" = v.id
                    """,
                    new NpgsqlParameter<Guid[]>("ids", groups.Select(g => g.Id).ToArray()),
                    new NpgsqlParameter<long[]>("counts", groups.Select(g => g.Count).ToArray()),
                    new NpgsqlParameter<DateTime[]>("lasts", groups.Select(g => g.Last).ToArray()) { NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Array | NpgsqlTypes.NpgsqlDbType.TimestampTz });
                await tx.CommitAsync();
            });

            await QueueWebhooksAsync(db, events);
            GonMetrics.ClicksStored.Add(events.Count);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to persist {Count} click events", signals.Count);
            GonMetrics.ClickWriteFailures.Add(1);
            return false;
        }
    }

    private async Task QueueWebhooksAsync(UrlDbContext db, List<ClickEvent> events)
    {
        var ids = events.Select(e => e.LinkId).Distinct().ToList();
        var targets = await db.Links.Where(l => ids.Contains(l.Id))
            .Join(db.UserProfiles.Where(p => p.WebhookUrl != null && p.WebhookSecret != null), l => l.UserId, p => p.UserId,
                (l, p) => new { l.Id, l.Code, l.Title, l.OriginalUrl, p.WebhookUrl, p.WebhookSecret })
            .ToDictionaryAsync(x => x.Id);
        if (targets.Count == 0)
        {
            return;
        }
        var baseUrl = options.Value.ShortBaseUrl.TrimEnd('/');
        foreach (var e in events)
        {
            if (!targets.TryGetValue(e.LinkId, out var t))
            {
                continue;
            }
            webhooks.TryEnqueue(new WebhookDelivery(t.WebhookUrl!, t.WebhookSecret!, new
            {
                type = "link.clicked",
                id = $"clk_{e.Id}",
                createdAt = e.OccurredAt,
                link = new { id = t.Id, code = t.Code, shortUrl = $"{baseUrl}/{t.Code}", url = t.OriginalUrl, title = t.Title },
                click = new { e.Country, e.City, e.Device, e.Browser, e.Os, e.Source, e.ReferrerHost },
            }));
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        queue.Complete();
        await base.StopAsync(cancellationToken);
    }
}

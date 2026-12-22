using System.Diagnostics.Metrics;
using Gon.ServiceDefaults;
using StackExchange.Redis;

namespace Gon.UrlService.Services;

/// <summary>
/// Reads clicks from the Redis Stream in batches (consumer group, at-least-once) and hands them to <see cref="ClickWriter"/>.
/// An entry is acknowledged and deleted only after its batch is committed to Postgres; entries a crashed consumer left
/// unacknowledged are claimed back after a minute. Duplicates from such retries are dropped by the unique StreamId in
/// click_events, so each click is counted exactly once. Deleting processed entries also means visitor IPs do not stay in Redis.
/// </summary>
public sealed class ClickStreamConsumer(IConnectionMultiplexer redis, ClickQueue queue, ClickWriter writer, IConfiguration config,
    ILogger<ClickStreamConsumer> logger)
    : BackgroundService
{
    public const string Group = "click-writer";
    private const int Batch = 500;
    // Normally the consumer sleeps until a redirect wakes it; this slow poll only picks up entries left by other instances.
    private static readonly TimeSpan SafetyPoll = TimeSpan.FromMinutes(5);
    private readonly string _consumer = $"{Environment.MachineName}-{Environment.ProcessId}";

    // How long an entry may sit unacknowledged with another consumer before this one takes it over.
    private readonly TimeSpan _claimAfter = TimeSpan.FromSeconds(config.GetValue("Clicks:ClaimAfterSeconds", 60));

    // Clicks waiting in Redis that are not yet in Postgres: should stay near zero.
    private readonly ObservableGauge<long> _backlog =
        GonMetrics.Meter.CreateObservableGauge("gon.click_queue.backlog", () => Backlog(redis), description: "Clicks waiting in the Redis Stream");

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var db = redis.GetDatabase();
        await EnsureGroupAsync(db);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                while (await DrainOnceAsync(db, stoppingToken) > 0)
                {
                }
                // Sleep until a redirect adds a click, or poll now and then for entries other instances left behind.
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                timeout.CancelAfter(SafetyPoll);
                try
                {
                    await queue.Wake.WaitToReadAsync(timeout.Token);
                    queue.Wake.TryRead(out _);
                }
                catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
                {
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (RedisServerException ex) when (ex.Message.Contains("NOGROUP"))
            {
                await EnsureGroupAsync(db); // the stream was deleted (e.g. Redis was flushed)
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Click stream consumer failed; retrying");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }

    private static async Task EnsureGroupAsync(IDatabase db)
    {
        try
        {
            await db.StreamCreateConsumerGroupAsync(ClickQueue.Stream, Group, StreamPosition.Beginning, createStream: true);
        }
        catch (RedisServerException ex) when (ex.Message.Contains("BUSYGROUP"))
        {
        }
    }

    /// <summary>Processes one batch (stale entries first, then new ones). Returns how many entries were handled.</summary>
    public async Task<int> DrainOnceAsync(IDatabase db, CancellationToken ct)
    {
        var claimed = await db.StreamAutoClaimAsync(ClickQueue.Stream, Group, _consumer, (long)_claimAfter.TotalMilliseconds, "0-0", Batch);
        var entries = claimed.ClaimedEntries.Length > 0
            ? claimed.ClaimedEntries
            : await db.StreamReadGroupAsync(ClickQueue.Stream, Group, _consumer, StreamPosition.NewMessages, Batch);
        if (entries.Length == 0)
        {
            return 0;
        }

        var signals = entries.Select(ClickQueue.FromEntry).OfType<ClickSignal>().ToList();
        if (signals.Count > 0 && !await writer.FlushAsync(signals))
        {
            // Not acknowledged: the entries stay pending and are claimed again after _claimAfter.
            await Task.Delay(TimeSpan.FromSeconds(5), ct);
            return 0;
        }

        var ids = entries.Select(e => e.Id).ToArray();
        await db.StreamAcknowledgeAsync(ClickQueue.Stream, Group, ids);
        await db.StreamDeleteAsync(ClickQueue.Stream, ids);
        return entries.Length;
    }

    /// <summary>Clicks waiting in Redis (not yet in Postgres), for the queue-backlog metric.</summary>
    public static long Backlog(IConnectionMultiplexer redis)
    {
        try
        {
            return redis.GetDatabase().StreamLength(ClickQueue.Stream);
        }
        catch (Exception)
        {
            return 0;
        }
    }
}

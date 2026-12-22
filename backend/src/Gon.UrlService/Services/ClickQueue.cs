using Gon.ServiceDefaults;
using System.Threading.Channels;
using StackExchange.Redis;

namespace Gon.UrlService.Services;

/// <summary>Raw facts captured during a redirect. Enrichment (UA parsing, geo lookup) happens off the request path.</summary>
/// <param name="StreamId">Redis Stream entry id when the click came through the durable queue (used to drop duplicates).</param>
public sealed record ClickSignal(
    Guid LinkId,
    DateTimeOffset OccurredAt,
    string? Ip,
    string? UserAgent,
    string? Referrer,
    string? CountryHeader,
    string? CityHeader,
    string? StreamId = null);

/// <summary>
/// Where redirects drop their clicks.
///
/// With Redis configured (and Clicks:Durable not false) every click is appended to the Redis Stream <see cref="Stream"/>
/// without waiting for the reply, so the redirect stays fast; <see cref="ClickStreamConsumer"/> writes them to Postgres and
/// acknowledges only after the commit, so a crash or deploy loses nothing. If Redis cannot take a click, it falls back to
/// the in-memory channel drained by <see cref="ClickWriter"/>, which is also the only path without Redis.
/// </summary>
public sealed class ClickQueue
{
    public const string Stream = "gon:clicks";

    private readonly Channel<ClickSignal> _memory = Channel.CreateBounded<ClickSignal>(new BoundedChannelOptions(50_000)
    {
        FullMode = BoundedChannelFullMode.DropOldest,
        SingleReader = true,
        SingleWriter = false,
    });

    // Wakes the stream consumer as soon as a click arrives, so it does not have to poll Redis (hosted Redis plans bill per command).
    private readonly Channel<bool> _wake = Channel.CreateBounded<bool>(new BoundedChannelOptions(1) { FullMode = BoundedChannelFullMode.DropWrite });
    private readonly IConnectionMultiplexer? _redis;
    private readonly ILogger<ClickQueue> _logger;

    public ClickQueue(IServiceProvider services, IConfiguration config, ILogger<ClickQueue> logger)
    {
        _logger = logger;
        _redis = config.GetValue("Clicks:Durable", true) ? services.GetService<IConnectionMultiplexer>() : null;
    }

    /// <summary>True when clicks go through the Redis Stream.</summary>
    public bool Durable => _redis is not null;

    public ChannelReader<ClickSignal> Reader => _memory.Reader;
    public ChannelReader<bool> Wake => _wake.Reader;

    public bool TryEnqueue(ClickSignal signal)
    {
        if (_redis is null)
        {
            return _memory.Writer.TryWrite(signal);
        }
        _ = AddToStreamAsync(signal);
        return true;
    }

    private async Task AddToStreamAsync(ClickSignal s)
    {
        try
        {
            await _redis!.GetDatabase().StreamAddAsync(Stream, ToFields(s));
            _wake.Writer.TryWrite(true);
            GonMetrics.ClicksQueued.Add(1, new KeyValuePair<string, object?>("queue", "redis"));
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Redis rejected a click; keeping it in memory instead");
            _memory.Writer.TryWrite(s);
            GonMetrics.ClicksQueued.Add(1, new KeyValuePair<string, object?>("queue", "memory-fallback"));
        }
    }

    public void Complete()
    {
        _memory.Writer.TryComplete();
        _wake.Writer.TryComplete();
    }

    public static NameValueEntry[] ToFields(ClickSignal s) =>
    [
        new("link", s.LinkId.ToString()),
        new("at", s.OccurredAt.ToUnixTimeMilliseconds()),
        new("ip", s.Ip ?? ""),
        new("ua", s.UserAgent ?? ""),
        new("ref", s.Referrer ?? ""),
        new("country", s.CountryHeader ?? ""),
        new("city", s.CityHeader ?? ""),
    ];

    /// <summary>Null when an entry is malformed (it is then acknowledged and dropped).</summary>
    public static ClickSignal? FromEntry(StreamEntry e)
    {
        if (!Guid.TryParse((string?)e["link"], out var link) || !long.TryParse((string?)e["at"], out var at))
        {
            return null;
        }
        static string? S(RedisValue v) => v.IsNullOrEmpty ? null : (string?)v;
        return new ClickSignal(link, DateTimeOffset.FromUnixTimeMilliseconds(at), S(e["ip"]), S(e["ua"]), S(e["ref"]), S(e["country"]), S(e["city"]), e.Id!);
    }
}

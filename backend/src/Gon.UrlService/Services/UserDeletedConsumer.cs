using StackExchange.Redis;

namespace Gon.UrlService.Services;

/// <summary>Deletes the links of accounts removed in the auth service (Redis Stream, consumer group for at-least-once delivery).</summary>
public sealed class UserDeletedConsumer(IConnectionMultiplexer redis, IServiceScopeFactory scopes,
    ILogger<UserDeletedConsumer> logger) : BackgroundService
{
    private const string Stream = "gon:events:user-deleted";
    private const string Group = "url-service";
    private readonly string _consumer = Environment.MachineName;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var db = redis.GetDatabase();
        try
        {
            await db.StreamCreateConsumerGroupAsync(Stream, Group, StreamPosition.Beginning, createStream: true);
        }
        catch (RedisServerException ex) when (ex.Message.Contains("BUSYGROUP"))
        {
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                // First re-process anything this consumer read but never acknowledged, then new entries.
                var entries = await db.StreamReadGroupAsync(Stream, Group, _consumer, "0", count: 20);
                if (entries.Length == 0)
                {
                    entries = await db.StreamReadGroupAsync(Stream, Group, _consumer, ">", count: 20);
                }
                if (entries.Length == 0)
                {
                    await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
                    continue;
                }

                foreach (var entry in entries)
                {
                    if (Guid.TryParse((string?)entry["userId"], out var userId))
                    {
                        await DeleteLinksAsync(userId, stoppingToken);
                    }
                    await db.StreamAcknowledgeAsync(Stream, Group, entry.Id);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error processing user-deleted events");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }

    private async Task DeleteLinksAsync(Guid userId, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var cleaner = ActivatorUtilities.CreateInstance<UserLinksCleaner>(scope.ServiceProvider);
        await cleaner.HandleAsync(userId, ct);
    }
}

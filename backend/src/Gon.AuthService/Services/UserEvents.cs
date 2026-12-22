using Gon.ServiceDefaults;
using StackExchange.Redis;

namespace Gon.AuthService.Services;

/// <summary>Publishes account lifecycle events that other services react to (e.g. the URL service deletes a removed user's links).</summary>
public sealed class UserEvents(ILogger<UserEvents> logger, IEnumerable<IUserDeletedHandler> localHandlers,
    IConnectionMultiplexer? redis = null)
{
    public const string UserDeletedStream = "gon:events:user-deleted";

    public async Task UserDeletedAsync(Guid userId)
    {
        if (redis is not null)
        {
            await redis.GetDatabase().StreamAddAsync(UserDeletedStream, "userId", userId.ToString());
            return;
        }

        var handled = false;
        foreach (var handler in localHandlers)
        {
            await handler.HandleAsync(userId);
            handled = true;
        }
        if (!handled)
        {
            logger.LogWarning("Redis not configured; user-deleted event for {UserId} not published", userId);
        }
    }
}

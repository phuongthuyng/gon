namespace Gon.ServiceDefaults;

/// <summary>
/// Reacts to a deleted account inside the same process. Used when every module runs in one server
/// without Redis; with Redis the event travels over a Redis Stream instead.
/// </summary>
public interface IUserDeletedHandler
{
    Task HandleAsync(Guid userId, CancellationToken ct = default);
}

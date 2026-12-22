using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Services;

/// <summary>Deletes everything a removed account owned here (links with their clicks, bio page, API keys, settings) and drops the links from the redirect cache.</summary>
public sealed class UserLinksCleaner(UrlDbContext db, LinkCache cache, ILogger<UserLinksCleaner> logger) : IUserDeletedHandler
{
    public async Task HandleAsync(Guid userId, CancellationToken ct = default)
    {
        var codes = await db.Links.Where(l => l.UserId == userId).Select(l => l.Code).ToListAsync(ct);
        var deleted = await db.Links.Where(l => l.UserId == userId).ExecuteDeleteAsync(ct);
        await cache.InvalidateAsync(codes);
        await db.BioPages.Where(b => b.UserId == userId).ExecuteDeleteAsync(ct);
        await db.ApiKeys.Where(k => k.UserId == userId).ExecuteDeleteAsync(ct);
        await db.UserProfiles.Where(p => p.UserId == userId).ExecuteDeleteAsync(ct);
        logger.LogInformation("Deleted {Count} links of removed user {UserId}", deleted, userId);
    }
}

using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace Gon.UrlService.Services;

/// <summary>Owner settings the redirect path needs (pixel IDs), cached like links.</summary>
public sealed class ProfileCache(HybridCache cache, IServiceScopeFactory scopes)
{
    private static readonly HybridCacheEntryOptions Options = new()
    {
        Expiration = TimeSpan.FromMinutes(30),
        LocalCacheExpiration = TimeSpan.FromSeconds(30),
    };

    public async ValueTask<PixelIds> PixelsAsync(Guid userId, CancellationToken ct = default) =>
        await cache.GetOrCreateAsync($"pixels:{userId}", async token =>
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            var p = await db.UserProfiles.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new PixelIds(x.FacebookPixelId, x.TikTokPixelId)).SingleOrDefaultAsync(token);
            return p ?? new PixelIds(null, null);
        }, Options, cancellationToken: ct);

    public ValueTask InvalidateAsync(Guid userId) => cache.RemoveAsync($"pixels:{userId}");
}

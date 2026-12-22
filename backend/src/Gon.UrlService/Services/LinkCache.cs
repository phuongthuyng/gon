using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace Gon.UrlService.Services;

/// <summary>What the redirect endpoint needs to know about a code; cached so most redirects never touch Postgres.</summary>
public sealed record CachedLink(Guid Id, string Url, DateTimeOffset? ExpiresAt, bool HasPassword, bool Disabled,
    Guid? UserId = null, bool OpenInApp = false, bool TrackPixels = false, int? MaxClicks = null, List<LinkTarget>? Targets = null);

public sealed class LinkCache(HybridCache cache, IServiceScopeFactory scopes)
{
    private static readonly HybridCacheEntryOptions Options = new()
    {
        Expiration = TimeSpan.FromHours(6),
        LocalCacheExpiration = TimeSpan.FromSeconds(30),
    };

    private static string Key(string code) => $"link:{code}";

    /// <summary>Returns null for unknown codes. Misses are cached too, which shields the database from scanners.</summary>
    public async ValueTask<CachedLink?> GetAsync(string code, CancellationToken ct = default)
    {
        var entry = await cache.GetOrCreateAsync(Key(code), async token =>
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            var link = await db.Links.AsNoTracking()
                .Where(l => l.Code == code)
                .Select(l => new CachedLink(l.Id, l.OriginalUrl, l.ExpiresAt, l.PasswordHash != null, l.DisabledAt != null,
                    l.UserId, l.OpenInApp, l.TrackPixels, l.MaxClicks, l.Targets))
                .SingleOrDefaultAsync(token);
            return new Entry(link);
        }, Options, cancellationToken: ct);
        return entry.Link;
    }

    public ValueTask InvalidateAsync(params IEnumerable<string> codes) =>
        cache.RemoveAsync(codes.Select(Key));

    // Wrapper so "not found" is a cacheable value rather than null.
    public sealed record Entry(CachedLink? Link);
}

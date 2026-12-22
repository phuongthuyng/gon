using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace Gon.UrlService.Services;

/// <summary>Domains admins have blocked (phishing, scams…). A domain also blocks all of its subdomains.</summary>
public sealed class BlockList(HybridCache cache, IServiceScopeFactory scopes)
{
    private const string Key = "blocklist";
    private static readonly HybridCacheEntryOptions Options = new()
    {
        Expiration = TimeSpan.FromMinutes(5),
        LocalCacheExpiration = TimeSpan.FromSeconds(30),
    };

    public async ValueTask<bool> IsBlockedAsync(string url, CancellationToken ct = default)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            return false;
        }
        var domains = await AllAsync(ct);
        if (domains.Length == 0)
        {
            return false;
        }
        var host = uri.Host.ToLowerInvariant().TrimEnd('.');
        return domains.Any(d => host == d || host.EndsWith("." + d, StringComparison.Ordinal));
    }

    public async ValueTask<string[]> AllAsync(CancellationToken ct = default) =>
        await cache.GetOrCreateAsync(Key, async token =>
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            return await db.BlockedDomains.AsNoTracking().Select(d => d.Domain).ToArrayAsync(token);
        }, Options, cancellationToken: ct);

    public ValueTask InvalidateAsync() => cache.RemoveAsync(Key);

    /// <summary>"https://Sub.Evil.com/path" or "evil.com" → "evil.com"-style host, or null when invalid.</summary>
    public static string? NormalizeDomain(string input)
    {
        var raw = input.Trim().ToLowerInvariant();
        if (!raw.Contains("://", StringComparison.Ordinal)) raw = "https://" + raw;
        return Uri.TryCreate(raw, UriKind.Absolute, out var u) && u.Host.Contains('.') ? u.Host.TrimEnd('.') : null;
    }
}

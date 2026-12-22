using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Options;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Services;

/// <summary>
/// Personal API keys: "gon_" + 40 random characters. Only a SHA-256 hash is stored; the key itself is shown once.
/// A key acts as its owner, with the owner's plan, but only on the link and stats endpoints.
/// </summary>
public static class ApiKeys
{
    public const string Scheme = "ApiKey";
    public const string SmartScheme = "GonSmart";
    public const string Prefix = "gon_";
    public const string AuthMethodClaim = "amr";
    public const string AuthMethod = "api_key";
    public const int MaxPerUser = 5;
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    public static string NewKey() => Prefix + RandomNumberGenerator.GetString(Alphabet, 40);
    public static string Hash(string key) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(key)));

    public static bool IsApiKeyCall(this ClaimsPrincipal user) => user.HasClaim(AuthMethodClaim, AuthMethod);

    /// <summary>The key from "Authorization: Bearer gon_…" or "X-Api-Key: gon_…".</summary>
    public static string? Read(HttpRequest req)
    {
        var header = req.Headers["X-Api-Key"].ToString();
        if (header.StartsWith(Prefix, StringComparison.Ordinal)) return header;
        var auth = req.Headers.Authorization.ToString();
        return auth.StartsWith("Bearer " + Prefix, StringComparison.Ordinal) ? auth["Bearer ".Length..].Trim() : null;
    }

    /// <summary>Paths an API key may call. Everything else (settings, keys, billing, admin) needs a real sign-in.</summary>
    public static bool Allowed(PathString path) =>
        path.StartsWithSegments("/api/v1/links") || path.StartsWithSegments("/api/v1/stats");

    public static void AddApiKeyAuthentication(this WebApplicationBuilder builder)
    {
        builder.Services.AddAuthentication()
            .AddScheme<AuthenticationSchemeOptions, ApiKeyHandler>(Scheme, null)
            .AddPolicyScheme(SmartScheme, "JWT or API key", o =>
                o.ForwardDefaultSelector = ctx => Read(ctx.Request) is not null ? Scheme : Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerDefaults.AuthenticationScheme);
        builder.Services.Configure<AuthenticationOptions>(o =>
        {
            o.DefaultScheme = SmartScheme;
            o.DefaultAuthenticateScheme = SmartScheme;
            o.DefaultChallengeScheme = SmartScheme;
        });
    }
}

public sealed record CachedApiKey(Guid Id, Guid UserId, string Plan, bool Revoked);

public sealed class ApiKeyHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder,
    HybridCache cache, IServiceScopeFactory scopes, TimeProvider clock)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public static string CacheKey(string hash) => $"apikey:{hash}";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var raw = ApiKeys.Read(Request);
        if (raw is null) return AuthenticateResult.NoResult();
        if (!ApiKeys.Allowed(Request.Path)) return AuthenticateResult.Fail("API keys only work for /api/v1/links and /api/v1/stats.");

        var hash = ApiKeys.Hash(raw);
        var key = await cache.GetOrCreateAsync(CacheKey(hash), async ct =>
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            var k = await db.ApiKeys.AsNoTracking().FirstOrDefaultAsync(x => x.KeyHash == hash, ct);
            if (k is not null)
            {
                // Recorded at most once per cache period (1 minute), not on every call.
                await db.ApiKeys.Where(x => x.Id == k.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.LastUsedAt, clock.GetUtcNow()), ct);
            }
            return k is null ? null : new CachedApiKey(k.Id, k.UserId, k.Plan, k.RevokedAt is not null);
        }, new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(1), LocalCacheExpiration = TimeSpan.FromMinutes(1) },
        cancellationToken: Context.RequestAborted);

        if (key is null || key.Revoked) return AuthenticateResult.Fail("Invalid or revoked API key.");
        var identity = new ClaimsIdentity(
            [new Claim("sub", key.UserId.ToString()), new Claim(GonClaims.Plan, key.Plan), new Claim(ApiKeys.AuthMethodClaim, ApiKeys.AuthMethod), new Claim("key_id", key.Id.ToString())],
            ApiKeys.Scheme, "sub", GonClaims.Role);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), ApiKeys.Scheme));
    }
}

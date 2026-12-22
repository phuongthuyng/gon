using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace Gon.UrlService.Endpoints;

public sealed record ApiKeyDto(Guid Id, string Name, string Prefix, DateTimeOffset CreatedAt, DateTimeOffset? LastUsedAt);
public sealed record CreateApiKeyRequest(string? Name);
public sealed record CreatedApiKey(ApiKeyDto Key, string Secret);

public static class ApiKeyEndpoints
{
    public static void MapApiKeyEndpoints(this WebApplication app)
    {
        var keys = app.MapGroup("/api/v1/api-keys").RequireAuthorization().WithTags("API keys");

        keys.MapGet("/", async (HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
        {
            var uid = ctx.ToCaller().UserId!.Value;
            return Results.Ok(await db.ApiKeys.AsNoTracking().Where(k => k.UserId == uid && k.RevokedAt == null).OrderByDescending(k => k.CreatedAt)
                .Select(k => new ApiKeyDto(k.Id, k.Name, k.Prefix, k.CreatedAt, k.LastUsedAt)).ToListAsync(ct));
        });

        keys.MapPost("/", async (CreateApiKeyRequest req, HttpContext ctx, UrlDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            var uid = caller.UserId!.Value;
            if (await db.ApiKeys.CountAsync(k => k.UserId == uid && k.RevokedAt == null, ct) >= ApiKeys.MaxPerUser)
                return Errors.BadRequest("too_many_keys", $"Tối đa {ApiKeys.MaxPerUser} khoá API. Hãy thu hồi khoá cũ trước.");
            var secret = ApiKeys.NewKey();
            var name = string.IsNullOrWhiteSpace(req.Name) ? "Khoá API" : req.Name.Trim()[..Math.Min(req.Name.Trim().Length, 60)];
            var key = new ApiKey
            {
                UserId = uid, Name = name, Prefix = secret[..12], KeyHash = ApiKeys.Hash(secret), Plan = caller.Plan, CreatedAt = clock.GetUtcNow(),
            };
            db.ApiKeys.Add(key);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new CreatedApiKey(new ApiKeyDto(key.Id, key.Name, key.Prefix, key.CreatedAt, null), secret));
        });

        keys.MapDelete("/{id:guid}", async (Guid id, HttpContext ctx, UrlDbContext db, HybridCache cache, TimeProvider clock, CancellationToken ct) =>
        {
            var uid = ctx.ToCaller().UserId!.Value;
            var key = await db.ApiKeys.FirstOrDefaultAsync(k => k.Id == id && k.UserId == uid, ct);
            if (key is null) return Results.NotFound();
            key.RevokedAt ??= clock.GetUtcNow();
            await db.SaveChangesAsync(ct);
            await cache.RemoveAsync(ApiKeyHandler.CacheKey(key.KeyHash), ct);
            return Results.NoContent();
        });
    }
}

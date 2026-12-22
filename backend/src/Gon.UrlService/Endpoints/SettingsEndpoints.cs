using System.Security.Cryptography;
using Gon.ServiceDefaults;
using Gon.UrlService.Contracts;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Endpoints;

/// <summary>Per-user settings kept by the URL service: tracking pixels, click webhook, weekly report.</summary>
public static class SettingsEndpoints
{
    public static void MapSettingsEndpoints(this IEndpointRouteBuilder app)
    {
        var me = app.MapGroup("/api/v1/me/settings").RequireAuthorization().WithTags("Settings");

        me.MapGet("/", async (HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
            Results.Ok(ToDto(await GetOrCreateAsync(db, ctx.ToCaller().UserId!.Value, ct))));

        me.MapPut("/", async (UpdateUserSettingsRequest req, HttpContext ctx, UrlDbContext db, ProfileCache cache,
            TimeProvider clock, CancellationToken ct) =>
        {
            var errors = new Dictionary<string, string[]>();
            if (Pixels.ValidateFacebook(req.FacebookPixelId) is { } fbError) errors["facebookPixelId"] = [fbError];
            if (Pixels.ValidateTikTok(req.TikTokPixelId) is { } ttError) errors["tikTokPixelId"] = [ttError];
            string? webhook = null;
            if (!string.IsNullOrWhiteSpace(req.WebhookUrl))
            {
                if (!Uri.TryCreate(req.WebhookUrl.Trim(), UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps
                    || UrlRules.IsPrivateHost(uri) || uri.AbsoluteUri.Length > 500)
                {
                    errors["webhookUrl"] = ["Webhook phải là địa chỉ https:// công khai."];
                }
                else
                {
                    webhook = uri.AbsoluteUri;
                }
            }
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            var userId = ctx.ToCaller().UserId!.Value;
            var p = await GetOrCreateAsync(db, userId, ct);
            p.FacebookPixelId = Blank(req.FacebookPixelId);
            p.TikTokPixelId = Blank(req.TikTokPixelId)?.ToUpperInvariant();
            if (req.WeeklyReport is { } weekly) p.WeeklyReport = weekly;
            if (webhook != p.WebhookUrl)
            {
                p.WebhookUrl = webhook;
                p.WebhookSecret = webhook is null ? null : NewSecret();
            }
            p.UpdatedAt = clock.GetUtcNow();
            await db.SaveChangesAsync(ct);
            await cache.InvalidateAsync(userId);
            return Results.Ok(ToDto(p));
        });

        // The secret is shown only on request so it does not sit in every settings response.
        me.MapPost("/webhook-secret", async (HttpContext ctx, UrlDbContext db, bool? rotate, CancellationToken ct) =>
        {
            var p = await GetOrCreateAsync(db, ctx.ToCaller().UserId!.Value, ct);
            if (p.WebhookUrl is null)
            {
                return Errors.BadRequest("no_webhook", "Hãy lưu địa chỉ webhook trước.");
            }
            if (rotate == true || p.WebhookSecret is null)
            {
                p.WebhookSecret = NewSecret();
                await db.SaveChangesAsync(ct);
            }
            return Results.Ok(new { secret = p.WebhookSecret });
        });

        // Sends a sample "link.clicked" event right away so the user can check their receiver.
        me.MapPost("/webhook-test", async (HttpContext ctx, UrlDbContext db, WebhookSender sender, TimeProvider clock, CancellationToken ct) =>
        {
            var p = await GetOrCreateAsync(db, ctx.ToCaller().UserId!.Value, ct);
            if (p.WebhookUrl is null || p.WebhookSecret is null)
            {
                return Errors.BadRequest("no_webhook", "Hãy lưu địa chỉ webhook trước.");
            }
            var ok = await sender.SendAsync(new WebhookDelivery(p.WebhookUrl, p.WebhookSecret, new
            {
                type = "link.clicked",
                id = "clk_test",
                test = true,
                createdAt = clock.GetUtcNow(),
                link = new { id = Guid.Empty, code = "vidu", shortUrl = "https://gon-link.tech/vidu", url = "https://example.com", title = "Ví dụ" },
                click = new { country = "VN", city = "Hà Nội", device = "mobile", browser = "Chrome", os = "Android", source = "Facebook", referrerHost = "m.facebook.com" },
            }), ct);
            return ok ? Results.Ok(new { delivered = true })
                : Errors.Problem(StatusCodes.Status502BadGateway, "webhook_failed", "Không gửi được: máy chủ webhook không trả về mã 2xx trong 5 giây.");
        }).RequireRateLimiting(LinkEndpoints.CreatePolicy);
    }

    private static string? Blank(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private static string NewSecret() => "whsec_" + Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(24));

    private static UserSettingsDto ToDto(UserProfile p) =>
        new(p.FacebookPixelId, p.TikTokPixelId, p.WeeklyReport, p.WebhookUrl, p.WebhookSecret is not null);

    internal static async Task<UserProfile> GetOrCreateAsync(UrlDbContext db, Guid userId, CancellationToken ct)
    {
        var p = await db.UserProfiles.FindAsync([userId], ct);
        if (p is null)
        {
            p = new UserProfile { UserId = userId, UpdatedAt = DateTimeOffset.UtcNow };
            db.UserProfiles.Add(p);
            await db.SaveChangesAsync(ct);
        }
        return p;
    }
}

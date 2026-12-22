using Microsoft.Extensions.Options;
using System.Security.Claims;
using System.Text;
using Gon.ServiceDefaults;
using Gon.UrlService.Contracts;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Endpoints;

public static class LinkEndpoints
{
    public const string AnonymousCreatePolicy = "anon-create";
    public const string CreatePolicy = "create";
    public const string UnlockPolicy = "unlock";

    public static Caller ToCaller(this HttpContext ctx)
    {
        var user = ctx.User;
        Guid? id = Guid.TryParse(user.FindFirstValue("sub"), out var g) ? g : null;
        return new Caller(id, id is null ? Plans.Free : user.FindFirstValue(GonClaims.Plan) ?? Plans.Free, ctx.GetClientIp());
    }

    internal static IResult ToProblem(LinkException ex) => ex.Field is not null && ex.Status == 400
        ? Results.ValidationProblem(new Dictionary<string, string[]> { [ex.Field] = [ex.Message] },
            extensions: new Dictionary<string, object?> { ["code"] = ex.Code })
        : Errors.Problem(ex.Status, ex.Code, ex.Message);

    public static void MapLinkEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api/v1").WithTags("Links");

        // Anonymous shorten from the landing page (Turnstile + strict per-IP limit).
        api.MapPost("/shorten", async (CreateLinkRequest req, HttpContext ctx, LinkService links, TurnstileVerifier turnstile, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            if (caller.UserId is null && !await turnstile.VerifyAsync(req.TurnstileToken, caller.Ip, ct))
            {
                return Errors.BadRequest("captcha_failed", "Xác minh chống bot không thành công. Vui lòng thử lại.");
            }
            try
            {
                var link = await links.CreateAsync(req with { Alias = null, ExpiresAt = null, Password = null }, caller, ct);
                return Results.Created($"/api/v1/links/{link.Id}", links.ToDto(link));
            }
            catch (LinkException ex) { return ToProblem(ex); }
        }).Validate<CreateLinkRequest>().RequireRateLimiting(AnonymousCreatePolicy);

        var linksGroup = api.MapGroup("/links").RequireAuthorization();

        linksGroup.MapGet("/", List);
        linksGroup.MapGet("/summary", Summary);
        linksGroup.MapGet("/tags", async (HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
        {
            var uid = ctx.ToCaller().UserId;
            // Only links that have tags are read, and only their tag arrays; counting happens here.
            var arrays = await db.Links.Where(l => l.UserId == uid && l.Tags.Length > 0).Select(l => l.Tags).ToListAsync(ct);
            var tags = arrays.SelectMany(t => t).GroupBy(t => t).Select(g => new TagCount(g.Key, g.Count()))
                .OrderByDescending(x => x.Count).ThenBy(x => x.Tag, StringComparer.Ordinal).Take(100).ToList();
            return Results.Ok(tags);
        });
        linksGroup.MapGet("/alias-available", async (string alias, LinkService links, CancellationToken ct) =>
            Results.Ok(await links.CheckAliasAsync(alias, ct)));

        linksGroup.MapPost("/", async (CreateLinkRequest req, HttpContext ctx, LinkService links, CancellationToken ct) =>
        {
            try
            {
                var link = await links.CreateAsync(req, ctx.ToCaller(), ct);
                return Results.Created($"/api/v1/links/{link.Id}", links.ToDto(link));
            }
            catch (LinkException ex) { return ToProblem(ex); }
        }).Validate<CreateLinkRequest>().RequireRateLimiting(CreatePolicy);

        // Bulk shorten (CSV/Excel upload on the web). Each row is created on its own so one bad row does not sink the rest.
        linksGroup.MapPost("/bulk", async (BulkCreateRequest req, HttpContext ctx, LinkService links, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            var max = caller.IsPro ? Plans.ProBulkRows : Plans.FreeBulkRows;
            if (req.Rows is not { Count: > 0 })
                return Results.Problem(statusCode: 400, title: "Tệp không có dòng nào.", extensions: new Dictionary<string, object?> { ["code"] = "empty" });
            if (req.Rows.Count > max)
                return Results.Problem(statusCode: 400, title: $"Mỗi lần tối đa {max} dòng với gói của bạn.", extensions: new Dictionary<string, object?> { ["code"] = "too_many_rows" });

            var results = new List<BulkRowResult>(req.Rows.Count);
            for (var i = 0; i < req.Rows.Count; i++)
            {
                var row = req.Rows[i];
                var url = (row.Url ?? "").Trim();
                try
                {
                    var link = await links.CreateAsync(new CreateLinkRequest(url, string.IsNullOrWhiteSpace(row.Title) ? null : row.Title.Trim()[..Math.Min(row.Title.Trim().Length, 200)],
                        string.IsNullOrWhiteSpace(row.Alias) ? null : row.Alias.Trim(), null, null, null, req.OpenInApp, req.TrackPixels), caller, ct);
                    results.Add(new BulkRowResult(i + 1, url, links.ToDto(link), null, null));
                }
                catch (LinkException ex)
                {
                    results.Add(new BulkRowResult(i + 1, url, null, ex.Code, ex.Message));
                    if (ex.Code == "quota_exceeded") // the rest would fail the same way
                    {
                        for (var j = i + 1; j < req.Rows.Count; j++)
                            results.Add(new BulkRowResult(j + 1, (req.Rows[j].Url ?? "").Trim(), null, ex.Code, ex.Message));
                        break;
                    }
                }
            }
            var created = results.Count(r => r.Link is not null);
            return Results.Ok(new BulkCreateResponse(created, results.Count - created, results));
        }).RequireRateLimiting(CreatePolicy);

        linksGroup.MapGet("/{id:guid}", async (Guid id, HttpContext ctx, LinkService links, CancellationToken ct) =>
        {
            try { return Results.Ok(links.ToDto(await links.FindOwnedAsync(id, ctx.ToCaller(), ct))); }
            catch (LinkException ex) { return ToProblem(ex); }
        });

        linksGroup.MapPatch("/{id:guid}", async (Guid id, UpdateLinkRequest req, HttpContext ctx, LinkService links, CancellationToken ct) =>
        {
            try { return Results.Ok(links.ToDto(await links.UpdateAsync(id, req, ctx.ToCaller(), ct))); }
            catch (LinkException ex) { return ToProblem(ex); }
        }).Validate<UpdateLinkRequest>();

        linksGroup.MapDelete("/{id:guid}", async (Guid id, HttpContext ctx, LinkService links, CancellationToken ct) =>
        {
            try
            {
                await links.DeleteAsync(id, ctx.ToCaller(), ct);
                return Results.NoContent();
            }
            catch (LinkException ex) { return ToProblem(ex); }
        });

        linksGroup.MapGet("/{id:guid}/stats", async (Guid id, int? days, HttpContext ctx, LinkService links, StatsService stats, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            try
            {
                var link = await links.FindOwnedAsync(id, caller, ct);
                return Results.Ok(await stats.ForLinksAsync([link.Id], link.Clicks, stats.ClampDays(days ?? 30, caller), false, ct));
            }
            catch (LinkException ex) { return ToProblem(ex); }
        });

        linksGroup.MapGet("/{id:guid}/export.csv", async (Guid id, int? days, HttpContext ctx, LinkService links, StatsService stats, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            if (!caller.IsPro)
            {
                return Errors.Forbidden("plan_required", "Xuất CSV là tính năng của gói Pro.");
            }
            try
            {
                var link = await links.FindOwnedAsync(id, caller, ct);
                var csv = await stats.ExportCsvAsync(link, stats.ClampDays(days ?? 90, caller), ct);
                return Results.File(Encoding.UTF8.GetBytes(csv), "text/csv; charset=utf-8", $"gon-{link.Code}-thong-ke.csv");
            }
            catch (LinkException ex) { return ToProblem(ex); }
        });

        api.MapGet("/stats/overview", async (int? days, HttpContext ctx, UrlDbContext db, StatsService stats, CancellationToken ct) =>
        {
            var caller = ctx.ToCaller();
            var mine = db.Links.Where(l => l.UserId == caller.UserId);
            var ids = await mine.Select(l => l.Id).ToListAsync(ct);
            var total = await mine.SumAsync(l => l.Clicks, ct);
            return Results.Ok(await stats.ForLinksAsync(ids, total, stats.ClampDays(days ?? 30, caller), true, ct));
        }).RequireAuthorization().WithTags("Stats");

        // Public helpers for the unlock / expired pages.
        api.MapGet("/public/links/{code}", async (string code, UrlDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var link = await db.Links.AsNoTracking().SingleOrDefaultAsync(l => l.Code == code, ct);
            if (link is null)
            {
                return Errors.NotFound("not_found", "Link không tồn tại.");
            }
            var now = clock.GetUtcNow();
            var status = link.DisabledAt is not null ? "disabled"
                : link.ExpiresAt is { } e && e <= now ? "expired"
                : link.MaxClicks is { } max && link.Uses >= max ? "limit"
                : "active";
            var secret = link.PasswordHash is not null || link.MaxClicks is not null;
            var host = Uri.TryCreate(link.OriginalUrl, UriKind.Absolute, out var u) ? u.Host : null;
            return Results.Ok(new LinkPreview(code, link.PasswordHash is not null, status, link.PasswordHash is not null ? null : host,
                secret || status != "active" ? null : link.OriginalUrl, secret ? null : link.Title, link.CreatedAt,
                link.MaxClicks is not null, link.Targets.Count > 0, AppLinks.AppName(link.OriginalUrl)));
        }).WithTags("Public");

        api.MapPost("/public/links/{code}/unlock", async (string code, UnlockRequest req, HttpContext ctx, UrlDbContext db,
            ClickQueue clicks, GeoLocator geo, CancellationToken ct) =>
        {
            var link = await db.Links.AsNoTracking().SingleOrDefaultAsync(l => l.Code == code, ct);
            if (link is null || link.DisabledAt is not null || link.ExpiresAt <= DateTimeOffset.UtcNow)
            {
                return Errors.NotFound("not_found", "Link không tồn tại hoặc đã hết hạn.");
            }
            if (!LinkService.VerifyPassword(link, req.Password ?? string.Empty))
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["password"] = ["Mật khẩu không đúng."] });
            }
            if (link.MaxClicks is not null && !await RedirectEndpoints.TryUseAsync(db, link.Id, ct))
            {
                return Errors.Problem(StatusCodes.Status410Gone, "limit_reached", "Link đã hết lượt sử dụng.");
            }
            clicks.TryEnqueue(RedirectEndpoints.Signal(ctx, link.Id));
            var country = geo.Locate(ctx.GetClientIp(), RedirectEndpoints.CountryHeader(ctx), null).Country;
            return Results.Ok(new UnlockResponse(LinkRules.Pick(link.OriginalUrl, link.Targets, ctx.Request.Headers.UserAgent.ToString(), country)));
        }).RequireRateLimiting(UnlockPolicy).WithTags("Public");

        api.MapPost("/reports", async (ReportRequest req, HttpContext ctx, UrlDbContext db, TurnstileVerifier turnstile,
            TimeProvider clock, CancellationToken ct) =>
        {
            if (!await turnstile.VerifyAsync(req.TurnstileToken, ctx.GetClientIp(), ct))
            {
                return Errors.BadRequest("captcha_failed", "Xác minh chống bot không thành công. Vui lòng thử lại.");
            }
            var code = req.Code.Trim();
            // Accept a full short URL as well as a bare code.
            if (Uri.TryCreate(code, UriKind.Absolute, out var u))
            {
                code = u.AbsolutePath.Trim('/');
            }
            db.AbuseReports.Add(new AbuseReport
            {
                Code = code,
                Reason = req.Reason,
                Details = req.Details,
                ReporterEmail = req.Email,
                ReporterIp = ctx.GetClientIp(),
                CreatedAt = clock.GetUtcNow(),
            });
            await db.SaveChangesAsync(ct);
            return Results.Accepted();
        }).Validate<ReportRequest>().RequireRateLimiting(AnonymousCreatePolicy).WithTags("Public");
    }

    private static async Task<IResult> List(HttpContext ctx, UrlDbContext db, LinkService links, TimeProvider clock,
        string? status, string? q, string? sort, string? tag, int page = 1, int pageSize = 10, CancellationToken ct = default)
    {
        var caller = ctx.ToCaller();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var now = clock.GetUtcNow();
        var soon = now.AddDays(7);

        var query = db.Links.AsNoTracking().Where(l => l.UserId == caller.UserId);
        query = status switch
        {
            "active" => query.Where(l => l.DisabledAt == null && (l.ExpiresAt == null || l.ExpiresAt > now) && (l.MaxClicks == null || l.Uses < l.MaxClicks)),
            "expiring" => query.Where(l => l.DisabledAt == null && l.ExpiresAt > now && l.ExpiresAt <= soon),
            "expired" => query.Where(l => l.DisabledAt != null || l.ExpiresAt <= now || (l.MaxClicks != null && l.Uses >= l.MaxClicks)),
            _ => query,
        };
        if (!string.IsNullOrWhiteSpace(tag))
        {
            var t = tag.Trim().ToLowerInvariant();
            query = query.Where(l => l.Tags.Contains(t));
        }
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = $"%{q.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            query = query.Where(l => EF.Functions.ILike(l.Code, term) || EF.Functions.ILike(l.OriginalUrl, term)
                || (l.Title != null && EF.Functions.ILike(l.Title, term)));
        }
        query = sort switch
        {
            "oldest" => query.OrderBy(l => l.CreatedAt),
            "clicks" => query.OrderByDescending(l => l.Clicks).ThenByDescending(l => l.CreatedAt),
            _ => query.OrderByDescending(l => l.CreatedAt),
        };

        var total = await query.CountAsync(ct);
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return Results.Ok(new PagedResult<LinkDto>(items.Select(links.ToDto).ToList(), page, pageSize, total));
    }

    private static async Task<IResult> Summary(HttpContext ctx, UrlDbContext db, LinkService links, IOptions<ShortLinkOptions> options, TimeProvider clock, CancellationToken ct)
    {
        var caller = ctx.ToCaller();
        var now = clock.GetUtcNow();
        var soon = now.AddDays(options.Value.ExpiringSoonDays);
        var mine = db.Links.Where(l => l.UserId == caller.UserId);
        var today = links.StartOfToday();
        var month = links.StartOfMonth();
        var since30 = today.AddDays(-29);
        var since60 = today.AddDays(-59);

        var totalLinks = await mine.CountAsync(ct);
        var totalClicks = await mine.SumAsync(l => l.Clicks, ct);
        var active = await mine.CountAsync(l => l.DisabledAt == null && (l.ExpiresAt == null || l.ExpiresAt > now) && (l.MaxClicks == null || l.Uses < l.MaxClicks), ct);
        var expiring = await mine.CountAsync(l => l.DisabledAt == null && l.ExpiresAt > now && l.ExpiresAt <= soon, ct);
        var expired = await mine.CountAsync(l => l.DisabledAt != null || l.ExpiresAt <= now || (l.MaxClicks != null && l.Uses >= l.MaxClicks), ct);
        var createdThisMonth = await mine.CountAsync(l => l.CreatedAt >= month, ct);
        var createdLast7Days = await mine.CountAsync(l => l.CreatedAt >= today.AddDays(-6), ct);

        var recent = db.ClickEvents.Where(c => mine.Select(l => l.Id).Contains(c.LinkId) && c.OccurredAt >= since60);
        var clicksToday = await recent.CountAsync(c => c.OccurredAt >= today, ct);
        var clicksYesterday = await recent.CountAsync(c => c.OccurredAt >= today.AddDays(-1) && c.OccurredAt < today, ct);
        var last30 = await recent.CountAsync(c => c.OccurredAt >= since30, ct);
        var prev30 = await recent.CountAsync(c => c.OccurredAt < since30, ct);

        return Results.Ok(new LinkSummary(totalLinks, totalClicks, clicksToday, active, createdThisMonth,
            caller.IsPro ? null : Plans.FreeMonthlyLinkLimit, caller.Plan,
            last30, prev30, clicksYesterday, createdLast7Days, new StatusCounts(totalLinks, active, expiring, expired)));
    }
}

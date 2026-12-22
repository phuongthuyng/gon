using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Gon.UrlService.Endpoints;

public sealed record AdminOverview(int Links, int LinksLast7Days, long ClicksToday, int OpenReports, int DisabledLinks, int BlockedDomains, int BioPages);
public sealed record AdminLinkDto(Guid Id, string Code, string ShortUrl, string OriginalUrl, string? Title, Guid? UserId, string? OwnerEmail,
    long Clicks, DateTimeOffset CreatedAt, DateTimeOffset? DisabledAt, string? DisabledReason, int OpenReports);
public sealed record AdminLinkPage(List<AdminLinkDto> Items, int Total, int Page, int PageSize);
public sealed record AdminReportDto(Guid Id, string Code, string Reason, string? Details, string? ReporterEmail, string Status, DateTimeOffset CreatedAt,
    Guid? LinkId, string? OriginalUrl, bool LinkDisabled);
public sealed record DisableRequest(string? Reason);
public sealed record ResolveReportRequest(string Action);
public sealed record BlockDomainRequest(string Domain, string? Reason, bool DisableExisting = true);
public sealed record BlockedDomainDto(string Domain, string? Reason, DateTimeOffset CreatedAt);

/// <summary>Admin-only moderation: every link, abuse reports, disabling scam links and blocking bad domains.</summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this WebApplication app)
    {
        var admin = app.MapGroup("/api/v1/admin").RequireAuthorization(GonClaims.AdminPolicy).WithTags("Admin");

        admin.MapGet("/overview", async (UrlDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var now = clock.GetUtcNow();
            var today = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
            return Results.Ok(new AdminOverview(
                await db.Links.CountAsync(ct),
                await db.Links.CountAsync(l => l.CreatedAt >= now.AddDays(-7), ct),
                await db.ClickEvents.LongCountAsync(c => c.OccurredAt >= today, ct),
                await db.AbuseReports.CountAsync(r => r.Status == ReportStatus.Open, ct),
                await db.Links.CountAsync(l => l.DisabledAt != null, ct),
                await db.BlockedDomains.CountAsync(ct),
                await db.BioPages.CountAsync(ct)));
        });

        admin.MapGet("/links", async (string? q, string? filter, Guid? userId, int? page, UrlDbContext db, IOptions<ShortLinkOptions> o, CancellationToken ct) =>
        {
            const int size = 20;
            var p = Math.Max(1, page ?? 1);
            var query = db.Links.AsNoTracking();
            if (userId is { } uid) query = query.Where(l => l.UserId == uid);
            if (!string.IsNullOrWhiteSpace(q))
            {
                var term = q.Trim().ToLower();
                query = query.Where(l => l.Code.ToLower() == term || l.OriginalUrl.ToLower().Contains(term) || (l.Title != null && l.Title.ToLower().Contains(term)));
            }
            query = filter switch
            {
                "disabled" => query.Where(l => l.DisabledAt != null),
                "reported" => query.Where(l => db.AbuseReports.Any(r => r.Code == l.Code && r.Status == ReportStatus.Open)),
                _ => query,
            };
            var total = await query.CountAsync(ct);
            var baseUrl = o.Value.ShortBaseUrl.TrimEnd('/');
            var items = await query.OrderByDescending(l => l.CreatedAt).Skip((p - 1) * size).Take(size)
                .Select(l => new AdminLinkDto(l.Id, l.Code, baseUrl + "/" + l.Code, l.OriginalUrl, l.Title, l.UserId,
                    db.UserProfiles.Where(u => u.UserId == l.UserId).Select(u => u.Email).FirstOrDefault(),
                    l.Clicks, l.CreatedAt, l.DisabledAt, l.DisabledReason,
                    db.AbuseReports.Count(r => r.Code == l.Code && r.Status == ReportStatus.Open)))
                .ToListAsync(ct);
            return Results.Ok(new AdminLinkPage(items, total, p, size));
        });

        admin.MapPost("/links/{id:guid}/disable", async (Guid id, DisableRequest req, HttpContext ctx, UrlDbContext db, LinkCache cache,
            TimeProvider clock, ILoggerFactory lf, CancellationToken ct) =>
        {
            var link = await db.Links.FindAsync([id], ct);
            if (link is null) return Results.NotFound();
            link.DisabledAt ??= clock.GetUtcNow();
            link.DisabledReason = Clip(req.Reason) ?? "Vi phạm chính sách";
            await db.AbuseReports.Where(r => r.Code == link.Code && r.Status == ReportStatus.Open)
                .ExecuteUpdateAsync(s => s.SetProperty(r => r.Status, ReportStatus.Actioned), ct);
            await db.SaveChangesAsync(ct);
            await cache.InvalidateAsync(link.Code);
            lf.CreateLogger("Admin").LogWarning("Admin {Admin} disabled link {Code}", ctx.User.GetUserId(), link.Code);
            return Results.NoContent();
        });

        admin.MapPost("/links/{id:guid}/enable", async (Guid id, UrlDbContext db, LinkCache cache, CancellationToken ct) =>
        {
            var link = await db.Links.FindAsync([id], ct);
            if (link is null) return Results.NotFound();
            link.DisabledAt = null;
            link.DisabledReason = null;
            await db.SaveChangesAsync(ct);
            await cache.InvalidateAsync(link.Code);
            return Results.NoContent();
        });

        // Used together with banning an account: switch off everything it created.
        admin.MapPost("/users/{userId:guid}/disable-links", async (Guid userId, DisableRequest req, UrlDbContext db, LinkCache cache,
            TimeProvider clock, CancellationToken ct) =>
        {
            var codes = await db.Links.Where(l => l.UserId == userId && l.DisabledAt == null).Select(l => l.Code).ToListAsync(ct);
            var reason = Clip(req.Reason) ?? "Tài khoản bị khoá";
            var now = clock.GetUtcNow();
            await db.Links.Where(l => l.UserId == userId && l.DisabledAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(l => l.DisabledAt, now).SetProperty(l => l.DisabledReason, reason), ct);
            await db.BioPages.Where(b => b.UserId == userId).ExecuteUpdateAsync(s => s.SetProperty(b => b.Published, false), ct);
            await cache.InvalidateAsync(codes);
            return Results.Ok(new { disabled = codes.Count });
        });

        admin.MapGet("/reports", async (string? status, UrlDbContext db, CancellationToken ct) =>
        {
            var st = status switch { "actioned" => ReportStatus.Actioned, "dismissed" => ReportStatus.Dismissed, _ => ReportStatus.Open };
            var items = await db.AbuseReports.AsNoTracking().Where(r => r.Status == st).OrderByDescending(r => r.CreatedAt).Take(100)
                .Select(r => new
                {
                    r,
                    link = db.Links.Where(l => l.Code == r.Code).Select(l => new { l.Id, l.OriginalUrl, Disabled = l.DisabledAt != null }).FirstOrDefault(),
                })
                .ToListAsync(ct);
            return Results.Ok(items.Select(x => new AdminReportDto(x.r.Id, x.r.Code, x.r.Reason, x.r.Details, x.r.ReporterEmail,
                x.r.Status.ToString().ToLowerInvariant(), x.r.CreatedAt, x.link?.Id, x.link?.OriginalUrl, x.link?.Disabled ?? false)));
        });

        admin.MapPost("/reports/{id:guid}/resolve", async (Guid id, ResolveReportRequest req, UrlDbContext db, LinkCache cache,
            TimeProvider clock, CancellationToken ct) =>
        {
            var report = await db.AbuseReports.FindAsync([id], ct);
            if (report is null) return Results.NotFound();
            if (req.Action == "disable")
            {
                var link = await db.Links.FirstOrDefaultAsync(l => l.Code == report.Code, ct);
                if (link is not null)
                {
                    link.DisabledAt ??= clock.GetUtcNow();
                    link.DisabledReason = $"Bị báo cáo: {report.Reason}";
                    await cache.InvalidateAsync(link.Code);
                }
                await db.AbuseReports.Where(r => r.Code == report.Code && r.Status == ReportStatus.Open)
                    .ExecuteUpdateAsync(s => s.SetProperty(r => r.Status, ReportStatus.Actioned), ct);
            }
            else
            {
                report.Status = ReportStatus.Dismissed;
            }
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        admin.MapGet("/blocked-domains", async (UrlDbContext db, CancellationToken ct) =>
            Results.Ok(await db.BlockedDomains.AsNoTracking().OrderByDescending(d => d.CreatedAt)
                .Select(d => new BlockedDomainDto(d.Domain, d.Reason, d.CreatedAt)).ToListAsync(ct)));

        admin.MapPost("/blocked-domains", async (BlockDomainRequest req, UrlDbContext db, BlockList blockList, LinkCache cache,
            TimeProvider clock, CancellationToken ct) =>
        {
            var domain = BlockList.NormalizeDomain(req.Domain);
            if (domain is null)
                return Errors.BadRequest("invalid_domain", "Tên miền không hợp lệ, ví dụ: lua-dao.com");
            if (!await db.BlockedDomains.AnyAsync(d => d.Domain == domain, ct))
            {
                db.BlockedDomains.Add(new BlockedDomain { Domain = domain, Reason = Clip(req.Reason), CreatedAt = clock.GetUtcNow() });
                await db.SaveChangesAsync(ct);
                await blockList.InvalidateAsync();
            }

            var disabled = 0;
            if (req.DisableExisting)
            {
                // Cheap pre-filter in SQL, exact host match (domain or subdomain) in memory.
                var candidates = await db.Links.Where(l => l.DisabledAt == null && l.OriginalUrl.ToLower().Contains(domain)).ToListAsync(ct);
                foreach (var l in candidates.Where(l => HostMatches(l.OriginalUrl, domain)))
                {
                    l.DisabledAt = clock.GetUtcNow();
                    l.DisabledReason = $"Tên miền bị chặn: {domain}";
                    disabled++;
                }
                await db.SaveChangesAsync(ct);
                await cache.InvalidateAsync(candidates.Where(l => l.DisabledAt != null).Select(l => l.Code));
            }
            return Results.Ok(new { domain, disabledLinks = disabled });
        });

        admin.MapDelete("/blocked-domains/{domain}", async (string domain, UrlDbContext db, BlockList blockList, CancellationToken ct) =>
        {
            await db.BlockedDomains.Where(d => d.Domain == domain.ToLowerInvariant()).ExecuteDeleteAsync(ct);
            await blockList.InvalidateAsync();
            return Results.NoContent();
        });
    }

    private static bool HostMatches(string url, string domain) =>
        Uri.TryCreate(url, UriKind.Absolute, out var u) &&
        (u.Host.Equals(domain, StringComparison.OrdinalIgnoreCase) || u.Host.EndsWith("." + domain, StringComparison.OrdinalIgnoreCase));

    private static string? Clip(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim()[..Math.Min(s.Trim().Length, 300)];
}

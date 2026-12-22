using Gon.ServiceDefaults;
using Gon.UrlService.Contracts;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Gon.UrlService.Endpoints;

/// <summary>"Link in bio" pages: gon-link.tech/@handle with a list of links.</summary>
public static class BioEndpoints
{
    public static void MapBioEndpoints(this IEndpointRouteBuilder app)
    {
        var mine = app.MapGroup("/api/v1/bio").RequireAuthorization().WithTags("Bio");

        mine.MapGet("/", async (HttpContext ctx, UrlDbContext db, IOptions<ShortLinkOptions> o, CancellationToken ct) =>
        {
            var page = await db.BioPages.AsNoTracking().Include(p => p.Items)
                .SingleOrDefaultAsync(p => p.UserId == ctx.ToCaller().UserId, ct);
            return page is null ? Errors.NotFound("no_bio", "Bạn chưa tạo trang bio.") : Results.Ok(ToDto(page, o.Value));
        });

        mine.MapGet("/handle-available", async (string handle, HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
        {
            var h = BioRules.Normalize(handle);
            if (BioRules.Validate(h) is { } error)
            {
                return Results.Ok(new HandleAvailability(h, false, error));
            }
            var taken = await db.BioPages.AnyAsync(p => p.Handle == h && p.UserId != ctx.ToCaller().UserId, ct);
            return Results.Ok(new HandleAvailability(h, !taken, taken ? "Tên trang này đã có người dùng." : null));
        });

        mine.MapPut("/", async (SaveBioPageRequest req, HttpContext ctx, UrlDbContext db, BlockList blocked,
            IOptions<ShortLinkOptions> o, TimeProvider clock, CancellationToken ct) =>
        {
            var userId = ctx.ToCaller().UserId!.Value;
            var errors = new Dictionary<string, string[]>();
            var handle = BioRules.Normalize(req.Handle);
            if (BioRules.Validate(handle) is { } handleError) errors["handle"] = [handleError];
            var title = req.Title?.Trim() ?? string.Empty;
            if (title.Length is 0 or > 80) errors["title"] = ["Tên hiển thị dài 1–80 ký tự."];
            if (req.Bio?.Length > 300) errors["bio"] = ["Giới thiệu tối đa 300 ký tự."];
            if (!BioRules.Themes.Contains(req.Theme)) errors["theme"] = ["Giao diện không hợp lệ."];
            string? avatar = null;
            if (!string.IsNullOrWhiteSpace(req.AvatarUrl))
            {
                if (!Uri.TryCreate(req.AvatarUrl.Trim(), UriKind.Absolute, out var a) || a.Scheme != Uri.UriSchemeHttps || a.AbsoluteUri.Length > 500)
                    errors["avatarUrl"] = ["Ảnh đại diện phải là đường dẫn https://."];
                else avatar = a.AbsoluteUri;
            }
            if (req.Items.Count > BioRules.MaxItems) errors["items"] = [$"Tối đa {BioRules.MaxItems} link."];

            var items = new List<BioItem>();
            for (var i = 0; i < Math.Min(req.Items.Count, BioRules.MaxItems); i++)
            {
                var it = req.Items[i];
                var (url, urlError) = UrlRules.Normalize(it.Url, []);
                if (urlError is not null) { errors[$"items[{i}].url"] = [urlError]; continue; }
                if (await blocked.IsBlockedAsync(url!, ct)) { errors[$"items[{i}].url"] = ["Tên miền này đã bị chặn trên Gọn."]; continue; }
                var itemTitle = it.Title?.Trim() ?? string.Empty;
                if (itemTitle.Length is 0 or > 80) { errors[$"items[{i}].title"] = ["Tiêu đề link dài 1–80 ký tự."]; continue; }
                items.Add(new BioItem
                {
                    Id = it.Id ?? Guid.CreateVersion7(), Title = itemTitle, Url = url!, Position = i, Enabled = it.Enabled,
                    Emoji = string.IsNullOrWhiteSpace(it.Emoji) ? null : it.Emoji.Trim()[..Math.Min(it.Emoji.Trim().Length, 16)],
                });
            }
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            var now = clock.GetUtcNow();
            var page = await db.BioPages.Include(p => p.Items).SingleOrDefaultAsync(p => p.UserId == userId, ct);
            if (page is null)
            {
                page = new BioPage { UserId = userId, CreatedAt = now };
                db.BioPages.Add(page);
            }
            page.Handle = handle;
            page.Title = title;
            page.Bio = string.IsNullOrWhiteSpace(req.Bio) ? null : req.Bio.Trim();
            page.AvatarUrl = avatar;
            page.Theme = req.Theme;
            page.Published = req.Published;
            page.UpdatedAt = now;

            // Keep click counts of items that still exist.
            var old = page.Items.ToDictionary(i => i.Id);
            foreach (var removed in page.Items.Where(i => items.All(n => n.Id != i.Id)).ToList())
            {
                db.BioItems.Remove(removed);
            }
            foreach (var item in items)
            {
                if (old.TryGetValue(item.Id, out var existing))
                {
                    existing.Title = item.Title;
                    existing.Url = item.Url;
                    existing.Emoji = item.Emoji;
                    existing.Position = item.Position;
                    existing.Enabled = item.Enabled;
                }
                else
                {
                    item.Id = Guid.CreateVersion7(); // never trust client-chosen ids for new rows
                    item.PageId = page.Id;
                    db.BioItems.Add(item);
                }
            }

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["handle"] = ["Tên trang này đã có người dùng."] });
            }
            var saved = await db.BioPages.AsNoTracking().Include(p => p.Items).SingleAsync(p => p.Id == page.Id, ct);
            return Results.Ok(ToDto(saved, o.Value));
        });

        mine.MapDelete("/", async (HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
        {
            await db.BioPages.Where(p => p.UserId == ctx.ToCaller().UserId).ExecuteDeleteAsync(ct);
            return Results.NoContent();
        });

        var pub = app.MapGroup("/api/v1/public/bio").WithTags("Public");

        pub.MapGet("/{handle}", async (string handle, HttpContext ctx, UrlDbContext db, CancellationToken ct) =>
        {
            var h = BioRules.Normalize(handle);
            var page = await db.BioPages.AsNoTracking().Include(p => p.Items)
                .SingleOrDefaultAsync(p => p.Handle == h && p.Published, ct);
            if (page is null)
            {
                return Errors.NotFound("not_found", "Không tìm thấy trang.");
            }
            if (!ClickEnricher.LooksLikeBot(ctx.Request.Headers.UserAgent.ToString()))
            {
                await db.BioPages.Where(p => p.Id == page.Id).ExecuteUpdateAsync(s => s.SetProperty(p => p.Views, p => p.Views + 1), ct);
            }
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.Ok(new PublicBioPage(page.Handle, page.Title, page.Bio, page.AvatarUrl, page.Theme,
                page.Items.Where(i => i.Enabled).OrderBy(i => i.Position)
                    .Select(i => new PublicBioItem(i.Id, i.Title, i.Emoji, new Uri(i.Url).Host)).ToList()));
        });

        // Server-rendered copy of a bio page for link-preview and search bots (Facebook, Zalo, Google…), which do not run the
        // web app's JavaScript. Same content people see, plus Open Graph tags. Bot visits are not counted as views.
        pub.MapGet("/{handle}/share", async (string handle, UrlDbContext db, IOptions<ShortLinkOptions> o, CancellationToken ct) =>
        {
            var h = BioRules.Normalize(handle);
            var page = await db.BioPages.AsNoTracking().Include(p => p.Items)
                .SingleOrDefaultAsync(p => p.Handle == h && p.Published, ct);
            if (page is null)
            {
                return Results.NotFound();
            }
            var web = o.Value.WebBaseUrl.TrimEnd('/');
            return new BioShareHtml(BioShare.Render(page, web));
        });

        // Counts the click, then opens the destination (in its app on phones, like short links).
        pub.MapGet("/{handle}/go/{itemId:guid}", async (string handle, Guid itemId, HttpContext ctx, UrlDbContext db,
            IOptions<ShortLinkOptions> o, CancellationToken ct) =>
        {
            var h = BioRules.Normalize(handle);
            var item = await db.BioItems.AsNoTracking()
                .Where(i => i.Id == itemId && i.Enabled && db.BioPages.Any(p => p.Id == i.PageId && p.Handle == h && p.Published))
                .Select(i => new { i.Id, i.Url }).SingleOrDefaultAsync(ct);
            if (item is null)
            {
                return Results.Redirect($"{o.Value.WebBaseUrl.TrimEnd('/')}/@{h}");
            }
            var ua = ctx.Request.Headers.UserAgent.ToString();
            ctx.Response.Headers.CacheControl = "private, no-store";
            if (ClickEnricher.LooksLikeBot(ua))
            {
                return Results.Redirect(item.Url);
            }
            await db.BioItems.Where(i => i.Id == item.Id).ExecuteUpdateAsync(s => s.SetProperty(i => i.Clicks, i => i.Clicks + 1), ct);
            var appTarget = AppLinks.Match(item.Url, ua);
            return appTarget is null ? Results.Redirect(item.Url) : Interstitial.Result(item.Url, appTarget, null);
        });
    }

    private static BioPageDto ToDto(BioPage p, ShortLinkOptions o) => new(
        p.Id, p.Handle, $"{o.WebBaseUrl.TrimEnd('/')}/@{p.Handle}", p.Title, p.Bio, p.AvatarUrl, p.Theme, p.Published, p.Views,
        p.Items.OrderBy(i => i.Position).Select(i => new BioItemDto(i.Id, i.Title, i.Url, i.Emoji, i.Enabled, i.Clicks, AppLinks.AppName(i.Url))).ToList());
}

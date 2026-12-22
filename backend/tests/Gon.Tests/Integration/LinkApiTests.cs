extern alias UrlSvc;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Gon.ServiceDefaults;
using Microsoft.Extensions.DependencyInjection;
using LinkDto = UrlSvc::Gon.UrlService.Contracts.LinkDto;
using LinkStats = UrlSvc::Gon.UrlService.Contracts.LinkStats;
using AliasAvailability = UrlSvc::Gon.UrlService.Contracts.AliasAvailability;
using LinkSummary = UrlSvc::Gon.UrlService.Contracts.LinkSummary;
using StatusCounts = UrlSvc::Gon.UrlService.Contracts.StatusCounts;
using ClickEvent = UrlSvc::Gon.UrlService.Data.ClickEvent;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class LinkApiTests(ServicesFixture fx)
{
    private static async Task<string?> ErrorCode(HttpResponseMessage r) =>
        JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.TryGetProperty("code", out var c) ? c.GetString() : null;

    [Fact]
    public async Task Creates_link_with_alias_and_redirects()
    {
        var client = fx.UrlClient(Guid.NewGuid());
        var alias = "sale-" + Guid.NewGuid().ToString("N")[..6];

        var created = await client.PostAsJsonAsync("/api/v1/links", new { url = "shopee.vn/sale", title = "Sale", alias });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var link = (await created.Content.ReadFromJsonAsync<LinkDto>())!;
        Assert.Equal(alias, link.Code);
        Assert.Equal($"https://gon.test/{alias}", link.ShortUrl);
        Assert.Equal("https://shopee.vn/sale", link.OriginalUrl);

        var redirect = await fx.UrlClient().GetAsync($"/{alias}");
        Assert.Equal(HttpStatusCode.Redirect, redirect.StatusCode);
        Assert.Equal("https://shopee.vn/sale", redirect.Headers.Location!.ToString());
        Assert.Contains("no-store", redirect.Headers.CacheControl!.ToString());
    }

    [Fact]
    public async Task Rejects_taken_and_reserved_aliases()
    {
        var a = fx.UrlClient(Guid.NewGuid());
        var b = fx.UrlClient(Guid.NewGuid());
        var alias = "dup-" + Guid.NewGuid().ToString("N")[..6];

        Assert.Equal(HttpStatusCode.Created, (await a.PostAsJsonAsync("/api/v1/links", new { url = "https://a.com", alias })).StatusCode);
        var dup = await b.PostAsJsonAsync("/api/v1/links", new { url = "https://b.com", alias });
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);
        Assert.Equal("alias_unavailable", await ErrorCode(dup));

        var reserved = await b.PostAsJsonAsync("/api/v1/links", new { url = "https://b.com", alias = "dashboard" });
        Assert.Equal(HttpStatusCode.Conflict, reserved.StatusCode);

        var check = await b.GetFromJsonAsync<AliasAvailability>($"/api/v1/links/alias-available?alias={alias}");
        Assert.False(check!.Available);
    }

    [Fact]
    public async Task Counts_clicks_atomically_and_ignores_bots()
    {
        var client = fx.UrlClient(Guid.NewGuid());
        var link = (await (await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/clicks" }))
            .Content.ReadFromJsonAsync<LinkDto>())!;

        var visitor = fx.UrlClient();
        visitor.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36");
        await Task.WhenAll(Enumerable.Range(0, 25).Select(_ => visitor.GetAsync($"/{link.Code}")));

        var bot = fx.UrlClient();
        bot.DefaultRequestHeaders.UserAgent.ParseAdd("facebookexternalhit/1.1");
        await bot.GetAsync($"/{link.Code}");

        LinkDto? after = null;
        for (var i = 0; i < 30 && after?.Clicks != 25; i++)
        {
            await Task.Delay(200);
            after = await client.GetFromJsonAsync<LinkDto>($"/api/v1/links/{link.Id}");
        }
        Assert.Equal(25, after!.Clicks);

        var stats = await client.GetFromJsonAsync<LinkStats>($"/api/v1/links/{link.Id}/stats?days=7");
        Assert.Equal(25, stats!.ClicksInRange);
        Assert.Equal(1, stats.UniqueVisitors);
        Assert.Equal(7, stats.Daily.Count);
        Assert.Contains(stats.Devices, d => d.Key == "desktop" && d.Clicks == 25);
    }

    [Fact]
    public async Task Users_cannot_touch_each_others_links()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var other = fx.UrlClient(Guid.NewGuid());
        var link = (await (await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/private" }))
            .Content.ReadFromJsonAsync<LinkDto>())!;

        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/links/{link.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.DeleteAsync($"/api/v1/links/{link.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/links/{link.Id}/stats")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await fx.UrlClient().GetAsync("/api/v1/links")).StatusCode);
    }

    [Fact]
    public async Task Changing_alias_breaks_the_old_short_link()
    {
        var client = fx.UrlClient(Guid.NewGuid());
        var alias = "old-" + Guid.NewGuid().ToString("N")[..6];
        var link = (await (await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/x", alias }))
            .Content.ReadFromJsonAsync<LinkDto>())!;
        await fx.UrlClient().GetAsync($"/{alias}"); // warm the cache

        var newAlias = "new-" + Guid.NewGuid().ToString("N")[..6];
        var patched = await client.PatchAsJsonAsync($"/api/v1/links/{link.Id}", new { alias = newAlias });
        Assert.Equal(HttpStatusCode.OK, patched.StatusCode);

        var old = await fx.UrlClient().GetAsync($"/{alias}");
        Assert.StartsWith("https://app.gon.test/not-found", old.Headers.Location!.ToString());
        var fresh = await fx.UrlClient().GetAsync($"/{newAlias}");
        Assert.Equal("https://example.com/x", fresh.Headers.Location!.ToString());
    }

    [Fact]
    public async Task Free_plan_cannot_use_pro_features_and_has_a_monthly_quota()
    {
        var client = fx.UrlClient(Guid.NewGuid());
        var withPassword = await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com", password = "secret" });
        Assert.Equal(HttpStatusCode.Forbidden, withPassword.StatusCode);
        Assert.Equal("plan_required", await ErrorCode(withPassword));

        for (var i = 0; i < Plans.FreeMonthlyLinkLimit; i++)
        {
            var ok = await client.PostAsJsonAsync("/api/v1/links", new { url = $"https://example.com/{i}" });
            Assert.Equal(HttpStatusCode.Created, ok.StatusCode);
        }
        var over = await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/over" });
        Assert.Equal(HttpStatusCode.Forbidden, over.StatusCode);
        Assert.Equal("quota_exceeded", await ErrorCode(over));

        var summary = await client.GetFromJsonAsync<LinkSummary>("/api/v1/links/summary");
        Assert.Equal(Plans.FreeMonthlyLinkLimit, summary!.CreatedThisMonth);
    }

    [Fact]
    public async Task Password_protected_link_requires_unlock()
    {
        var pro = fx.UrlClient(Guid.NewGuid(), Plans.Pro);
        var link = (await (await pro.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/secret", password = "mat-khau" }))
            .Content.ReadFromJsonAsync<LinkDto>())!;
        Assert.True(link.HasPassword);

        var redirect = await fx.UrlClient().GetAsync($"/{link.Code}");
        Assert.Equal($"https://app.gon.test/unlock/{link.Code}", redirect.Headers.Location!.ToString());

        var wrong = await fx.UrlClient().PostAsJsonAsync($"/api/v1/public/links/{link.Code}/unlock", new { password = "sai" });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        var right = await fx.UrlClient().PostAsJsonAsync($"/api/v1/public/links/{link.Code}/unlock", new { password = "mat-khau" });
        Assert.Equal(HttpStatusCode.OK, right.StatusCode);
        Assert.Contains("https://example.com/secret", await right.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Expired_link_redirects_to_expired_page()
    {
        var pro = fx.UrlClient(Guid.NewGuid(), Plans.Pro);
        var link = (await (await pro.PostAsJsonAsync("/api/v1/links",
            new { url = "https://example.com/soon", expiresAt = DateTimeOffset.UtcNow.AddMinutes(10) })).Content.ReadFromJsonAsync<LinkDto>())!;
        Assert.Equal("expiring", link.Status);

        // Move the expiry into the past directly in the database.
        using (var scope = fx.Url.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UrlSvc::Gon.UrlService.Data.UrlDbContext>();
            var entity = await db.Links.FindAsync(link.Id);
            entity!.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
            await scope.ServiceProvider.GetRequiredService<UrlSvc::Gon.UrlService.Services.LinkCache>().InvalidateAsync(link.Code);
        }

        var redirect = await fx.UrlClient().GetAsync($"/{link.Code}");
        Assert.Equal($"https://app.gon.test/expired?code={link.Code}", redirect.Headers.Location!.ToString());
    }

    [Fact]
    public async Task Summary_and_stats_compare_with_the_previous_period()
    {
        var pro = fx.UrlClient(Guid.NewGuid(), Plans.Pro);
        async Task<LinkDto> Create(object body) =>
            (await (await pro.PostAsJsonAsync("/api/v1/links", body)).Content.ReadFromJsonAsync<LinkDto>())!;
        var active = await Create(new { url = "https://example.com/a" });
        await Create(new { url = "https://example.com/b", expiresAt = DateTimeOffset.UtcNow.AddDays(3) });
        var old = await Create(new { url = "https://example.com/c", expiresAt = DateTimeOffset.UtcNow.AddDays(30) });

        using (var scope = fx.Url.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UrlSvc::Gon.UrlService.Data.UrlDbContext>();
            (await db.Links.FindAsync(old.Id))!.ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1);
            var now = DateTimeOffset.UtcNow;
            ClickEvent At(DateTimeOffset when, string visitor) => new() { LinkId = active.Id, OccurredAt = when, VisitorHash = visitor };
            // 3 clicks in the last 30 days (one of them yesterday), 2 in the 30 days before that.
            db.ClickEvents.AddRange(
                At(now.AddDays(-1).AddHours(-1), "v1"), At(now.AddDays(-5), "v2"), At(now.AddDays(-10), "v2"),
                At(now.AddDays(-40), "v3"), At(now.AddDays(-45), "v4"));
            await db.SaveChangesAsync();
        }

        var summary = (await pro.GetFromJsonAsync<LinkSummary>("/api/v1/links/summary"))!;
        Assert.Equal(new StatusCounts(3, 2, 1, 1), summary.Counts);
        Assert.Equal(3, summary.CreatedLast7Days);
        Assert.Equal(3, summary.ClicksLast30Days);
        Assert.Equal(2, summary.ClicksPrev30Days);

        var stats = (await pro.GetFromJsonAsync<LinkStats>($"/api/v1/links/{active.Id}/stats?days=30"))!;
        Assert.Equal(3, stats.ClicksInRange);
        Assert.Equal(2, stats.PrevClicksInRange);
        Assert.Equal(2, stats.PrevUniqueVisitors);
    }

    [Fact]
    public async Task Phones_open_the_app_and_pixels_fire_before_redirect()
    {
        var user = fx.UrlClient(Guid.NewGuid());
        var shop = (await (await user.PostAsJsonAsync("/api/v1/links", new { url = "https://shopee.vn/flash-sale" })).Content.ReadFromJsonAsync<LinkDto>())!;
        Assert.True(shop.OpenInApp);
        Assert.Equal("Shopee", shop.AppName);

        var phone = fx.UrlClient();
        phone.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36");
        var page = await phone.GetAsync($"/{shop.Code}");
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        var html = await page.Content.ReadAsStringAsync();
        Assert.Contains("package=com.shopee.vn", html);
        Assert.Contains("script-src 'nonce-", page.Headers.GetValues("Content-Security-Policy").Single());

        // Turned off → plain redirect, also for desktop browsers.
        await user.PatchAsJsonAsync($"/api/v1/links/{shop.Id}", new { openInApp = false });
        using (var scope = fx.Url.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<UrlSvc::Gon.UrlService.Services.LinkCache>().InvalidateAsync(shop.Code);
        Assert.Equal(HttpStatusCode.Redirect, (await phone.GetAsync($"/{shop.Code}")).StatusCode);

        // Pixels: owner settings + per-link switch.
        var bad = await user.PutAsJsonAsync("/api/v1/me/settings", new { facebookPixelId = "abc" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await user.PutAsJsonAsync("/api/v1/me/settings", new { facebookPixelId = "123456789012345" })).StatusCode);
        var tracked = (await (await user.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/ads", trackPixels = true })).Content.ReadFromJsonAsync<LinkDto>())!;
        var desktop = fx.UrlClient();
        desktop.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36");
        var pixelPage = await (await desktop.GetAsync($"/{tracked.Code}")).Content.ReadAsStringAsync();
        Assert.Contains("fbq('init',\"123456789012345\")", pixelPage);

        // Link-preview bots always get the plain redirect.
        var bot = fx.UrlClient();
        bot.DefaultRequestHeaders.UserAgent.ParseAdd("facebookexternalhit/1.1");
        Assert.Equal(HttpStatusCode.Redirect, (await bot.GetAsync($"/{tracked.Code}")).StatusCode);
    }

    [Fact]
    public async Task Anonymous_shorten_rejects_private_addresses()
    {
        var anon = fx.UrlClient();
        var bad = await anon.PostAsJsonAsync("/api/v1/shorten", new { url = "http://169.254.169.254/latest" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        var ok = await anon.PostAsJsonAsync("/api/v1/shorten", new { url = "https://example.com/anon" });
        Assert.Equal(HttpStatusCode.Created, ok.StatusCode);
    }
}

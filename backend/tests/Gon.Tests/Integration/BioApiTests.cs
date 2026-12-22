extern alias UrlSvc;
using System.Net;
using System.Net.Http.Json;
using BioPageDto = UrlSvc::Gon.UrlService.Contracts.BioPageDto;
using HandleAvailability = UrlSvc::Gon.UrlService.Contracts.HandleAvailability;
using PublicBioPage = UrlSvc::Gon.UrlService.Contracts.PublicBioPage;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class BioApiTests(ServicesFixture fx)
{
    private static object Page(string handle, params object[] items) =>
        new { handle, title = "Shop Thuỳ", bio = "Đồ handmade", avatarUrl = (string?)null, theme = "brand", published = true, items };

    [Fact]
    public async Task Owner_builds_a_page_visitors_see_it_and_clicks_are_counted()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var handle = "shop" + Guid.NewGuid().ToString("N")[..6];
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync("/api/v1/bio")).StatusCode);

        var saved = await owner.PutAsJsonAsync("/api/v1/bio", Page(handle,
            new { title = "Shopee", url = "shopee.vn/shop/123", emoji = "🛍️" },
            new { title = "Ẩn", url = "https://example.com/hidden", enabled = false }));
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        var page = (await saved.Content.ReadFromJsonAsync<BioPageDto>())!;
        Assert.Equal($"https://app.gon.test/@{handle}", page.Url);
        Assert.Equal("Shopee", page.Items[0].AppName);

        var visitor = fx.UrlClient();
        visitor.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36");
        var pub = (await visitor.GetFromJsonAsync<PublicBioPage>($"/api/v1/public/bio/{handle.ToUpperInvariant()}"))!;
        Assert.Single(pub.Items); // disabled item hidden
        Assert.Equal("shopee.vn", pub.Items[0].Host);

        var go = await visitor.GetAsync($"/api/v1/public/bio/{handle}/go/{pub.Items[0].Id}");
        Assert.Equal(HttpStatusCode.Redirect, go.StatusCode);
        Assert.Equal("https://shopee.vn/shop/123", go.Headers.Location!.ToString());

        var after = (await owner.GetFromJsonAsync<BioPageDto>("/api/v1/bio"))!;
        Assert.Equal(1, after.Items[0].Clicks);
        Assert.Equal(1, after.Views);

        // Re-saving keeps counters for existing items.
        await owner.PutAsJsonAsync("/api/v1/bio", Page(handle, new { id = after.Items[0].Id, title = "Shopee mới", url = "https://shopee.vn/shop/123" }));
        Assert.Equal(1, (await owner.GetFromJsonAsync<BioPageDto>("/api/v1/bio"))!.Items[0].Clicks);

        // The handle belongs to the owner now.
        var other = fx.UrlClient(Guid.NewGuid());
        var avail = await other.GetFromJsonAsync<HandleAvailability>($"/api/v1/bio/handle-available?handle={handle}");
        Assert.False(avail!.Available);
        Assert.Equal(HttpStatusCode.BadRequest, (await other.PutAsJsonAsync("/api/v1/bio", Page(handle))).StatusCode);

        // Link-preview bots get server-rendered HTML with Open Graph tags and the same links.
        var share = await fx.UrlClient().GetAsync($"/api/v1/public/bio/{handle}/share");
        Assert.Equal("text/html; charset=utf-8", share.Content.Headers.ContentType!.ToString());
        var html = await share.Content.ReadAsStringAsync();
        Assert.Contains($"<meta property=\"og:url\" content=\"https://app.gon.test/@{handle}\">", html);
        Assert.Contains("<meta property=\"og:image\" content=\"https://app.gon.test/og.png\">", html);
        Assert.Contains($"/api/v1/public/bio/{handle}/go/", html);
        Assert.DoesNotContain("Ẩn", html); // disabled item stays hidden
        Assert.Equal(1, (await owner.GetFromJsonAsync<BioPageDto>("/api/v1/bio"))!.Views); // bot visit not counted
    }

    [Theory]
    [InlineData("ab")]
    [InlineData("admin")]
    [InlineData("Có-dấu")]
    [InlineData("a..b")]
    public async Task Rejects_bad_handles(string handle)
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/v1/bio", Page(handle))).StatusCode);
    }

    [Fact]
    public async Task Unpublished_pages_are_hidden()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var handle = "draft" + Guid.NewGuid().ToString("N")[..6];
        await owner.PutAsJsonAsync("/api/v1/bio", new { handle, title = "Nháp", theme = "light", published = false, items = Array.Empty<object>() });
        Assert.Equal(HttpStatusCode.NotFound, (await fx.UrlClient().GetAsync($"/api/v1/public/bio/{handle}")).StatusCode);
    }
}

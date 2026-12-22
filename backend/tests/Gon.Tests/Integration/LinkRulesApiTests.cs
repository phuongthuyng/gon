using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class LinkRulesApiTests(ServicesFixture fx)
{
    private const string Chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";
    private const string IPhone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1";

    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    private HttpClient Visitor(string ua, string? country = null)
    {
        var c = fx.UrlClient();
        c.DefaultRequestHeaders.UserAgent.ParseAdd(ua);
        if (country is not null) c.DefaultRequestHeaders.Add("CF-IPCountry", country);
        return c;
    }

    [Fact]
    public async Task Tags_group_and_filter_links()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var a = await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/a", tags = new[] { " Tết 2027 ", "shopee", "SHOPEE" } });
        Assert.Equal(HttpStatusCode.Created, a.StatusCode);
        Assert.Equal(["tết 2027", "shopee"], (await Json(a)).GetProperty("tags").EnumerateArray().Select(t => t.GetString()));
        await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/b", tags = new[] { "shopee" } });
        await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/c" });

        var filtered = await Json(await owner.GetAsync("/api/v1/links?tag=shopee"));
        Assert.Equal(2, filtered.GetProperty("total").GetInt32());
        var tags = await Json(await owner.GetAsync("/api/v1/links/tags"));
        Assert.Equal("shopee", tags[0].GetProperty("tag").GetString());
        Assert.Equal(2, tags[0].GetProperty("count").GetInt32());

        var bad = await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/d", tags = new[] { "<script>" } });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await fx.UrlClient().PostAsJsonAsync("/api/v1/shorten", new { url = "https://example.com/e", tags = new[] { "x" } })).StatusCode);
    }

    [Fact]
    public async Task Limited_link_stops_after_its_last_use_and_bots_do_not_use_it()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var link = await Json(await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/once", maxClicks = 2 }));
        var code = link.GetProperty("code").GetString();

        Assert.Equal(HttpStatusCode.NoContent, (await Visitor("facebookexternalhit/1.1").GetAsync($"/{code}")).StatusCode);
        var preview = await Json(await fx.UrlClient().GetAsync($"/api/v1/public/links/{code}"));
        Assert.True(preview.GetProperty("limited").GetBoolean());
        Assert.Equal(JsonValueKind.Null, preview.GetProperty("url").ValueKind); // destination stays private

        for (var i = 0; i < 2; i++)
            Assert.Equal("https://example.com/once", (await Visitor(Chrome).GetAsync($"/{code}")).Headers.Location!.ToString());
        var third = await Visitor(Chrome).GetAsync($"/{code}");
        Assert.Contains("reason=limit", third.Headers.Location!.ToString());

        var after = await Json(await owner.GetAsync($"/api/v1/links/{link.GetProperty("id")}"));
        Assert.Equal(2, after.GetProperty("uses").GetInt32());
        Assert.Equal("expired", after.GetProperty("status").GetString());

        // Raising the limit starts counting again.
        await owner.PatchAsJsonAsync($"/api/v1/links/{link.GetProperty("id")}", new { maxClicks = 5 });
        Assert.Equal("https://example.com/once", (await Visitor(Chrome).GetAsync($"/{code}")).Headers.Location!.ToString());
    }

    [Fact]
    public async Task Device_and_country_rules_pick_the_destination()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var link = await Json(await owner.PostAsJsonAsync("/api/v1/links", new
        {
            url = "https://example.com/app",
            targets = new[]
            {
                new { kind = "os", value = "iOS", url = "https://apps.apple.com/vn/app/id123" },
                new { kind = "country", value = "vn", url = "https://example.vn/" },
            },
        }));
        var code = link.GetProperty("code").GetString();
        Assert.Equal("VN", link.GetProperty("targets")[1].GetProperty("value").GetString());

        Assert.Equal("https://apps.apple.com/vn/app/id123", (await Visitor(IPhone, "VN").GetAsync($"/{code}")).Headers.Location!.ToString());
        Assert.Equal("https://example.vn/", (await Visitor(Chrome, "VN").GetAsync($"/{code}")).Headers.Location!.ToString());
        Assert.Equal("https://example.com/app", (await Visitor(Chrome, "US").GetAsync($"/{code}")).Headers.Location!.ToString());

        var invalid = await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/x", targets = new[] { new { kind = "os", value = "nokia", url = "https://a.com" } } });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        var internalUrl = await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/x", targets = new[] { new { kind = "os", value = "ios", url = "http://localhost/admin" } } });
        Assert.Equal(HttpStatusCode.BadRequest, internalUrl.StatusCode);

        // Clearing the rules sends everyone to the main destination.
        await owner.PatchAsJsonAsync($"/api/v1/links/{link.GetProperty("id")}", new { targets = Array.Empty<object>() });
        Assert.Equal("https://example.com/app", (await Visitor(IPhone).GetAsync($"/{code}")).Headers.Location!.ToString());
    }

    [Fact]
    public async Task Plus_suffix_opens_the_preview_page()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var link = await Json(await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://shopee.vn/ao-thun", title = "Áo thun" }));
        var code = link.GetProperty("code").GetString();

        var plus = await Visitor(Chrome).GetAsync($"/{code}+");
        Assert.Equal(HttpStatusCode.Redirect, plus.StatusCode);
        Assert.Equal($"https://app.gon.test/preview/{code}", plus.Headers.Location!.ToString());

        var preview = await Json(await fx.UrlClient().GetAsync($"/api/v1/public/links/{code}"));
        Assert.Equal("https://shopee.vn/ao-thun", preview.GetProperty("url").GetString());
        Assert.Equal("Áo thun", preview.GetProperty("title").GetString());
        Assert.Equal("Shopee", preview.GetProperty("appName").GetString());
    }
}

extern alias UrlSvc;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using UrlSvc::Gon.UrlService.Services;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class ApiKeyTests(ServicesFixture fx)
{
    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    [Fact]
    public async Task Key_acts_as_its_owner_on_link_endpoints_only_until_revoked()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var created = await Json(await owner.PostAsJsonAsync("/api/v1/api-keys", new { name = "Zapier" }));
        var secret = created.GetProperty("secret").GetString()!;
        Assert.StartsWith("gon_", secret);
        Assert.Equal(secret[..12], created.GetProperty("key").GetProperty("prefix").GetString());

        var api = fx.UrlClient();
        api.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", secret);
        var link = await api.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/from-api" });
        Assert.Equal(HttpStatusCode.Created, link.StatusCode);

        var viaHeader = fx.UrlClient();
        viaHeader.DefaultRequestHeaders.Add("X-Api-Key", secret);
        var list = await Json(await viaHeader.GetAsync("/api/v1/links"));
        Assert.Equal(1, list.GetProperty("total").GetInt32());

        // Keys cannot manage keys or settings.
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.GetAsync("/api/v1/api-keys")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.GetAsync("/api/v1/me/settings")).StatusCode);

        var keys = await Json(await owner.GetAsync("/api/v1/api-keys"));
        Assert.NotEqual(JsonValueKind.Null, keys[0].GetProperty("lastUsedAt").ValueKind);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/v1/api-keys/{keys[0].GetProperty("id")}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.GetAsync("/api/v1/links")).StatusCode);

        var bad = fx.UrlClient();
        bad.DefaultRequestHeaders.Add("X-Api-Key", "gon_notarealkey");
        Assert.Equal(HttpStatusCode.Unauthorized, (await bad.GetAsync("/api/v1/links")).StatusCode);
    }
}

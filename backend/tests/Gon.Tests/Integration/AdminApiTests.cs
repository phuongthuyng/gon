using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class AdminApiTests(ServicesFixture fx)
{
    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    [Fact]
    public async Task Only_admins_reach_admin_endpoints()
    {
        Assert.Equal(HttpStatusCode.Forbidden, (await fx.UrlClient(Guid.NewGuid()).GetAsync("/api/v1/admin/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await fx.UrlClient().GetAsync("/api/v1/admin/links")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await fx.UrlClient(Guid.NewGuid(), admin: true).GetAsync("/api/v1/admin/overview")).StatusCode);
    }

    [Fact]
    public async Task Reported_link_is_disabled_and_blocked_domain_stops_new_and_old_links()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var admin = fx.UrlClient(Guid.NewGuid(), admin: true);
        var host = $"scam{Guid.NewGuid():N}"[..14] + ".com";

        var link = await Json(await owner.PostAsJsonAsync("/api/v1/links", new { url = $"https://{host}/login" }));
        var code = link.GetProperty("code").GetString()!;
        var other = await Json(await owner.PostAsJsonAsync("/api/v1/links", new { url = $"https://www.{host}/x" }));

        Assert.Equal(HttpStatusCode.Accepted, (await fx.UrlClient().PostAsJsonAsync("/api/v1/reports", new { code, reason = "phishing" })).StatusCode);
        var reports = await Json(await admin.GetAsync("/api/v1/admin/reports"));
        var report = reports.EnumerateArray().Single(r => r.GetProperty("code").GetString() == code);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync($"/api/v1/admin/reports/{report.GetProperty("id")}/resolve", new { action = "disable" })).StatusCode);

        var go = await fx.UrlClient().GetAsync($"/{code}");
        Assert.Equal(HttpStatusCode.Redirect, go.StatusCode);
        Assert.DoesNotContain(host, go.Headers.Location!.ToString());

        var blocked = await Json(await admin.PostAsJsonAsync("/api/v1/admin/blocked-domains", new { domain = $"https://{host}/", reason = "lừa đảo" }));
        Assert.Equal(1, blocked.GetProperty("disabledLinks").GetInt32()); // the www. link; the first one was already off
        var again = await owner.PostAsJsonAsync("/api/v1/links", new { url = $"https://shop.{host}/" });
        Assert.Equal((HttpStatusCode)422, again.StatusCode);

        var list = await Json(await admin.GetAsync($"/api/v1/admin/links?q={host}&filter=disabled"));
        Assert.Equal(2, list.GetProperty("total").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/v1/admin/links/{other.GetProperty("id")}/enable", null)).StatusCode);
    }

    [Fact]
    public async Task Banned_user_cannot_sign_in()
    {
        var client = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var email = $"u{Guid.NewGuid():N}@test.vn";
        var reg = await Json(await client.PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "B" }));
        var id = reg.GetProperty("user").GetProperty("id").GetString();

        var admin = fx.Auth.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ServicesFixture.Token(Guid.NewGuid(), Plans.Free, admin: true));
        var users = await Json(await admin.GetAsync($"/api/v1/auth/admin/users?q={email}"));
        Assert.Equal(1, users.GetProperty("total").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync($"/api/v1/auth/admin/users/{id}/ban", new { reason = "spam" })).StatusCode);

        // Banning revokes every session, so the old refresh token no longer works.
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/v1/auth/refresh", null)).StatusCode);
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123" });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        Assert.Equal("account_banned", (await Json(login)).GetProperty("code").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/v1/auth/admin/users/{id}/unban", null)).StatusCode);

        // Granting Pro for a demo, then taking it back.
        var pro = await Json(await admin.PostAsJsonAsync($"/api/v1/auth/admin/users/{id}/plan", new { months = 1 }));
        Assert.Equal("pro", pro.GetProperty("plan").GetString());
        Assert.Equal("pro", (await Json(await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123" }))).GetProperty("user").GetProperty("plan").GetString());
        Assert.Equal("free", (await Json(await admin.PostAsJsonAsync($"/api/v1/auth/admin/users/{id}/plan", new { months = 0 }))).GetProperty("plan").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/v1/auth/admin/users/{id}/plan", new { months = 99 })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123" })).StatusCode);
    }
}

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class AuthApiTests(ServicesFixture fx)
{
    private HttpClient Client(bool mobile = false)
    {
        var c = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        if (mobile)
        {
            c.DefaultRequestHeaders.Add("X-Client", "mobile");
        }
        return c;
    }

    private static string NewEmail() => $"u{Guid.NewGuid():N}@test.vn";

    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    [Fact]
    public async Task Register_sets_httponly_refresh_cookie_and_returns_access_token()
    {
        var client = Client();
        var res = await client.PostAsJsonAsync("/api/v1/auth/register", new { email = NewEmail(), password = "matkhau123", displayName = "Thuỷ" });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        var body = await Json(res);
        Assert.False(string.IsNullOrEmpty(body.GetProperty("accessToken").GetString()));
        Assert.False(body.TryGetProperty("refreshToken", out var rt) && rt.ValueKind == JsonValueKind.String);
        Assert.Equal("free", body.GetProperty("user").GetProperty("plan").GetString());

        var cookie = res.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith("gon_rt="));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api/v1/auth", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Rejects_weak_password_and_duplicate_email()
    {
        var client = Client();
        var email = NewEmail();
        var weak = await client.PostAsJsonAsync("/api/v1/auth/register", new { email, password = "123", displayName = "A" });
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "A" })).StatusCode);
        var dup = await Client().PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "B" });
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);
    }

    [Fact]
    public async Task Login_with_wrong_password_fails_and_locks_out_after_five_attempts()
    {
        var email = NewEmail();
        await Client().PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "A" });

        for (var i = 0; i < 4; i++)
        {
            var wrong = await Client().PostAsJsonAsync("/api/v1/auth/login", new { email, password = "sai-mat-khau1" });
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }
        var locked = await Client().PostAsJsonAsync("/api/v1/auth/login", new { email, password = "sai-mat-khau1" });
        Assert.Equal(HttpStatusCode.TooManyRequests, locked.StatusCode);
        var evenRight = await Client().PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123" });
        Assert.Equal(HttpStatusCode.TooManyRequests, evenRight.StatusCode);
    }

    [Fact]
    public async Task Refresh_rotates_token_and_detects_reuse()
    {
        var client = Client(mobile: true);
        var reg = await Json(await client.PostAsJsonAsync("/api/v1/auth/register", new { email = NewEmail(), password = "matkhau123", displayName = "M" }));
        var first = reg.GetProperty("refreshToken").GetString();

        var r1 = await client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = first });
        Assert.Equal(HttpStatusCode.OK, r1.StatusCode);
        var second = (await Json(r1)).GetProperty("refreshToken").GetString();
        Assert.NotEqual(first, second);

        // Re-using the rotated token is treated as theft: it fails and kills the whole session family.
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = first })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = second })).StatusCode);
    }

    [Fact]
    public async Task Logout_revokes_the_cookie_session()
    {
        var client = Client();
        await client.PostAsJsonAsync("/api/v1/auth/register", new { email = NewEmail(), password = "matkhau123", displayName = "W" });

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/v1/auth/refresh", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/v1/auth/logout", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/v1/auth/refresh", new { })).StatusCode);
    }

    [Fact]
    public async Task Me_requires_a_valid_token_and_can_be_updated()
    {
        var client = Client();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/auth/me")).StatusCode);

        var reg = await Json(await client.PostAsJsonAsync("/api/v1/auth/register", new { email = NewEmail(), password = "matkhau123", displayName = "Old" }));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());

        var patched = await client.PatchAsJsonAsync("/api/v1/auth/me", new { displayName = "Nguyễn Thuỷ", locale = "en" });
        Assert.Equal(HttpStatusCode.OK, patched.StatusCode);
        var me = await Json(await client.GetAsync("/api/v1/auth/me"));
        Assert.Equal("Nguyễn Thuỷ", me.GetProperty("displayName").GetString());
        Assert.Equal("en", me.GetProperty("locale").GetString());
    }

    [Fact]
    public async Task Forgot_password_does_not_reveal_whether_an_account_exists()
    {
        var res = await Client().PostAsJsonAsync("/api/v1/auth/forgot-password", new { email = NewEmail() });
        Assert.Equal(HttpStatusCode.Accepted, res.StatusCode);
    }
}

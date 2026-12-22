using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class SecurityApiTests(ServicesFixture fx)
{
    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    /// <summary>RFC 6238 TOTP (SHA-1, 6 digits, 30 s), as authenticator apps compute it.</summary>
    private static string Totp(string base32, DateTimeOffset at)
    {
        var clean = base32.Replace(" ", "").ToUpperInvariant();
        var bits = string.Concat(clean.Select(c => Convert.ToString("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(c), 2).PadLeft(5, '0')));
        var key = Enumerable.Range(0, bits.Length / 8).Select(i => Convert.ToByte(bits.Substring(i * 8, 8), 2)).ToArray();
        var counter = BitConverter.GetBytes(at.ToUnixTimeSeconds() / 30);
        if (BitConverter.IsLittleEndian) Array.Reverse(counter);
        var hash = HMACSHA1.HashData(key, counter);
        var o = hash[^1] & 0xf;
        var bin = ((hash[o] & 0x7f) << 24) | (hash[o + 1] << 16) | (hash[o + 2] << 8) | hash[o + 3];
        return (bin % 1_000_000).ToString("D6");
    }

    [Fact]
    public async Task Two_factor_sign_in_and_device_list()
    {
        var web = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var email = $"u{Guid.NewGuid():N}@test.vn";
        var reg = await Json(await web.PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "S" }));
        web.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());

        var setup = await Json(await web.PostAsync("/api/v1/auth/me/2fa/setup", null));
        var key = setup.GetProperty("sharedKey").GetString()!;
        Assert.StartsWith("otpauth://totp/", setup.GetProperty("otpauthUri").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await web.PostAsJsonAsync("/api/v1/auth/me/2fa/enable", new { code = "000000" })).StatusCode);
        var enabled = await Json(await web.PostAsJsonAsync("/api/v1/auth/me/2fa/enable", new { code = Totp(key, DateTimeOffset.UtcNow) }));
        var recovery = enabled.GetProperty("codes").EnumerateArray().Select(c => c.GetString()!).ToArray();
        Assert.Equal(10, recovery.Length);

        // Password alone is no longer enough.
        var phone = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var first = await Json(await phone.PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123", remember = true }));
        Assert.True(first.GetProperty("twoFactorRequired").GetBoolean());
        Assert.False(first.TryGetProperty("accessToken", out _));
        var challenge = first.GetProperty("challenge").GetString();
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.PostAsJsonAsync("/api/v1/auth/login/2fa", new { challenge, code = "123456" })).StatusCode);
        var done = await phone.PostAsJsonAsync("/api/v1/auth/login/2fa", new { challenge, recoveryCode = recovery[0] });
        Assert.Equal(HttpStatusCode.OK, done.StatusCode);
        // A recovery code works once.
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.PostAsJsonAsync("/api/v1/auth/login/2fa", new { challenge, recoveryCode = recovery[0] })).StatusCode);

        var sessions = await Json(await web.GetAsync("/api/v1/auth/me/sessions"));
        Assert.Equal(2, sessions.GetArrayLength());
        Assert.Single(sessions.EnumerateArray(), s => s.GetProperty("current").GetBoolean());
        var other = sessions.EnumerateArray().Single(s => !s.GetProperty("current").GetBoolean()).GetProperty("id").GetString();
        Assert.Equal(HttpStatusCode.NoContent, (await web.DeleteAsync($"/api/v1/auth/me/sessions/{other}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.PostAsync("/api/v1/auth/refresh", null)).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await web.PostAsJsonAsync("/api/v1/auth/me/2fa/disable", new { password = "matkhau123" })).StatusCode);
        Assert.True((await Json(await phone.PostAsJsonAsync("/api/v1/auth/login", new { email, password = "matkhau123" }))).TryGetProperty("accessToken", out _));
    }
}

extern alias UrlSvc;
using System.Security.Cryptography;
using System.Text;
using UrlSvc::Gon.UrlService.Services;

namespace Gon.Tests.Unit;

public class WebhookTests
{
    [Fact]
    public void Signature_is_hmac_of_timestamp_and_body()
    {
        var expected = Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes("whsec_x"), Encoding.UTF8.GetBytes("1700000000.{\"a\":1}")));
        Assert.Equal(expected, WebhookSender.Sign("whsec_x", 1700000000, "{\"a\":1}"));
    }

    [Theory]
    [InlineData("http://127.0.0.1:9/")]
    [InlineData("http://localhost:9/")]
    public async Task Refuses_to_connect_to_private_addresses(string url)
    {
        using var client = new HttpClient(WebhookSender.SafeHandler());
        var ex = await Assert.ThrowsAsync<HttpRequestException>(() => client.PostAsync(url, new StringContent("{}")));
        Assert.Contains("private address", ex.ToString());
    }
}

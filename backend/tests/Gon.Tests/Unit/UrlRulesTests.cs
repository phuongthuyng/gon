extern alias UrlSvc;
using UrlRules = UrlSvc::Gon.UrlService.Domain.UrlRules;

namespace Gon.Tests.Unit;

public class UrlRulesTests
{
    private static readonly string[] Own = ["gon.vn"];

    [Theory]
    [InlineData("https://vnexpress.net/abc", "https://vnexpress.net/abc")]
    [InlineData("shopee.vn/sale?x=1", "https://shopee.vn/sale?x=1")]
    [InlineData("  http://example.com  ", "http://example.com/")]
    [InlineData("https://tiki.vn/sản-phẩm", "https://tiki.vn/s%E1%BA%A3n-ph%E1%BA%A9m")]
    public void Normalises_valid_urls(string input, string expected)
    {
        var (url, error) = UrlRules.Normalize(input, Own);
        Assert.Null(error);
        Assert.Equal(expected, url);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not a url")]
    [InlineData("ftp://example.com/file")]
    [InlineData("javascript:alert(1)")]
    [InlineData("http://localhost:5000")]
    [InlineData("http://127.0.0.1/admin")]
    [InlineData("http://10.0.0.5")]
    [InlineData("http://192.168.1.1")]
    [InlineData("http://172.20.0.1")]
    [InlineData("http://169.254.169.254/latest/meta-data")]
    [InlineData("http://[::1]/")]
    [InlineData("https://user:pass@example.com")]
    [InlineData("https://gon.vn/abc")]
    [InlineData("http://intranet")]
    public void Rejects_invalid_or_unsafe_urls(string input)
    {
        var (url, error) = UrlRules.Normalize(input, Own);
        Assert.Null(url);
        Assert.NotNull(error);
    }

    [Fact]
    public void Rejects_overly_long_urls()
    {
        var (_, error) = UrlRules.Normalize("https://example.com/" + new string('a', UrlRules.MaxLength), Own);
        Assert.NotNull(error);
    }
}

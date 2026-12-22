extern alias UrlSvc;
using AppLinks = UrlSvc::Gon.UrlService.Domain.AppLinks;
using Interstitial = UrlSvc::Gon.UrlService.Services.Interstitial;
using PixelIds = UrlSvc::Gon.UrlService.Domain.PixelIds;
using Pixels = UrlSvc::Gon.UrlService.Domain.Pixels;

namespace Gon.Tests.Unit;

public class AppLinksTests
{
    private const string Android = "Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
    private const string Iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
    private const string Desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36";

    [Theory]
    [InlineData("https://shopee.vn/product/1/2", "Shopee")]
    [InlineData("https://vt.tiktok.com/ZS123/", "TikTok")]
    [InlineData("https://www.youtube.com/watch?v=abc", "YouTube")]
    [InlineData("https://m.facebook.com/page", "Facebook")]
    [InlineData("https://example.com/", null)]
    [InlineData("https://notshopee.vn/", null)]
    public void Recognises_supported_apps(string url, string? app) => Assert.Equal(app, AppLinks.AppName(url));

    [Fact]
    public void Android_gets_an_intent_with_web_fallback()
    {
        var target = AppLinks.Match("https://shopee.vn/sale?x=1", Android)!;
        var intent = AppLinks.AndroidIntent("https://shopee.vn/sale?x=1", target.AndroidPackage);
        Assert.StartsWith("intent://shopee.vn/sale?x=1#Intent;scheme=https;package=com.shopee.vn;", intent);
        Assert.Contains("S.browser_fallback_url=https%3A%2F%2Fshopee.vn%2Fsale%3Fx%3D1", intent);
    }

    [Fact]
    public void Iphone_only_for_apps_with_a_scheme_and_never_on_desktop()
    {
        Assert.Equal("youtube://www.youtube.com/watch?v=abc", AppLinks.Match("https://www.youtube.com/watch?v=abc", Iphone)!.IosUrl);
        Assert.Null(AppLinks.Match("https://shopee.vn/x", Iphone));
        Assert.Null(AppLinks.Match("https://shopee.vn/x", Desktop));
    }

    [Fact]
    public void Interstitial_escapes_the_destination_and_embeds_pixels()
    {
        var html = Interstitial.Render("https://example.com/?a=1&b=\"</script>", null, new PixelIds("123456789012345", "CABCDEFGHIJKLMNOP12"), "n0nce");
        Assert.Contains("fbq('init',\"123456789012345\")", html);
        Assert.Contains("ttq.load(\"CABCDEFGHIJKLMNOP12\")", html);
        Assert.Contains("<script nonce=\"n0nce\">", html);
        Assert.DoesNotContain("\"</script>", html.Replace("<script nonce=\"n0nce\">", ""));
        Assert.Contains("content=\"0;url=https://example.com/?a=1&amp;b=&quot;&lt;/script&gt;\"", html);
    }

    [Theory]
    [InlineData("123456789012345", null, true)]
    [InlineData("12ab", null, false)]
    [InlineData(null, "CABCDEFGHIJKLMNOP12", true)]
    [InlineData(null, "bad id!", false)]
    public void Validates_pixel_ids(string? fb, string? tt, bool ok) =>
        Assert.Equal(ok, Pixels.ValidateFacebook(fb) is null && Pixels.ValidateTikTok(tt) is null);
}

extern alias UrlSvc;
using TrafficSource = UrlSvc::Gon.UrlService.Domain.TrafficSource;

namespace Gon.Tests.Unit;

public class TrafficSourceTests
{
    [Theory]
    [InlineData("https://www.facebook.com/", null, "Facebook")]
    [InlineData("https://l.facebook.com/l.php?u=x", null, "Facebook")]
    [InlineData("https://t.co/abc", null, "X")]
    [InlineData("https://www.google.com.vn/", null, "Google")]
    [InlineData("https://www.youtube.com/watch?v=1", null, "YouTube")]
    [InlineData(null, null, "Direct")]
    [InlineData("", "Mozilla/5.0 (iPhone) Zalo iOS", "Zalo")]
    [InlineData(null, "Mozilla/5.0 [FBAN/FBIOS;FBAV/400.0]", "Facebook")]
    [InlineData(null, "Mozilla/5.0 musical_ly_2023", "TikTok")]
    [InlineData("https://blog.example.org/post", null, "blog.example.org")]
    public void Classifies_sources(string? referrer, string? ua, string expected) =>
        Assert.Equal(expected, TrafficSource.Classify(referrer, ua).Source);
}

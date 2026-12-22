extern alias UrlSvc;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ClickEvent = UrlSvc::Gon.UrlService.Data.ClickEvent;
using DataRetention = UrlSvc::Gon.UrlService.Services.DataRetention;
using UrlDbContext = UrlSvc::Gon.UrlService.Data.UrlDbContext;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class RetentionTests(ServicesFixture fx)
{
    [Fact]
    public async Task Old_clicks_and_unused_guest_links_are_removed()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var mine = JsonDocument.Parse(await (await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/kept" })).Content.ReadAsStringAsync()).RootElement;
        var guest = JsonDocument.Parse(await (await fx.UrlClient().PostAsJsonAsync("/api/v1/shorten", new { url = "https://example.com/guest" })).Content.ReadAsStringAsync()).RootElement;
        var mineId = mine.GetProperty("id").GetGuid();
        var guestCode = guest.GetProperty("code").GetString()!;
        var future = DateTimeOffset.UtcNow.AddMonths(13);

        await using (var scope = fx.Url.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            db.ClickEvents.Add(new ClickEvent { LinkId = mineId, OccurredAt = future.AddMonths(-25), VisitorHash = "old" });
            db.ClickEvents.Add(new ClickEvent { LinkId = mineId, OccurredAt = future.AddMonths(-1), VisitorHash = "new" });
            await db.SaveChangesAsync();
        }

        await fx.Url.Services.GetRequiredService<DataRetention>().RunOnceAsync(CancellationToken.None, future);

        await using (var scope = fx.Url.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            Assert.Equal(["new"], await db.ClickEvents.Where(c => c.LinkId == mineId).Select(c => c.VisitorHash).ToListAsync());
            Assert.True(await db.Links.AnyAsync(l => l.Id == mineId));
            Assert.False(await db.Links.AnyAsync(l => l.Code == guestCode));
        }
    }
}

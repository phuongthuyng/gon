extern alias UrlSvc;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using StackExchange.Redis;
using ClickQueue = UrlSvc::Gon.UrlService.Services.ClickQueue;
using ClickSignal = UrlSvc::Gon.UrlService.Services.ClickSignal;
using ClickStreamConsumer = UrlSvc::Gon.UrlService.Services.ClickStreamConsumer;
using ClickWriter = UrlSvc::Gon.UrlService.Services.ClickWriter;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class ClickStreamTests(ServicesFixture fx)
{
    private const string Chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

    [Fact]
    public async Task Clicks_left_unacknowledged_by_a_crashed_worker_are_counted_exactly_once()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var link = JsonDocument.Parse(await (await owner.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/crash" })).Content.ReadAsStringAsync()).RootElement;
        var linkId = link.GetProperty("id").GetGuid();

        var redis = fx.Url.Services.GetRequiredService<IConnectionMultiplexer>().GetDatabase();
        Assert.True(fx.Url.Services.GetRequiredService<ClickQueue>().Durable);

        // A worker named "dead" reads three clicks, stores them in Postgres, then crashes before acknowledging.
        var ids = new List<RedisValue>();
        for (var i = 0; i < 3; i++)
            ids.Add(await redis.StreamAddAsync(ClickQueue.Stream, ClickQueue.ToFields(new ClickSignal(linkId, DateTimeOffset.UtcNow, $"10.0.0.{i}", Chrome, null, "VN", null))));
        var read = await redis.StreamReadGroupAsync(ClickQueue.Stream, ClickStreamConsumer.Group, "dead", StreamPosition.NewMessages, 1000);
        var mine = read.Where(e => ids.Contains(e.Id)).ToArray();
        if (mine.Length > 0) // the live consumer may have taken some first; either way none may be lost or doubled
            Assert.True(await fx.Url.Services.GetRequiredService<ClickWriter>().FlushAsync(mine.Select(ClickQueue.FromEntry).OfType<ClickSignal>().ToList()));

        // After the claim timeout, the live consumer takes the entries over; the unique StreamId stops double counting.
        await Task.Delay(1200);
        var consumer = fx.Url.Services.GetServices<IHostedService>().OfType<ClickStreamConsumer>().Single();
        while (await consumer.DrainOnceAsync(redis, CancellationToken.None) > 0)
        {
        }

        var after = JsonDocument.Parse(await owner.GetStringAsync($"/api/v1/links/{linkId}")).RootElement;
        Assert.Equal(3, after.GetProperty("clicks").GetInt64());
        var pending = await redis.StreamPendingMessagesAsync(ClickQueue.Stream, ClickStreamConsumer.Group, 1000, RedisValue.Null);
        Assert.DoesNotContain(pending, p => ids.Contains(p.MessageId));
        Assert.Empty(await redis.StreamRangeAsync(ClickQueue.Stream, ids[0], ids[^1])); // processed entries (with IPs) are deleted
    }
}

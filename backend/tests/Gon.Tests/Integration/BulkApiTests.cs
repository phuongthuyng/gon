extern alias UrlSvc;
using System.Net;
using System.Net.Http.Json;
using BulkCreateResponse = UrlSvc::Gon.UrlService.Contracts.BulkCreateResponse;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class BulkApiTests(ServicesFixture fx)
{
    [Fact]
    public async Task Bulk_creates_good_rows_and_reports_bad_ones()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var alias = "bulk" + Guid.NewGuid().ToString("N")[..6];
        var res = await owner.PostAsJsonAsync("/api/v1/links/bulk", new
        {
            rows = new object[]
            {
                new { url = "https://example.com/a?utm_source=zalo", title = "A" },
                new { url = "not a url" },
                new { url = "example.org/b", alias },
                new { url = "https://example.net/c", alias }, // same alias again
            },
        });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var body = (await res.Content.ReadFromJsonAsync<BulkCreateResponse>())!;
        Assert.Equal(2, body.Created);
        Assert.Equal(2, body.Failed);
        Assert.Equal("A", body.Results[0].Link!.Title);
        Assert.Equal("invalid_url", body.Results[1].Code);
        Assert.Equal(alias, body.Results[2].Link!.Code);
        Assert.Equal("alias_unavailable", body.Results[3].Code);
        Assert.Equal([1, 2, 3, 4], body.Results.Select(r => r.Row));
    }

    [Fact]
    public async Task Bulk_rejects_more_rows_than_the_plan_allows()
    {
        var owner = fx.UrlClient(Guid.NewGuid());
        var rows = Enumerable.Range(0, 51).Select(i => new { url = $"https://example.com/{i}" }).ToArray();
        var res = await owner.PostAsJsonAsync("/api/v1/links/bulk", new { rows });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await fx.UrlClient().PostAsJsonAsync("/api/v1/links/bulk", new { rows })).StatusCode);
    }
}

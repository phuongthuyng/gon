extern alias UrlSvc;
extern alias AuthSvc;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using EmailJobs = UrlSvc::Gon.UrlService.Services.EmailJobs;
using UrlDbContext = UrlSvc::Gon.UrlService.Data.UrlDbContext;
using UserProfile = UrlSvc::Gon.UrlService.Data.UserProfile;
using ClickEvent = UrlSvc::Gon.UrlService.Data.ClickEvent;
using AuthDbContext = AuthSvc::Gon.AuthService.Data.AuthDbContext;
using RenewalReminders = AuthSvc::Gon.AuthService.Services.RenewalReminders;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class EmailJobTests(ServicesFixture fx)
{
    private static async Task<JsonElement> Json(HttpResponseMessage r) => JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;

    /// <summary>Test tokens carry no email claim, so the profile is filled in after the API calls (which sync it from the token).</summary>
    private async Task<string> SetProfile(Guid id, bool weekly = true)
    {
        var email = $"u{id:N}@test.vn";
        await using var scope = fx.Url.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
        var p = await db.UserProfiles.FindAsync(id);
        if (p is null) db.UserProfiles.Add(p = new UserProfile { UserId = id });
        p.Email = email;
        p.DisplayName = "Thuỳ";
        p.EmailVerified = true;
        p.WeeklyReport = weekly;
        p.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
        return email;
    }

    [Fact]
    public async Task Expiring_links_are_announced_once()
    {
        var uid = Guid.NewGuid();
        var client = fx.UrlClient(uid, Plans.Pro);
        await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/sale", title = "Sale Tết", expiresAt = DateTimeOffset.UtcNow.AddDays(2) });
        await client.PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/later", expiresAt = DateTimeOffset.UtcNow.AddDays(20) });
        var email = await SetProfile(uid, weekly: false);

        var jobs = fx.Url.Services.GetRequiredService<EmailJobs>();
        await jobs.RunOnceAsync(CancellationToken.None);
        await jobs.RunOnceAsync(CancellationToken.None);

        var mail = Assert.Single(fx.Emails.To(email));
        Assert.Equal("1 link của bạn sắp hết hạn", mail.Subject);
        Assert.Contains("Sale Tết", mail.Html);
    }

    [Fact]
    public async Task Weekly_report_counts_last_week_and_is_sent_once()
    {
        var uid = Guid.NewGuid();
        var link = await Json(await fx.UrlClient(uid).PostAsJsonAsync("/api/v1/links", new { url = "https://example.com/menu", title = "Menu quán" }));
        var email = await SetProfile(uid);
        var monday = new DateTimeOffset(2026, 12, 14, 9, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime(); // a Monday, 09:00 in Vietnam
        await using (var scope = fx.Url.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UrlDbContext>();
            var linkId = link.GetProperty("id").GetGuid();
            await db.Links.Where(l => l.Id == linkId).ExecuteUpdateAsync(s => s.SetProperty(l => l.CreatedAt, monday.AddDays(-10)));
            for (var i = 0; i < 5; i++) db.ClickEvents.Add(new ClickEvent { LinkId = linkId, OccurredAt = monday.AddDays(-2), VisitorHash = $"v{i}" });
            db.ClickEvents.Add(new ClickEvent { LinkId = linkId, OccurredAt = monday.AddDays(-9), VisitorHash = "old" });
            await db.SaveChangesAsync();
        }

        var jobs = fx.Url.Services.GetRequiredService<EmailJobs>();
        await jobs.RunOnceAsync(CancellationToken.None, monday.AddDays(-3)); // Friday: no report
        Assert.Empty(fx.Emails.To(email));
        await jobs.RunOnceAsync(CancellationToken.None, monday);
        await jobs.RunOnceAsync(CancellationToken.None, monday.AddHours(5));

        var mail = Assert.Single(fx.Emails.To(email));
        Assert.Equal("Gọn tuần này: 5 lượt nhấp", mail.Subject);
        Assert.Contains("+400% so với tuần trước", mail.Html);
        Assert.Contains(System.Net.WebUtility.HtmlEncode("Menu quán"), mail.Html);
    }

    [Fact]
    public void Week_starts_monday_8am_vietnam_time()
    {
        Assert.Equal(new DateTimeOffset(2026, 12, 14, 8, 0, 0, TimeSpan.FromHours(7)), EmailJobs.WeekStart(new DateTimeOffset(2026, 12, 18, 3, 0, 0, TimeSpan.Zero)));
        // Monday 07:00 in Vietnam still belongs to the previous week.
        Assert.Equal(new DateTimeOffset(2026, 12, 7, 8, 0, 0, TimeSpan.FromHours(7)), EmailJobs.WeekStart(new DateTimeOffset(2026, 12, 14, 0, 0, 0, TimeSpan.Zero)));
    }

    [Fact]
    public async Task Pro_users_get_one_renewal_reminder_per_period()
    {
        var client = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var email = $"u{Guid.NewGuid():N}@test.vn";
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/v1/auth/register", new { email, password = "matkhau123", displayName = "P" })).StatusCode);
        Assert.Contains(fx.Emails.To(email), m => m.Subject.StartsWith("Chào mừng"));

        await using (var scope = fx.Auth.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AuthDbContext>();
            await db.Users.Where(u => u.Email == email).ExecuteUpdateAsync(s => s
                .SetProperty(u => u.Plan, Plans.Pro).SetProperty(u => u.PlanExpiresAt, DateTimeOffset.UtcNow.AddDays(5)).SetProperty(u => u.EmailConfirmed, true));
        }
        var job = fx.Auth.Services.GetServices<IHostedService>().OfType<RenewalReminders>().Single();
        await job.RunOnceAsync(CancellationToken.None);
        await job.RunOnceAsync(CancellationToken.None);
        Assert.Single(fx.Emails.To(email), m => m.Subject == "Gói Pro của bạn sắp hết hạn");
    }
}

extern alias AuthSvc;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using AuthDbContext = AuthSvc::Gon.AuthService.Data.AuthDbContext;
using Payment = AuthSvc::Gon.AuthService.Data.Payment;
using PaymentStatus = AuthSvc::Gon.AuthService.Data.PaymentStatus;

namespace Gon.Tests.Integration;

[Collection(ServicesCollection.Name)]
public class ReceiptTests(ServicesFixture fx)
{
    [Fact]
    public async Task Owner_sees_receipt_for_paid_order_only()
    {
        var client = fx.Auth.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var reg = JsonDocument.Parse(await (await client.PostAsJsonAsync("/api/v1/auth/register",
            new { email = $"u{Guid.NewGuid():N}@test.vn", password = "matkhau123", displayName = "Thuỳ" })).Content.ReadAsStringAsync()).RootElement;
        var userId = reg.GetProperty("user").GetProperty("id").GetGuid();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());

        var paid = Random.Shared.NextInt64(1_000_000, 9_000_000);
        await using (var scope = fx.Auth.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AuthDbContext>();
            db.Payments.Add(new Payment { UserId = userId, OrderCode = paid, Amount = 49000, Months = 1, Status = PaymentStatus.Paid, PaidAt = DateTimeOffset.UtcNow });
            db.Payments.Add(new Payment { UserId = userId, OrderCode = paid + 1, Amount = 49000, Months = 1, Status = PaymentStatus.Pending });
            await db.SaveChangesAsync();
        }

        var receipt = JsonDocument.Parse(await client.GetStringAsync($"/api/v1/billing/payments/{paid}/receipt")).RootElement;
        Assert.Equal(49000, receipt.GetProperty("amount").GetInt32());
        Assert.Equal("Thuỳ", receipt.GetProperty("buyerName").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/v1/billing/payments/{paid + 1}/receipt")).StatusCode);

        var stranger = fx.Auth.CreateClient();
        stranger.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ServicesFixture.Token(Guid.NewGuid(), Plans.Free));
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/v1/billing/payments/{paid}/receipt")).StatusCode);
    }
}

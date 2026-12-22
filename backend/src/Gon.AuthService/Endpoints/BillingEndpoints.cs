using System.Security.Claims;
using System.Text.Json;
using Gon.AuthService.Contracts;
using Gon.AuthService.Data;
using Gon.AuthService.Services;
using Gon.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Gon.AuthService.Endpoints;

public static class BillingEndpoints
{
    /// <summary>Price for a number of months: 6 months saves ~10%, 12 months is two months free.</summary>
    public static int PriceFor(int months, int monthly) => months switch
    {
        12 => monthly * 10,
        6 => (int)Math.Round(monthly * 6 * 0.9 / 1000.0) * 1000,
        _ => monthly * months,
    };

    public static void MapBillingEndpoints(this IEndpointRouteBuilder app)
    {
        var billing = app.MapGroup("/api/v1/billing").WithTags("Billing");

        billing.MapGet("/plans", (IOptions<PayOsOptions> o) => Results.Ok(new[] { 1, 6, 12 }.Select(m => new
        {
            months = m,
            amount = PriceFor(m, o.Value.ProMonthlyPrice),
        })));

        billing.MapPost("/checkout", Checkout).RequireAuthorization().Validate<CheckoutRequest>();
        billing.MapGet("/payments", Payments).RequireAuthorization();
        billing.MapGet("/payments/{orderCode:long}/receipt", Receipt).RequireAuthorization();
        billing.MapPost("/payos-webhook", Webhook).DisableRateLimiting();
    }

    private static async Task<IResult> Checkout(CheckoutRequest req, ClaimsPrincipal principal, AuthDbContext db,
        PayOsClient payOs, IOptions<PayOsOptions> options, AppUrls urls, TimeProvider clock, CancellationToken ct)
    {
        if (!payOs.Enabled)
        {
            return Errors.Problem(StatusCodes.Status503ServiceUnavailable, "billing_disabled", "Thanh toán chưa được cấu hình.");
        }
        if (!Guid.TryParse(principal.FindFirstValue("sub"), out var userId))
        {
            return Results.Unauthorized();
        }

        var amount = PriceFor(req.Months, options.Value.ProMonthlyPrice);
        // PayOS needs a numeric order code that is unique per merchant; millisecond timestamp + 3 random digits.
        var orderCode = clock.GetUtcNow().ToUnixTimeMilliseconds() % 1_000_000_000_000 * 1000 + Random.Shared.Next(1000);
        var payment = new Payment { UserId = userId, OrderCode = orderCode, Amount = amount, Months = req.Months, Plan = Plans.Pro };

        var link = await payOs.CreatePaymentLinkAsync(orderCode, amount, $"GON PRO {req.Months}T", urls.BillingReturn, urls.BillingCancel, ct);
        payment.CheckoutUrl = link.CheckoutUrl;
        payment.PaymentLinkId = link.PaymentLinkId;
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);

        return Results.Ok(new CheckoutResponse(link.CheckoutUrl, orderCode, amount));
    }

    /// <summary>
    /// A payment receipt (biên nhận) for a paid order. Not a VAT e-invoice: issuing hoá đơn điện tử needs a registered
    /// business and an e-invoice provider; the seller details shown come from Billing:* settings.
    /// </summary>
    private static async Task<IResult> Receipt(long orderCode, ClaimsPrincipal principal, AuthDbContext db, IConfiguration config, CancellationToken ct)
    {
        if (!Guid.TryParse(principal.FindFirstValue("sub"), out var userId))
        {
            return Results.Unauthorized();
        }
        var row = await db.Payments.Where(p => p.OrderCode == orderCode && p.UserId == userId && p.Status == PaymentStatus.Paid)
            .Join(db.Users, p => p.UserId, u => u.Id, (p, u) => new { p, u.DisplayName, u.Email })
            .FirstOrDefaultAsync(ct);
        if (row is null)
        {
            return Errors.NotFound("not_found", "Không tìm thấy giao dịch.");
        }
        var seller = new SellerDto(config["Billing:SellerName"] ?? "Gọn", config["Billing:SellerAddress"], config["Billing:SellerTaxCode"],
            config["Billing:SellerEmail"] ?? config["Contact:Email"]);
        return Results.Ok(new ReceiptDto(row.p.OrderCode, row.p.Amount, row.p.Months, row.p.Plan, row.p.CreatedAt, row.p.PaidAt!.Value,
            row.DisplayName, row.Email!, seller));
    }

    private static async Task<IResult> Payments(ClaimsPrincipal principal, AuthDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(principal.FindFirstValue("sub"), out var userId))
        {
            return Results.Unauthorized();
        }
        var list = await db.Payments.Where(p => p.UserId == userId && p.Status == PaymentStatus.Paid)
            .OrderByDescending(p => p.CreatedAt).Take(50)
            .Select(p => new PaymentDto(p.OrderCode, p.Amount, p.Months, p.Plan, p.Status.ToString().ToLowerInvariant(), p.CreatedAt, p.PaidAt))
            .ToListAsync(ct);
        return Results.Ok(list);
    }

    private static async Task<IResult> Webhook(JsonElement body, PayOsClient payOs, AuthDbContext db, IEmailSender email,
        AppUrls urls, TimeProvider clock, ILoggerFactory lf, CancellationToken ct)
    {
        var log = lf.CreateLogger("Billing");
        if (!body.TryGetProperty("data", out var data) || !payOs.VerifyWebhook(data, body.TryGetProperty("signature", out var s) ? s.GetString() : null))
        {
            log.LogWarning("Rejected PayOS webhook with invalid signature");
            return Results.BadRequest();
        }

        var success = body.TryGetProperty("code", out var code) && code.GetString() == "00";
        var orderCode = data.TryGetProperty("orderCode", out var oc) ? oc.GetInt64() : 0;
        var amount = data.TryGetProperty("amount", out var am) ? am.GetInt32() : 0;

        var payment = await db.Payments.SingleOrDefaultAsync(p => p.OrderCode == orderCode, ct);
        if (payment is null)
        {
            // PayOS sends a test webhook with a dummy order when the URL is registered; acknowledge it.
            log.LogInformation("PayOS webhook for unknown order {OrderCode}", orderCode);
            return Results.Ok(new { success = true });
        }
        if (payment.Status == PaymentStatus.Paid)
        {
            return Results.Ok(new { success = true });
        }
        if (!success || amount < payment.Amount)
        {
            payment.Status = PaymentStatus.Cancelled;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { success = true });
        }

        var now = clock.GetUtcNow();
        var user = await db.Users.SingleAsync(u => u.Id == payment.UserId, ct);
        var start = user.EffectivePlan(now) == Plans.Pro && user.PlanExpiresAt > now ? user.PlanExpiresAt.Value : now;
        user.Plan = Plans.Pro;
        user.PlanExpiresAt = start.AddMonths(payment.Months);
        payment.Status = PaymentStatus.Paid;
        payment.PaidAt = now;
        await db.SaveChangesAsync(ct);
        log.LogInformation("User {UserId} upgraded to Pro until {Until}", user.Id, user.PlanExpiresAt);

        try
        {
            var (subject, html) = EmailTemplates.ProActivated(user.DisplayName, user.PlanExpiresAt.Value, urls.Dashboard);
            await email.SendAsync(user.Email!, subject, html, ct);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Could not send Pro activation email");
        }

        return Results.Ok(new { success = true });
    }
}

public sealed record SellerDto(string Name, string? Address, string? TaxCode, string? Email);
public sealed record ReceiptDto(long OrderCode, int Amount, int Months, string Plan, DateTimeOffset CreatedAt, DateTimeOffset PaidAt,
    string BuyerName, string BuyerEmail, SellerDto Seller);

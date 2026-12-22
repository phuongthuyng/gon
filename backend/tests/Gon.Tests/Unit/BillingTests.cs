extern alias AuthSvc;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using BillingEndpoints = AuthSvc::Gon.AuthService.Endpoints.BillingEndpoints;
using PayOsClient = AuthSvc::Gon.AuthService.Services.PayOsClient;
using PayOsOptions = AuthSvc::Gon.AuthService.Services.PayOsOptions;

namespace Gon.Tests.Unit;

public class BillingTests
{
    [Theory]
    [InlineData(1, 49_000)]
    [InlineData(6, 265_000)]
    [InlineData(12, 490_000)]
    public void Prices_are_discounted_for_longer_plans(int months, int expected) =>
        Assert.Equal(expected, BillingEndpoints.PriceFor(months, 49_000));

    [Fact]
    public void Verifies_payos_webhook_signature()
    {
        const string key = "checksum-key";
        var client = new PayOsClient(new HttpClient(), Options.Create(new PayOsOptions { ChecksumKey = key }));
        var data = JsonDocument.Parse("""{"orderCode":123,"amount":49000,"description":"GON PRO 1T","accountNumber":"12345","reference":"TF1","transactionDateTime":"2026-12-10 10:00:00","currency":"VND","paymentLinkId":"abc","code":"00","desc":"success","counterAccountBankId":"","counterAccountBankName":"","counterAccountName":null,"counterAccountNumber":null,"virtualAccountName":null,"virtualAccountNumber":""}""").RootElement;

        var canonical = string.Join('&', data.EnumerateObject().OrderBy(p => p.Name, StringComparer.Ordinal)
            .Select(p => $"{p.Name}={(p.Value.ValueKind == JsonValueKind.Null ? "" : p.Value.ValueKind == JsonValueKind.String ? p.Value.GetString() : p.Value.GetRawText())}"));
        var signature = Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(key), Encoding.UTF8.GetBytes(canonical)));

        Assert.True(client.VerifyWebhook(data, signature));
        Assert.False(client.VerifyWebhook(data, signature.Replace(signature[0], signature[0] == 'a' ? 'b' : 'a')));
        Assert.False(client.VerifyWebhook(data, null));
    }
}

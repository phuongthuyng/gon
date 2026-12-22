using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gon.AuthService.Services;

public sealed class PayOsOptions
{
    public const string Section = "PayOS";
    public string? ClientId { get; set; }
    public string? ApiKey { get; set; }
    public string? ChecksumKey { get; set; }
    public string BaseUrl { get; set; } = "https://api-merchant.payos.vn";
    public int ProMonthlyPrice { get; set; } = 49_000;

    public bool Enabled => !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(ChecksumKey);
}

public sealed record PayOsPaymentLink(string CheckoutUrl, string PaymentLinkId);

/// <summary>Minimal client for PayOS (VietQR bank transfer) payment links and webhook signature checks.</summary>
public sealed class PayOsClient(HttpClient http, Microsoft.Extensions.Options.IOptions<PayOsOptions> options)
{
    private readonly PayOsOptions _o = options.Value;

    public bool Enabled => _o.Enabled;

    public async Task<PayOsPaymentLink> CreatePaymentLinkAsync(long orderCode, int amount, string description,
        string returnUrl, string cancelUrl, CancellationToken ct = default)
    {
        var data = $"amount={amount}&cancelUrl={cancelUrl}&description={description}&orderCode={orderCode}&returnUrl={returnUrl}";
        var body = new
        {
            orderCode,
            amount,
            description,
            returnUrl,
            cancelUrl,
            expiredAt = DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds(),
            signature = Sign(data),
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{_o.BaseUrl}/v2/payment-requests") { Content = JsonContent.Create(body) };
        request.Headers.Add("x-client-id", _o.ClientId);
        request.Headers.Add("x-api-key", _o.ApiKey);
        using var response = await http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        var result = await response.Content.ReadFromJsonAsync<PayOsResponse<PayOsCreateData>>(ct);
        if (result is null || result.Code != "00" || result.Data is null)
        {
            throw new InvalidOperationException($"PayOS error {result?.Code}: {result?.Desc}");
        }
        return new PayOsPaymentLink(result.Data.CheckoutUrl, result.Data.PaymentLinkId);
    }

    /// <summary>PayOS signs webhook data by sorting keys alphabetically and joining key=value with &amp;.</summary>
    public bool VerifyWebhook(JsonElement data, string? signature)
    {
        if (string.IsNullOrEmpty(signature) || data.ValueKind != JsonValueKind.Object)
        {
            return false;
        }

        var parts = data.EnumerateObject()
            .OrderBy(p => p.Name, StringComparer.Ordinal)
            .Select(p => $"{p.Name}={ValueOf(p.Value)}");
        var expected = Sign(string.Join('&', parts));
        return CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(expected), Encoding.ASCII.GetBytes(signature.ToLowerInvariant()));
    }

    private static string ValueOf(JsonElement v) => v.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => string.Empty,
        JsonValueKind.String => v.GetString() is "null" or "undefined" ? string.Empty : v.GetString()!,
        _ => v.GetRawText(),
    };

    private string Sign(string data) =>
        Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(_o.ChecksumKey ?? string.Empty), Encoding.UTF8.GetBytes(data)));

    private sealed record PayOsResponse<T>(string Code, string Desc, T? Data);

    private sealed record PayOsCreateData(
        [property: JsonPropertyName("checkoutUrl")] string CheckoutUrl,
        [property: JsonPropertyName("paymentLinkId")] string PaymentLinkId);
}

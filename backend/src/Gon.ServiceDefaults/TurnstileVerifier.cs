using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Gon.ServiceDefaults;

/// <summary>Verifies Cloudflare Turnstile tokens. When no secret is configured (local development) every token passes.</summary>
public sealed class TurnstileVerifier(HttpClient http, IConfiguration config, ILogger<TurnstileVerifier> logger)
{
    private readonly string? _secret = config["Turnstile:SecretKey"];

    public bool Enabled => !string.IsNullOrWhiteSpace(_secret);

    public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default)
    {
        if (!Enabled)
        {
            return true;
        }

        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        try
        {
            var form = new Dictionary<string, string> { ["secret"] = _secret!, ["response"] = token };
            if (!string.IsNullOrEmpty(remoteIp))
            {
                form["remoteip"] = remoteIp;
            }

            using var response = await http.PostAsync(
                "https://challenges.cloudflare.com/turnstile/v0/siteverify", new FormUrlEncodedContent(form), ct);
            var body = await response.Content.ReadFromJsonAsync<TurnstileResponse>(ct);
            return body?.Success == true;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Turnstile verification failed");
            return false;
        }
    }

    private sealed record TurnstileResponse([property: JsonPropertyName("success")] bool Success);
}

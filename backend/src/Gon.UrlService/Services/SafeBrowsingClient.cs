using System.Net.Http.Json;

namespace Gon.UrlService.Services;

/// <summary>Google Safe Browsing v4 lookup. Disabled (always "safe") when no API key is configured.</summary>
public sealed class SafeBrowsingClient(HttpClient http, IConfiguration config, ILogger<SafeBrowsingClient> logger)
{
    private readonly string? _key = config["SafeBrowsing:ApiKey"];

    public bool Enabled => !string.IsNullOrWhiteSpace(_key);

    public async Task<bool> IsUnsafeAsync(string url, CancellationToken ct = default)
    {
        if (!Enabled)
        {
            return false;
        }

        var body = new
        {
            client = new { clientId = "gon", clientVersion = "1.0" },
            threatInfo = new
            {
                threatTypes = new[] { "MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION" },
                platformTypes = new[] { "ANY_PLATFORM" },
                threatEntryTypes = new[] { "URL" },
                threatEntries = new[] { new { url } },
            },
        };

        try
        {
            using var response = await http.PostAsJsonAsync($"https://safebrowsing.googleapis.com/v4/threatMatches:find?key={_key}", body, ct);
            response.EnsureSuccessStatusCode();
            var result = await response.Content.ReadFromJsonAsync<Result>(ct);
            return result?.Matches is { Length: > 0 };
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Fail open: an outage at Google must not stop people from creating links.
            logger.LogWarning(ex, "Safe Browsing lookup failed");
            return false;
        }
    }

    private sealed record Result(object[]? Matches);
}

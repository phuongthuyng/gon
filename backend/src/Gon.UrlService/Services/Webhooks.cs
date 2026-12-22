using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Gon.UrlService.Domain;

namespace Gon.UrlService.Services;

public sealed record WebhookDelivery(string Url, string Secret, object Payload);

/// <summary>Click webhooks waiting to be sent. Bounded: when a receiver is slow we drop rather than build up memory.</summary>
public sealed class WebhookQueue
{
    private readonly Channel<WebhookDelivery> _channel = Channel.CreateBounded<WebhookDelivery>(new BoundedChannelOptions(10_000)
    {
        FullMode = BoundedChannelFullMode.DropWrite,
        SingleReader = false,
    });

    public bool TryEnqueue(WebhookDelivery d) => _channel.Writer.TryWrite(d);
    public ChannelReader<WebhookDelivery> Reader => _channel.Reader;
}

/// <summary>
/// Posts click events to users' webhook URLs, signed like Stripe: header <c>Gon-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</c>
/// where v1 = HMAC-SHA256(secret, "{t}.{body}"). One attempt plus one retry; no redirects; private addresses refused
/// at connect time (so DNS tricks cannot reach internal services).
/// </summary>
public sealed class WebhookSender(WebhookQueue queue, IHttpClientFactory http, TimeProvider clock, ILogger<WebhookSender> logger) : BackgroundService
{
    public const string ClientName = "webhooks";
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string Sign(string secret, long timestamp, string body) =>
        Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{timestamp}.{body}")));

    /// <summary>The handler used for webhook requests: refuses to connect to private or loopback addresses.</summary>
    public static SocketsHttpHandler SafeHandler() => new()
    {
        AllowAutoRedirect = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
        ConnectCallback = async (ctx, ct) =>
        {
            var addresses = await Dns.GetHostAddressesAsync(ctx.DnsEndPoint.Host, ct);
            var target = addresses.FirstOrDefault(a => !UrlRules.IsPrivateAddress(a))
                ?? throw new HttpRequestException($"Webhook host {ctx.DnsEndPoint.Host} resolves to a private address.");
            if (addresses.Any(UrlRules.IsPrivateAddress))
                throw new HttpRequestException($"Webhook host {ctx.DnsEndPoint.Host} resolves to a private address.");
            var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
            try
            {
                await socket.ConnectAsync(new IPEndPoint(target, ctx.DnsEndPoint.Port), ct);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        },
    };

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // A few deliveries in parallel so one slow receiver does not hold up everyone else.
        await Parallel.ForEachAsync(queue.Reader.ReadAllAsync(stoppingToken), new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = stoppingToken },
            async (d, ct) => await SendAsync(d, ct));
    }

    public async Task<bool> SendAsync(WebhookDelivery d, CancellationToken ct)
    {
        var body = JsonSerializer.Serialize(d.Payload, Json);
        for (var attempt = 1; attempt <= 2; attempt++)
        {
            try
            {
                var t = clock.GetUtcNow().ToUnixTimeSeconds();
                using var req = new HttpRequestMessage(HttpMethod.Post, d.Url) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
                req.Headers.Add("Gon-Signature", $"t={t},v1={Sign(d.Secret, t, body)}");
                req.Headers.UserAgent.ParseAdd("Gon-Webhooks/1.0");
                using var res = await http.CreateClient(ClientName).SendAsync(req, ct);
                if (res.IsSuccessStatusCode) return true;
                logger.LogInformation("Webhook {Host} answered {Status}", req.RequestUri!.Host, (int)res.StatusCode);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            {
                logger.LogInformation("Webhook delivery failed: {Message}", ex.Message);
            }
            if (attempt == 1) await Task.Delay(TimeSpan.FromSeconds(2), ct);
        }
        return false;
    }
}

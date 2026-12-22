using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Gon.ServiceDefaults;

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string html, CancellationToken ct = default);
}

/// <summary>
/// Picks the email provider from configuration, first match wins:
///   Resend:ApiKey  → Resend HTTP API (needs your own verified domain)
///   Brevo:ApiKey   → Brevo HTTP API (a single verified sender address is enough, e.g. a Gmail address)
///   Smtp:Host      → any SMTP server, e.g. Gmail with an App Password (port 587 must be reachable)
///   none           → emails are only written to the log (local development)
/// </summary>
public static class EmailProviders
{
    public static string? Active(IConfiguration config) =>
        !string.IsNullOrWhiteSpace(config["Resend:ApiKey"]) ? "resend"
        : !string.IsNullOrWhiteSpace(config["Brevo:ApiKey"]) ? "brevo"
        : !string.IsNullOrWhiteSpace(config["Smtp:Host"]) ? "smtp"
        : null;

    public static bool Enabled(IConfiguration config) => Active(config) is not null;

    /// <summary>"Gọn &lt;you@gmail.com&gt;" from Email:From, falling back to the SMTP user name.</summary>
    public static MailboxAddress Sender(IConfiguration config)
    {
        var from = config["Email:From"];
        if (!string.IsNullOrWhiteSpace(from) && MailboxAddress.TryParse(from, out var parsed))
        {
            if (string.IsNullOrWhiteSpace(parsed.Name))
            {
                parsed.Name = "Gọn";
            }
            return parsed;
        }
        var user = config["Smtp:Username"];
        if (!string.IsNullOrWhiteSpace(user))
        {
            return new MailboxAddress("Gọn", user);
        }
        throw new InvalidOperationException("Set Email__From (e.g. \"Gọn <you@gmail.com>\") to send email.");
    }

    public static IServiceCollection AddGonEmail(this IServiceCollection services)
    {
        services.AddHttpClient<ResendEmailSender>();
        services.AddHttpClient<BrevoEmailSender>();
        services.AddSingleton<SmtpEmailSender>();
        services.AddTransient<IEmailSender>(sp => Active(sp.GetRequiredService<IConfiguration>()) switch
        {
            "brevo" => sp.GetRequiredService<BrevoEmailSender>(),
            "smtp" => sp.GetRequiredService<SmtpEmailSender>(),
            _ => sp.GetRequiredService<ResendEmailSender>(), // also logs the email when nothing is configured
        });
        return services;
    }

    internal static InvalidOperationException SendFailed() => new("Không gửi được email. Vui lòng thử lại sau.");
}

/// <summary>Sends transactional email through the Resend HTTP API. Without any provider configured, emails are written
/// to the log so that local development still works end to end.</summary>
public sealed class ResendEmailSender(HttpClient http, IConfiguration config, ILogger<ResendEmailSender> logger) : IEmailSender
{
    private readonly string? _apiKey = config["Resend:ApiKey"];
    private readonly string _from = config["Resend:From"] ?? config["Email:From"] ?? "Gọn <no-reply@gon.vn>";

    public async Task SendAsync(string to, string subject, string html, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
        {
            logger.LogWarning("No email provider configured; email to {To} not sent. Subject: {Subject}\n{Html}", to, subject, html);
            return;
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails")
        {
            Content = JsonContent.Create(new { from = _from, to = new[] { to }, subject, html }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            logger.LogError("Resend returned {Status}: {Body}", (int)response.StatusCode, body);
            throw EmailProviders.SendFailed();
        }
    }
}

/// <summary>Brevo transactional email API. Works without owning a domain: verify one sender address (e.g. Gmail) in Brevo.</summary>
public sealed class BrevoEmailSender(HttpClient http, IConfiguration config, ILogger<BrevoEmailSender> logger) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string html, CancellationToken ct = default)
    {
        var sender = EmailProviders.Sender(config);
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email")
        {
            Content = JsonContent.Create(new
            {
                sender = new { name = sender.Name, email = sender.Address },
                to = new[] { new { email = to } },
                subject,
                htmlContent = html,
            }),
        };
        request.Headers.Add("api-key", config["Brevo:ApiKey"]);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            logger.LogError("Brevo returned {Status}: {Body}", (int)response.StatusCode, body);
            throw EmailProviders.SendFailed();
        }
    }
}

/// <summary>Plain SMTP (e.g. Gmail: smtp.gmail.com, port 587, your address + a Google App Password).</summary>
public sealed class SmtpEmailSender(IConfiguration config, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string html, CancellationToken ct = default)
    {
        var message = new MimeMessage();
        message.From.Add(EmailProviders.Sender(config));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = subject;
        message.Body = new BodyBuilder { HtmlBody = html }.ToMessageBody();

        var port = config.GetValue("Smtp:Port", 587);
        using var client = new SmtpClient { Timeout = 15_000 };
        try
        {
            await client.ConnectAsync(config["Smtp:Host"]!, port,
                port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls, ct);
            if (config["Smtp:Username"] is { Length: > 0 } user)
            {
                await client.AuthenticateAsync(user, config["Smtp:Password"] ?? string.Empty, ct);
            }
            await client.SendAsync(message, ct);
            await client.DisconnectAsync(true, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "SMTP send via {Host}:{Port} failed", config["Smtp:Host"], port);
            throw EmailProviders.SendFailed();
        }
    }
}

public sealed record ReportLink(string ShortUrl, string? Title, long Clicks);
public sealed record ExpiringLink(string ShortUrl, string? Title, DateTimeOffset ExpiresAt);

public static class EmailTemplates
{
    private static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);
    private static readonly TimeZoneInfo Vn = TimeZoneInfo.CreateCustomTimeZone("ICT", TimeSpan.FromHours(7), "ICT", "ICT");
    private static string VnDate(DateTimeOffset d) => TimeZoneInfo.ConvertTime(d, Vn).ToString("HH:mm dd/MM/yyyy");

    /// <summary>The shared email frame. <paramref name="body"/> is HTML: callers encode user text with E().</summary>
    public static string Layout(string title, string body, string buttonText, string url, string? footer = null) => $$"""
        <!doctype html>
        <html lang="vi"><body style="margin:0;background:#f6f6fa;font-family:'Be Vietnam Pro',Arial,sans-serif;color:#0d0d1a">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
            <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e1e1ea">
              <tr><td style="font-size:24px;font-weight:800;color:#6a55ff;padding-bottom:24px">gọn</td></tr>
              <tr><td style="font-size:20px;font-weight:700;padding-bottom:12px">{{E(title)}}</td></tr>
              <tr><td style="font-size:15px;line-height:24px;color:#55556a;padding-bottom:24px">{{body}}</td></tr>
              <tr><td><a href="{{E(url)}}" style="display:inline-block;background:#6a55ff;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:12px">{{E(buttonText)}}</a></td></tr>
              <tr><td style="font-size:12px;line-height:18px;color:#9d9db0;padding-top:24px">Nếu nút không hoạt động, hãy mở liên kết sau:<br><span style="word-break:break-all">{{E(url)}}</span></td></tr>
            </table>
            <p style="font-size:12px;color:#9d9db0;max-width:520px">{{footer ?? "Bạn nhận được email này vì có người dùng địa chỉ của bạn trên Gọn. Nếu không phải bạn, hãy bỏ qua email."}}</p>
          </td></tr></table>
        </body></html>
        """;

    private const string Tips = """
        <ul style="padding-left:18px;margin:12px 0 0">
          <li>Rút gọn link và tạo mã QR chỉ trong vài giây</li>
          <li>Xem khách đến từ Facebook, Zalo hay TikTok</li>
          <li>Tạo trang Link in bio gom mọi link của bạn</li>
        </ul>
        """;

    public static (string Subject, string Html) VerifyEmail(string name, string url) => (
        "Chào mừng bạn đến với Gọn! Xác nhận email của bạn",
        Layout("Chào " + name + "!", "Cảm ơn bạn đã đăng ký Gọn. Bấm nút bên dưới để xác nhận địa chỉ email (liên kết có hiệu lực trong 24 giờ). Sau đó bạn có thể:" + Tips, "Xác nhận email", url));

    public static (string Subject, string Html) Welcome(string name, string url) => (
        "Chào mừng bạn đến với Gọn!",
        Layout("Chào " + name + "!", "Tài khoản Gọn của bạn đã sẵn sàng. Bạn có thể:" + Tips, "Tạo link đầu tiên", url));

    public static (string Subject, string Html) ResetPassword(string name, string url) => (
        "Đặt lại mật khẩu Gọn",
        Layout("Đặt lại mật khẩu", "Chào " + E(name) + ", chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Liên kết có hiệu lực trong 1 giờ.", "Đặt mật khẩu mới", url));

    public static (string Subject, string Html) ProActivated(string name, DateTimeOffset until, string url) => (
        "Gói Pro của bạn đã được kích hoạt",
        Layout("Chào mừng đến với Gọn Pro!", "Cảm ơn " + E(name) + ". Gói Pro có hiệu lực đến ngày " + until.ToString("dd/MM/yyyy") + ".", "Mở bảng điều khiển", url));

    public static (string Subject, string Html) ProRenewal(string name, DateTimeOffset until, string url) => (
        "Gói Pro của bạn sắp hết hạn",
        Layout("Gói Pro hết hạn ngày " + until.ToString("dd/MM/yyyy"),
            "Chào " + E(name) + ", gói Pro của bạn sẽ hết hạn lúc " + VnDate(until) + ". Gọn không tự trừ tiền: nếu muốn tiếp tục, hãy gia hạn trước ngày này. " +
            "Khi hết hạn, link của bạn vẫn hoạt động nhưng hạn dùng, mật khẩu link và thống kê dài hạn sẽ tạm khoá.", "Gia hạn Pro", url));

    public static (string Subject, string Html) LinksExpiring(string name, IReadOnlyList<ExpiringLink> links, string url, string settingsUrl)
    {
        var rows = string.Concat(links.Take(10).Select(l =>
            $"<li><a href=\"{E(l.ShortUrl)}\" style=\"color:#6a55ff\">{E(l.ShortUrl.Replace("https://", ""))}</a>{(l.Title is null ? "" : " – " + E(l.Title))}<br><span style=\"font-size:13px\">hết hạn {VnDate(l.ExpiresAt)}</span></li>"));
        var more = links.Count > 10 ? $"<p>… và {links.Count - 10} link khác.</p>" : "";
        return (links.Count == 1 ? "1 link của bạn sắp hết hạn" : $"{links.Count} link của bạn sắp hết hạn",
            Layout("Link sắp hết hạn", $"Chào {E(name)}, các link sau sẽ ngừng hoạt động trong 3 ngày tới. Nếu vẫn cần, hãy gia hạn trong trang quản lý link.<ul style=\"padding-left:18px\">{rows}</ul>{more}",
                "Quản lý link", url));
    }

    public static (string Subject, string Html) WeeklyReport(string name, long clicks, long previous, int newLinks, IReadOnlyList<ReportLink> top, string url, string settingsUrl)
    {
        var change = previous == 0 ? (clicks > 0 ? "tuần trước chưa có lượt nhấp" : "")
            : $"{(clicks >= previous ? "+" : "")}{Math.Round((clicks - previous) * 100.0 / previous):0}% so với tuần trước";
        var rows = string.Concat(top.Select(l =>
            $"<tr><td style=\"padding:6px 0\"><a href=\"{E(l.ShortUrl)}\" style=\"color:#6a55ff\">{E(l.Title ?? l.ShortUrl.Replace("https://", ""))}</a></td><td align=\"right\" style=\"font-weight:700\">{l.Clicks:N0}</td></tr>"));
        var body = $"""
            Chào {E(name)}, đây là kết quả 7 ngày qua của bạn trên Gọn.
            <table width="100%" style="margin:16px 0;background:#f6f6fa;border-radius:12px;padding:16px"><tr>
              <td><div style="font-size:28px;font-weight:800;color:#0d0d1a">{clicks:N0}</div><div style="font-size:13px">lượt nhấp {E(change)}</div></td>
              <td><div style="font-size:28px;font-weight:800;color:#0d0d1a">{newLinks}</div><div style="font-size:13px">link mới</div></td>
            </tr></table>
            {(top.Count > 0 ? $"<div style=\"font-weight:700;color:#0d0d1a\">Link nổi bật</div><table width=\"100%\">{rows}</table>" : "")}
            """;
        return ($"Gọn tuần này: {clicks:N0} lượt nhấp",
            Layout("Báo cáo tuần của bạn", body, "Xem thống kê đầy đủ", url,
                $"Bạn nhận email này vì đã bật báo cáo tuần. <a href=\"{E(settingsUrl)}\" style=\"color:#9d9db0\">Tắt báo cáo tuần</a>."));
    }
}

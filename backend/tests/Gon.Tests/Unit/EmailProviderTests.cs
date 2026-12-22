using System.Net;
using Gon.ServiceDefaults;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;






namespace Gon.Tests.Unit;

public class EmailProviderTests
{
    private static IConfiguration Config(params (string Key, string Value)[] values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values.ToDictionary(v => v.Key, v => (string?)v.Value)).Build();

    private static IEmailSender Resolve(IConfiguration config)
    {
        var services = new ServiceCollection().AddSingleton(config).AddLogging();
        EmailProviders.AddGonEmail(services);
        return services.BuildServiceProvider().GetRequiredService<IEmailSender>();
    }

    [Fact]
    public void Nothing_configured_means_email_disabled_and_log_only_sender()
    {
        var config = Config();
        Assert.False(EmailProviders.Enabled(config));
        Assert.IsType<ResendEmailSender>(Resolve(config));
    }

    [Fact]
    public void Brevo_is_used_when_its_key_is_set()
    {
        var config = Config(("Brevo:ApiKey", "k"), ("Email:From", "Gọn <me@gmail.com>"));
        Assert.Equal("brevo", EmailProviders.Active(config));
        Assert.IsType<BrevoEmailSender>(Resolve(config));
    }

    [Fact]
    public void Smtp_is_used_when_only_a_host_is_set()
    {
        var config = Config(("Smtp:Host", "smtp.gmail.com"), ("Smtp:Username", "me@gmail.com"));
        Assert.Equal("smtp", EmailProviders.Active(config));
        Assert.IsType<SmtpEmailSender>(Resolve(config));
        var sender = EmailProviders.Sender(config);
        Assert.Equal("me@gmail.com", sender.Address);
        Assert.Equal("Gọn", sender.Name);
    }

    [Fact]
    public void Resend_wins_over_the_others()
    {
        var config = Config(("Resend:ApiKey", "r"), ("Brevo:ApiKey", "b"), ("Smtp:Host", "h"));
        Assert.Equal("resend", EmailProviders.Active(config));
    }

    [Fact]
    public async Task Brevo_request_carries_key_sender_and_recipient()
    {
        var handler = new CaptureHandler();
        var config = Config(("Brevo:ApiKey", "secret-key"), ("Email:From", "me@gmail.com"));
        var sender = new BrevoEmailSender(new HttpClient(handler), config, NullLogger<BrevoEmailSender>.Instance);

        await sender.SendAsync("user@example.com", "Hello", "<p>Hi</p>");

        Assert.Equal("https://api.brevo.com/v3/smtp/email", handler.Request!.RequestUri!.ToString());
        Assert.Equal("secret-key", handler.Request.Headers.GetValues("api-key").Single());
        using var json = JsonDocument.Parse(handler.Body!);
        Assert.Equal("me@gmail.com", json.RootElement.GetProperty("sender").GetProperty("email").GetString());
        Assert.Equal("Gọn", json.RootElement.GetProperty("sender").GetProperty("name").GetString());
        Assert.Equal("user@example.com", json.RootElement.GetProperty("to")[0].GetProperty("email").GetString());
        Assert.Equal("<p>Hi</p>", json.RootElement.GetProperty("htmlContent").GetString());
    }

    [Fact]
    public async Task Brevo_error_surfaces_as_a_friendly_failure()
    {
        var handler = new CaptureHandler(HttpStatusCode.BadRequest);
        var config = Config(("Brevo:ApiKey", "k"), ("Email:From", "me@gmail.com"));
        var sender = new BrevoEmailSender(new HttpClient(handler), config, NullLogger<BrevoEmailSender>.Instance);
        await Assert.ThrowsAsync<InvalidOperationException>(() => sender.SendAsync("a@b.c", "s", "h"));
    }

    private sealed class CaptureHandler(HttpStatusCode status = HttpStatusCode.Created) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }
        public string? Body { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            Body = await request.Content!.ReadAsStringAsync(ct);
            return new HttpResponseMessage(status) { Content = new StringContent("{}") };
        }
    }
}

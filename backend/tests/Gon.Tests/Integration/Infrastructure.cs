extern alias AuthSvc;
extern alias UrlSvc;
using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.IdentityModel.Tokens;
using Testcontainers.PostgreSql;
using Testcontainers.Redis;
using AuthProgram = AuthSvc::Program;
using UrlProgram = UrlSvc::Program;

namespace Gon.Tests.Integration;

/// <summary>One Postgres + Redis pair (real containers) shared by all integration tests.</summary>
public sealed class ServicesFixture : IAsyncLifetime
{
    public const string SigningKey = "integration-test-signing-key-0123456789abcdef";

    private readonly PostgreSqlContainer _pg = new PostgreSqlBuilder("postgres:17-alpine").Build();
    private readonly RedisContainer _redis = new RedisBuilder("redis:7-alpine").Build();

    public WebApplicationFactory<UrlProgram> Url { get; private set; } = null!;

    /// <summary>Every email either service sends during the tests.</summary>
    public CapturingEmailSender Emails { get; } = new();
    public WebApplicationFactory<AuthProgram> Auth { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await Task.WhenAll(_pg.StartAsync(), _redis.StartAsync());

        // Program.cs reads these before the host is built, so they must be real environment variables.
        Environment.SetEnvironmentVariable("ConnectionStrings__Postgres", _pg.GetConnectionString());
        Environment.SetEnvironmentVariable("ConnectionStrings__Redis", _redis.GetConnectionString());
        Environment.SetEnvironmentVariable("Jwt__SigningKey", SigningKey);
        Environment.SetEnvironmentVariable("Auth__SecureCookies", "false");
        Environment.SetEnvironmentVariable("RateLimiting__AuthPerMinute", "1000");
        Environment.SetEnvironmentVariable("RateLimiting__CreatePerMinute", "1000");
        Environment.SetEnvironmentVariable("RateLimiting__AnonymousCreatePerHour", "1000");
        Environment.SetEnvironmentVariable("Links__ShortBaseUrl", "https://gon.test");
        Environment.SetEnvironmentVariable("Clicks__ClaimAfterSeconds", "1");
        Environment.SetEnvironmentVariable("Links__WebBaseUrl", "https://app.gon.test");

        Url = new WebApplicationFactory<UrlProgram>().WithWebHostBuilder(b => b.UseEnvironment("Testing")
            .ConfigureTestServices(s => s.AddSingleton<IEmailSender>(Emails)));
        Auth = new WebApplicationFactory<AuthProgram>().WithWebHostBuilder(b => b.UseEnvironment("Testing")
            .ConfigureTestServices(s => s.AddSingleton<IEmailSender>(Emails)));
        _ = Url.Server;
        _ = Auth.Server;
    }

    public async Task DisposeAsync()
    {
        await Url.DisposeAsync();
        await Auth.DisposeAsync();
        await Task.WhenAll(_pg.DisposeAsync().AsTask(), _redis.DisposeAsync().AsTask());
    }

    public HttpClient UrlClient(Guid? userId = null, string plan = Plans.Free, bool admin = false)
    {
        var client = Url.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        if (userId is not null)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(userId.Value, plan, admin));
        }
        return client;
    }

    public static string Token(Guid userId, string plan, bool admin = false)
    {
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(SigningKey)), SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken("gon-auth", "gon-api",
            [new Claim("sub", userId.ToString()), new Claim(GonClaims.Plan, plan), .. (admin ? new[] { new Claim(GonClaims.Role, GonClaims.AdminRole) } : [])],
            expires: DateTime.UtcNow.AddMinutes(10), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(jwt);
    }
}

[CollectionDefinition(Name)]
public sealed class ServicesCollection : ICollectionFixture<ServicesFixture>
{
    public const string Name = "services";
}

public sealed class CapturingEmailSender : IEmailSender
{
    public System.Collections.Concurrent.ConcurrentQueue<(string To, string Subject, string Html)> Sent { get; } = new();

    public Task SendAsync(string to, string subject, string html, CancellationToken ct = default)
    {
        Sent.Enqueue((to, subject, html));
        return Task.CompletedTask;
    }

    public IEnumerable<(string To, string Subject, string Html)> To(string address) => Sent.Where(m => m.To == address);
}

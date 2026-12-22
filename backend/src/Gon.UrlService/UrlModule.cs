using System.Threading.RateLimiting;
using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Gon.UrlService.Endpoints;
using Gon.UrlService.Services;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;

namespace Gon.UrlService;

/// <summary>
/// Everything the URL service is made of, so it can run on its own (Program.cs)
/// or together with the auth service in one process (Gon.Server).
/// </summary>
public static class UrlModule
{
    private static RateLimitPartition<string> PerIp(HttpContext ctx, int permits, TimeSpan window) =>
        RateLimitPartition.GetFixedWindowLimiter(ctx.GetClientIp() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = window });

    public static void ConfigureRateLimits(RateLimiterOptions o, IConfiguration cfg)
    {
        // Anonymous shortening: few per hour per IP. Signed-in users get a much higher allowance keyed by user.
        o.AddPolicy(LinkEndpoints.AnonymousCreatePolicy, ctx => ctx.User.Identity?.IsAuthenticated == true
            ? RateLimitPartition.GetFixedWindowLimiter("u:" + ctx.User.FindFirst("sub")?.Value,
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) })
            : PerIp(ctx, cfg.GetValue("RateLimiting:AnonymousCreatePerHour", 10), TimeSpan.FromHours(1)));
        o.AddPolicy(LinkEndpoints.CreatePolicy, ctx => RateLimitPartition.GetFixedWindowLimiter(
            "u:" + ctx.User.FindFirst("sub")?.Value,
            _ => new FixedWindowRateLimiterOptions { PermitLimit = cfg.GetValue("RateLimiting:CreatePerMinute", 30), Window = TimeSpan.FromMinutes(1) }));
        o.AddPolicy(LinkEndpoints.UnlockPolicy, ctx => PerIp(ctx, 10, TimeSpan.FromMinutes(1)));
    }

    public static WebApplicationBuilder AddUrlModule(this WebApplicationBuilder builder)
    {
        var postgres = PostgresConnection.Normalize(builder.Configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings__Postgres is not configured."));
        builder.Services.AddDbContext<UrlDbContext>(o => o.UseNpgsql(postgres,
            npg => npg.MigrationsHistoryTable("__ef_migrations", UrlDbContext.Schema).EnableRetryOnFailure()));
        builder.Services.AddHealthChecks().AddNpgSql(postgres, name: "url-postgres", tags: ["ready"]);

        var redis = builder.Configuration.GetConnectionString("Redis");
        if (!string.IsNullOrWhiteSpace(redis))
        {
            redis = RedisConfig.Normalize(redis);
            var mux = ConnectionMultiplexer.Connect(redis);
            builder.Services.AddSingleton<IConnectionMultiplexer>(mux);
            builder.Services.AddStackExchangeRedisCache(o =>
            {
                o.ConnectionMultiplexerFactory = () => Task.FromResult<IConnectionMultiplexer>(mux);
                o.InstanceName = "gon:";
            });
            builder.Services.AddHealthChecks().AddRedis(mux, name: "url-redis", tags: ["ready"]);
            builder.Services.AddHostedService<UserDeletedConsumer>();
        }
        else
        {
            // No Redis: when auth runs in the same process it calls this directly.
            builder.Services.AddScoped<IUserDeletedHandler, UserLinksCleaner>();
        }
        builder.Services.AddHybridCache();
        builder.AddApiKeyAuthentication();

        builder.Services.Configure<ShortLinkOptions>(builder.Configuration.GetSection("Links"));
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton<LinkCache>();
        builder.Services.AddSingleton<ProfileCache>();
        builder.Services.AddSingleton<ProfileSync>();
        builder.Services.AddSingleton<BlockList>();
        builder.Services.AddSingleton<ClickQueue>();
        builder.Services.AddSingleton<GeoLocator>();
        builder.Services.AddSingleton<ClickEnricher>();
        builder.Services.AddSingleton<ClickWriter>();
        builder.Services.AddHostedService(sp => sp.GetRequiredService<ClickWriter>());
        if (!string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("Redis")) && builder.Configuration.GetValue("Clicks:Durable", true))
        {
            builder.Services.AddHostedService<ClickStreamConsumer>();
        }
        builder.Services.AddGonEmail();
        builder.Services.AddSingleton<DataRetention>();
        builder.Services.AddHostedService(sp => sp.GetRequiredService<DataRetention>());
        builder.Services.AddSingleton<EmailJobs>();
        builder.Services.AddHostedService(sp => sp.GetRequiredService<EmailJobs>());
        builder.Services.AddSingleton<WebhookQueue>();
        builder.Services.AddSingleton<WebhookSender>();
        builder.Services.AddHostedService(sp => sp.GetRequiredService<WebhookSender>());
        builder.Services.AddHttpClient(WebhookSender.ClientName, c => c.Timeout = TimeSpan.FromSeconds(5))
            .ConfigurePrimaryHttpMessageHandler(WebhookSender.SafeHandler);
        builder.Services.AddHttpClient<SafeBrowsingClient>(c => c.Timeout = TimeSpan.FromSeconds(3));
        builder.Services.AddScoped<LinkService>();
        builder.Services.AddScoped<StatsService>();
        builder.Services.AddValidatorsFrom<LinkCache>();
        return builder;
    }

    public static WebApplication MapUrlModule(this WebApplication app)
    {
        // Keep the user's contact details (from the access token) for report emails.
        app.Use(async (ctx, next) =>
        {
            if (ctx.User.Identity?.IsAuthenticated == true && !ctx.User.IsApiKeyCall() && ctx.Request.Path.StartsWithSegments("/api"))
            {
                await ctx.RequestServices.GetRequiredService<ProfileSync>().TouchAsync(ctx.User, ctx.RequestAborted);
            }
            await next();
        });
        app.MapLinkEndpoints();
        app.MapSettingsEndpoints();
        app.MapBioEndpoints();
        app.MapAdminEndpoints();
        app.MapApiKeyEndpoints();
        app.MapRedirectEndpoints();
        return app;
    }

    public static async Task MigrateUrlDatabaseAsync(this WebApplication app)
    {
        if (app.Configuration.GetValue("Database:MigrateOnStartup", true))
        {
            await using var scope = app.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<UrlDbContext>().Database.MigrateAsync();
        }
    }
}

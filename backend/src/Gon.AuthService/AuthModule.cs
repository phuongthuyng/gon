using System.Threading.RateLimiting;
using Gon.AuthService.Data;
using Gon.AuthService.Endpoints;
using Gon.AuthService.Services;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;

namespace Gon.AuthService;

/// <summary>
/// Everything the auth service is made of, so it can run on its own (Program.cs)
/// or together with the URL service in one process (Gon.Server).
/// </summary>
public static class AuthModule
{
    public static void ConfigureRateLimits(RateLimiterOptions o, IConfiguration config)
    {
        // Login, register and password flows: 10 attempts per IP per minute.
        o.AddPolicy(AuthEndpoints.StrictPolicy, ctx => RateLimitPartition.GetFixedWindowLimiter(
            ctx.GetClientIp() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = config.GetValue("RateLimiting:AuthPerMinute", 10),
                Window = TimeSpan.FromMinutes(1),
            }));
    }

    public static WebApplicationBuilder AddAuthModule(this WebApplicationBuilder builder)
    {
        var connectionString = PostgresConnection.Normalize(builder.Configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings__Postgres is not configured."));
        builder.Services.AddDbContext<AuthDbContext>(o => o.UseNpgsql(connectionString,
            npg => npg.MigrationsHistoryTable("__ef_migrations", "auth").EnableRetryOnFailure()));

        builder.Services
            .AddIdentityCore<AppUser>(o =>
            {
                o.User.RequireUniqueEmail = true;
                o.Password.RequiredLength = 8;
                o.Password.RequireDigit = true;
                o.Password.RequireLowercase = false;
                o.Password.RequireUppercase = false;
                o.Password.RequireNonAlphanumeric = false;
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                o.Lockout.AllowedForNewUsers = true;
            })
            .AddSignInManager()
            .AddEntityFrameworkStores<AuthDbContext>()
            .AddDefaultTokenProviders();
        builder.Services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(24));

        var redisConnection = builder.Configuration.GetConnectionString("Redis");
        if (!string.IsNullOrWhiteSpace(redisConnection))
        {
            redisConnection = RedisConfig.Normalize(redisConnection);
            builder.Services.AddSingleton<IConnectionMultiplexer>(_ => ConnectionMultiplexer.Connect(redisConnection));
            builder.Services.AddHealthChecks().AddRedis(redisConnection, name: "auth-redis", tags: ["ready"]);
        }

        builder.Services.AddHealthChecks().AddNpgSql(connectionString, name: "auth-postgres", tags: ["ready"]);
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton<AppUrls>();
        builder.Services.AddSingleton<AdminList>();
        builder.Services.AddScoped<TokenService>();
        builder.Services.AddScoped<UserEvents>();
        builder.Services.AddGonEmail();
        builder.Services.AddHostedService<RenewalReminders>();
        builder.Services.Configure<PayOsOptions>(builder.Configuration.GetSection(PayOsOptions.Section));
        builder.Services.AddHttpClient<PayOsClient>();
        builder.Services.AddValidatorsFrom<AppUrls>();
        return builder;
    }

    public static WebApplication MapAuthModule(this WebApplication app)
    {
        app.MapAuthEndpoints();
        app.MapBillingEndpoints();
        app.MapAdminEndpoints();
        app.MapSecurityEndpoints();
        return app;
    }

    public static async Task MigrateAuthDatabaseAsync(this WebApplication app)
    {
        if (app.Configuration.GetValue("Database:MigrateOnStartup", true))
        {
            await using var scope = app.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<AuthDbContext>().Database.MigrateAsync();
        }
    }
}

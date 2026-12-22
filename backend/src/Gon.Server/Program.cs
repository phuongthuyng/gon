using Gon.AuthService;
using Gon.Server;
using Gon.ServiceDefaults;
using Gon.UrlService;

var builder = WebApplication.CreateBuilder(args);

// Hosts such as Render tell the app which port to listen on.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } port)
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

// One public address serves the web app, the API and the short links.
var publicUrl = (builder.Configuration["PUBLIC_URL"] ?? Environment.GetEnvironmentVariable("RENDER_EXTERNAL_URL"))?.TrimEnd('/');
if (!string.IsNullOrWhiteSpace(publicUrl))
{
    foreach (var key in new[] { "App:PublicUrl", "Links:WebBaseUrl", "Links:ShortBaseUrl" })
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(key.Replace(":", "__"))))
        {
            builder.Configuration[key] = publicUrl;
        }
    }
}

builder.AddServiceDefaults("gon");
builder.AddGonJwtAuthentication();
builder.AddGonRateLimiting(o =>
{
    AuthModule.ConfigureRateLimits(o, builder.Configuration);
    UrlModule.ConfigureRateLimits(o, builder.Configuration);
});
builder.AddAuthModule();
builder.AddUrlModule();

var app = builder.Build();

app.UseEdgeHeaders(app.Configuration.GetValue("Proxy:TrustCloudflare", false));
app.UseServiceDefaults();
app.UseWebApp();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapDefaultEndpoints();
app.MapAuthModule();
app.MapUrlModule();
app.MapFallback("/api/{**rest}", () => Errors.NotFound("not_found", "Không tìm thấy."));
app.MapFallbackToFile("index.html");

await app.MigrateAuthDatabaseAsync();
await app.MigrateUrlDatabaseAsync();
await app.RunAsync();

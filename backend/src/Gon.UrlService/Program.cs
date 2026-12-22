using Gon.ServiceDefaults;
using Gon.UrlService;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults("gon-url");
builder.AddGonJwtAuthentication();
builder.AddGonRateLimiting(o => UrlModule.ConfigureRateLimits(o, builder.Configuration));
builder.AddUrlModule();

var app = builder.Build();

app.UseServiceDefaults();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapDefaultEndpoints();
app.MapUrlModule();

await app.MigrateUrlDatabaseAsync();
await app.RunAsync();

public partial class Program;

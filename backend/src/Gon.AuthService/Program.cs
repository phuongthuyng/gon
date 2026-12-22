using Gon.AuthService;
using Gon.ServiceDefaults;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults("gon-auth");
builder.AddGonJwtAuthentication();
builder.AddGonRateLimiting(o => AuthModule.ConfigureRateLimits(o, builder.Configuration));
builder.AddAuthModule();

var app = builder.Build();

app.UseServiceDefaults();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapDefaultEndpoints();
app.MapAuthModule();

await app.MigrateAuthDatabaseAsync();
await app.RunAsync();

public partial class Program;

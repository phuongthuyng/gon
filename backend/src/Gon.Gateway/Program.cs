using Gon.Gateway;
using Gon.ServiceDefaults;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults("gon-gateway");

var (routes, clusters) = GatewayRoutes.Build(builder.Configuration);
var trustCloudflare = builder.Configuration.GetValue("Proxy:TrustCloudflare", false);

builder.Services.AddReverseProxy()
    .LoadFromMemory(routes, clusters)
    .AddTransforms(ctx =>
    {
        ctx.AddRequestTransform(t =>
        {
            // Only trust Cloudflare's client IP / geo headers when the gateway really sits behind Cloudflare;
            // otherwise anyone could forge them to dodge rate limits or skew analytics.
            if (!trustCloudflare)
            {
                foreach (var h in new[] { "CF-Connecting-IP", "CF-IPCountry", "CF-IPCity" })
                {
                    t.ProxyRequest.Headers.Remove(h);
                }
            }
            return ValueTask.CompletedTask;
        });
        ctx.AddResponseTransform(t =>
        {
            var headers = t.HttpContext.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            headers.XFrameOptions = "DENY";
            if (t.HttpContext.Request.IsHttps)
            {
                headers.StrictTransportSecurity = "max-age=31536000; includeSubDomains";
            }
            return ValueTask.CompletedTask;
        });
    });

var app = builder.Build();
app.UseServiceDefaults();
app.MapDefaultEndpoints();
app.MapReverseProxy();
await app.RunAsync();

public partial class Program;

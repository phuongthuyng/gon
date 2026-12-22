using Gon.ServiceDefaults;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Net.Http.Headers;

namespace Gon.Server;

public static class WebHosting
{
    private const string ContentSecurityPolicy =
        "default-src 'self'; script-src 'self' https://accounts.google.com https://challenges.cloudflare.com; " +
        "style-src 'self' 'unsafe-inline' https://accounts.google.com; img-src 'self' data: blob: https:; font-src 'self' data:; " +
        "connect-src 'self' https://*.sentry.io https://*.posthog.com https://accounts.google.com; " +
        "frame-src https://accounts.google.com https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    private static readonly HashSet<string> Pages = new(WebRoutes.Pages, StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// What the gateway does in the multi-service setup: drop spoofable Cloudflare headers unless we really sit
    /// behind Cloudflare, and add the security headers.
    /// </summary>
    public static WebApplication UseEdgeHeaders(this WebApplication app, bool trustCloudflare)
    {
        app.Use((ctx, next) =>
        {
            if (!trustCloudflare)
            {
                foreach (var h in new[] { "CF-Connecting-IP", "CF-IPCountry", "CF-IPCity" })
                {
                    ctx.Request.Headers.Remove(h);
                }
            }

            ctx.Response.OnStarting(() =>
            {
                var headers = ctx.Response.Headers;
                headers.XContentTypeOptions = "nosniff";
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
                headers.XFrameOptions = "DENY";
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
                // Pages that set their own policy (the app-open / pixel interstitial) keep it.
                if (!ctx.Request.Path.StartsWithSegments("/api") && string.IsNullOrEmpty(headers.ContentSecurityPolicy))
                {
                    headers.ContentSecurityPolicy = ContentSecurityPolicy;
                }
                if (ctx.Request.IsHttps)
                {
                    headers.StrictTransportSecurity = "max-age=31536000; includeSubDomains";
                }
                return Task.CompletedTask;
            });
            return next();
        });
        return app;
    }

    /// <summary>
    /// Serves the built web app from wwwroot. Web pages (/login, /links/…) and bio pages (/@handle) get index.html; any other single-segment
    /// path is left to the short-link redirect endpoint; everything else falls back to index.html.
    /// </summary>
    public static WebApplication UseWebApp(this WebApplication app)
    {
        var files = app.Environment.WebRootFileProvider;
        app.Use((ctx, next) =>
        {
            var path = ctx.Request.Path.Value ?? "/";
            if ((HttpMethods.IsGet(ctx.Request.Method) || HttpMethods.IsHead(ctx.Request.Method)) && path.Length > 1)
            {
                var first = path.AsSpan(1);
                var slash = first.IndexOf('/');
                var segment = (slash < 0 ? first : first[..slash]).ToString();
                if (segment.Length > 1 && segment[0] == '@' && WebRoutes.IsPreviewBot(ctx.Request.Headers.UserAgent))
                {
                    // Bots that read Open Graph tags get the server-rendered bio page; people get the app.
                    ctx.Request.Path = $"/api/v1/public/bio/{segment[1..]}/share";
                }
                else if (files.GetFileInfo(path.TrimEnd('/') + "/index.html").Exists)
                {
                    // Pre-built static pages such as /blog/ and /blog/<post>/.
                    ctx.Request.Path = path.TrimEnd('/') + "/index.html";
                }
                else if ((Pages.Contains(segment) || segment.StartsWith('@')) && !files.GetFileInfo(path).Exists)
                {
                    ctx.Request.Path = "/index.html";
                }
            }
            return next();
        });

        app.UseDefaultFiles();
        app.UseStaticFiles(new StaticFileOptions
        {
            ContentTypeProvider = new FileExtensionContentTypeProvider { Mappings = { [".webmanifest"] = "application/manifest+json" } },
            OnPrepareResponse = ctx =>
            {
                // Hashed build assets can be cached forever; HTML must always be revalidated.
                ctx.Context.Response.Headers[HeaderNames.CacheControl] =
                    ctx.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable" : "no-cache";
            },
        });
        app.UseRouting();
        return app;
    }
}

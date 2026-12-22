using Gon.ServiceDefaults;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Gon.UrlService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Gon.UrlService.Endpoints;

public static class RedirectEndpoints
{
    public static ClickSignal Signal(HttpContext ctx, Guid linkId) => new(
        linkId,
        DateTimeOffset.UtcNow,
        ctx.GetClientIp(),
        ctx.Request.Headers.UserAgent.ToString(),
        ctx.Request.Headers.Referer.ToString(),
        CountryHeader(ctx),
        ctx.Request.Headers["CF-IPCity"].ToString());

    /// <summary>Visitor country from Cloudflare or Vercel (whichever is in front).</summary>
    public static string? CountryHeader(HttpContext ctx)
    {
        var h = ctx.Request.Headers["CF-IPCountry"].ToString();
        if (string.IsNullOrEmpty(h)) h = ctx.Request.Headers["X-Vercel-IP-Country"].ToString();
        return string.IsNullOrEmpty(h) || h == "XX" ? null : h;
    }

    /// <summary>
    /// For links with a click limit: takes one use atomically (two visitors can never both get the last use).
    /// Returns false when the limit is used up.
    /// </summary>
    public static async Task<bool> TryUseAsync(UrlDbContext db, Guid linkId, CancellationToken ct) =>
        await db.Links.Where(l => l.Id == linkId && l.MaxClicks != null && l.Uses < l.MaxClicks)
            .ExecuteUpdateAsync(s => s.SetProperty(l => l.Uses, l => l.Uses + 1), ct) == 1;

    public static void MapRedirectEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/{code:regex(^[a-zA-Z0-9-]{{1,64}}\\+?$)}", async (string code, HttpContext ctx, LinkCache cache, ClickQueue clicks,
            ProfileCache profiles, BlockList blockList, UrlDbContext db, GeoLocator geo, IOptions<ShortLinkOptions> options, CancellationToken ct) =>
        {
            var started = System.Diagnostics.Stopwatch.GetTimestamp();
            IResult Done(IResult result, string outcome)
            {
                var tag = new KeyValuePair<string, object?>("outcome", outcome);
                GonMetrics.Redirects.Add(1, tag);
                GonMetrics.RedirectDuration.Record(System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalSeconds, tag);
                return result;
            }

            var web = options.Value.WebBaseUrl.TrimEnd('/');
            // gon-link.tech/abc+ shows where the link goes instead of going there.
            if (code.EndsWith('+'))
            {
                return Done(Results.Redirect($"{web}/preview/{Uri.EscapeDataString(code.TrimEnd('+'))}"), "preview");
            }
            var link = await cache.GetAsync(code, ct);

            // Short links must never be cached by browsers or CDNs, otherwise clicks stop being counted.
            ctx.Response.Headers.CacheControl = "private, no-store, max-age=0";
            ctx.Response.Headers["X-Robots-Tag"] = "noindex";

            if (link is null)
            {
                return Done(Results.Redirect($"{web}/not-found?code={Uri.EscapeDataString(code)}"), "not_found");
            }
            if (link.Disabled)
            {
                return Done(Results.Redirect($"{web}/expired?code={Uri.EscapeDataString(code)}&reason=blocked"), "blocked");
            }
            if (link.ExpiresAt is { } e && e <= DateTimeOffset.UtcNow)
            {
                return Done(Results.Redirect($"{web}/expired?code={Uri.EscapeDataString(code)}"), "expired");
            }
            if (await blockList.IsBlockedAsync(link.Url, ct))
            {
                return Done(Results.Redirect($"{web}/expired?code={Uri.EscapeDataString(code)}&reason=blocked"), "blocked");
            }
            if (link.HasPassword)
            {
                return Done(Results.Redirect($"{web}/unlock/{Uri.EscapeDataString(code)}"), "password");
            }

            var ua = ctx.Request.Headers.UserAgent.ToString();
            var bot = ClickEnricher.LooksLikeBot(ua);
            if (link.MaxClicks is not null)
            {
                // Preview bots must not use up (or learn) a limited link.
                if (bot) return Done(Results.NoContent(), "bot");
                if (!await TryUseAsync(db, link.Id, ct))
                {
                    return Done(Results.Redirect($"{web}/expired?code={Uri.EscapeDataString(code)}&reason=limit"), "limit");
                }
            }

            var destination = LinkRules.Pick(link.Url, link.Targets, ua, geo.Locate(ctx.GetClientIp(), CountryHeader(ctx), null).Country);
            if (destination != link.Url && await blockList.IsBlockedAsync(destination, ct))
            {
                return Done(Results.Redirect($"{web}/expired?code={Uri.EscapeDataString(code)}&reason=blocked"), "blocked");
            }
            clicks.TryEnqueue(Signal(ctx, link.Id));

            if (bot)
            {
                return Done(Results.Redirect(destination), "bot");
            }
            var app = link.OpenInApp ? AppLinks.Match(destination, ua) : null;
            var pixels = link.TrackPixels && link.UserId is { } owner ? await profiles.PixelsAsync(owner, ct) : null;
            if (app is null && pixels?.Any != true)
            {
                return Done(Results.Redirect(destination), "redirect");
            }
            var locale = ctx.Request.Headers.AcceptLanguage.ToString().StartsWith("en", StringComparison.OrdinalIgnoreCase) ? "en" : "vi";
            return Done(Interstitial.Result(destination, app, pixels?.Any == true ? pixels : null, locale), app is not null ? "app" : "interstitial");
        }).WithTags("Redirect").ExcludeFromDescription();
    }
}

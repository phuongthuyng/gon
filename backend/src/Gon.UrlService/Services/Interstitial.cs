using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using Gon.UrlService.Domain;

namespace Gon.UrlService.Services;

/// <summary>
/// The short page shown instead of a plain 302 when a link should open an app or fire the owner's
/// Facebook / TikTok pixels. It redirects by itself within a fraction of a second and works without JavaScript.
/// </summary>
public static class Interstitial
{
    public static IResult Result(string url, AppTarget? app, PixelIds? pixels, string locale = "vi")
    {
        var nonce = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
        var html = Render(url, app, pixels, nonce, locale);
        return new HtmlResult(html, nonce);
    }

    public static string Render(string url, AppTarget? app, PixelIds? pixels, string nonce, string locale = "vi")
    {
        var vi = locale != "en";
        var enc = WebUtility.HtmlEncode(url);
        var js = (string s) => JsonSerializer.Serialize(s);
        var title = app is not null ? (vi ? $"Đang mở {app.Name}…" : $"Opening {app.Name}…") : (vi ? "Đang chuyển hướng…" : "Redirecting…");
        var browser = vi ? "Mở trên trình duyệt" : "Open in browser";
        var android = app is { AndroidPackage.Length: > 0 } ? AppLinks.AndroidIntent(url, app.AndroidPackage) : null;
        var ios = app?.IosUrl;

        var pixelJs = "";
        if (pixels?.Facebook is { } fb)
        {
            pixelJs += "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};" +
                       "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;" +
                       "s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');" +
                       $"fbq('init',{js(fb)});fbq('track','PageView');";
        }
        if (pixels?.TikTok is { } tt)
        {
            pixelJs += "!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];" +
                       "ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};" +
                       "for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);" +
                       "ttq.load=function(e){var i='https://analytics.tiktok.com/i18n/pixel/events.js';ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;" +
                       "var o=d.createElement('script');o.type='text/javascript';o.async=!0;o.src=i+'?sdkid='+e+'&lib='+t;var a=d.getElementsByTagName('script')[0];a.parentNode.insertBefore(o,a)};" +
                       $"ttq.load({js(tt)});ttq.page()}}(window,document,'ttq');";
        }

        // Give pixels a moment to send, then open the app (Android intent / iOS scheme) or the page itself.
        var delay = pixels?.Any == true ? 450 : 0;
        var script = pixelJs + $$"""
            (function(){var u={{js(url)}},a={{js(android ?? "")}},i={{js(ios ?? "")}};
            function web(){location.replace(u)}
            function go(){var t=Date.now();if(a){location.href=a}else if(i){location.href=i}else{web();return}
            setTimeout(function(){if(!document.hidden&&Date.now()-t<4000)web()},1600)}
            setTimeout(go,{{delay}})})();
            """;

        // Visitors are told when the link owner measures ads on this page (Decree 13/2023: people must be informed).
        var notice = pixels?.Any == true
            ? $"<small>{(vi ? "Chủ link dùng công cụ đo lường quảng cáo (Facebook/TikTok) trên trang này." : "The link owner measures ads (Facebook/TikTok) on this page.")} <a href=\"/privacy\">{(vi ? "Tìm hiểu thêm" : "Learn more")}</a></small>"
            : "";
        return $$"""
            <!doctype html>
            <html lang="{{(vi ? "vi" : "en")}}"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <meta name="robots" content="noindex,nofollow">
            <noscript><meta http-equiv="refresh" content="0;url={{enc}}"></noscript>
            <title>{{WebUtility.HtmlEncode(title)}}</title>
            <style>{{Css}}</style>
            </head><body><main><div class="dot"></div><p>{{WebUtility.HtmlEncode(title)}}</p><a href="{{enc}}" rel="nofollow">{{browser}}</a>{{notice}}</main>
            <script nonce="{{nonce}}">{{script}}</script></body></html>
            """;
    }

    private const string Css =
        "body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f6f6fa;color:#0d0d1a}" +
        "main{text-align:center;padding:24px}.dot{width:40px;height:40px;margin:0 auto 16px;border-radius:50%;border:4px solid #e4e0ff;border-top-color:#6a55ff;animation:s .8s linear infinite}" +
        "@keyframes s{to{transform:rotate(360deg)}}p{margin:0 0 20px;font-weight:600}a{color:#5a3ff0;font-size:14px}" +
        "small{display:block;max-width:320px;margin:24px auto 0;font-size:12px;color:#8a8aa0;line-height:1.5}small a{font-size:12px}";

    private sealed class HtmlResult(string html, string nonce) : IResult
    {
        public Task ExecuteAsync(HttpContext ctx)
        {
            var h = ctx.Response.Headers;
            h.ContentType = "text/html; charset=utf-8";
            h.CacheControl = "private, no-store, max-age=0";
            h["X-Robots-Tag"] = "noindex";
            h.ContentSecurityPolicy =
                $"default-src 'none'; script-src 'nonce-{nonce}' https://connect.facebook.net https://analytics.tiktok.com; " +
                "connect-src https:; img-src https: data:; style-src 'unsafe-inline'; frame-src https://www.facebook.com; base-uri 'none'; form-action 'none'";
            return ctx.Response.WriteAsync(html, ctx.RequestAborted);
        }
    }
}

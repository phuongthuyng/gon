using System.Net;
using System.Text;
using Gon.UrlService.Data;

namespace Gon.UrlService.Services;

/// <summary>Static HTML for a bio page, for bots that read Open Graph tags but do not run JavaScript.</summary>
public static class BioShare
{
    private static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);

    public static string Render(BioPage page, string web)
    {
        var url = $"{web}/@{page.Handle}";
        var description = string.IsNullOrWhiteSpace(page.Bio)
            ? $"Mọi link của {page.Title} trong một trang."
            : page.Bio.Length > 200 ? page.Bio[..200] + "…" : page.Bio;
        var image = page.AvatarUrl is { } a && a.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ? a : $"{web}/og.png";
        var card = image.EndsWith("/og.png", StringComparison.Ordinal) ? "summary_large_image" : "summary";

        var items = new StringBuilder();
        foreach (var i in page.Items.Where(i => i.Enabled).OrderBy(i => i.Position))
        {
            items.Append($"<li><a rel=\"nofollow\" href=\"{E(web)}/api/v1/public/bio/{E(page.Handle)}/go/{i.Id}\">{E(i.Emoji)} {E(i.Title)}</a></li>");
        }

        return $$"""
            <!doctype html>
            <html lang="vi"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <title>{{E(page.Title)}} (@{{E(page.Handle)}}) | Gọn</title>
            <meta name="description" content="{{E(description)}}">
            <link rel="canonical" href="{{E(url)}}">
            <meta property="og:site_name" content="Gọn">
            <meta property="og:locale" content="vi_VN">
            <meta property="og:type" content="profile">
            <meta property="og:url" content="{{E(url)}}">
            <meta property="og:title" content="{{E(page.Title)}} (@{{E(page.Handle)}})">
            <meta property="og:description" content="{{E(description)}}">
            <meta property="og:image" content="{{E(image)}}">
            <meta name="twitter:card" content="{{card}}">
            <meta name="twitter:title" content="{{E(page.Title)}}">
            <meta name="twitter:description" content="{{E(description)}}">
            <meta name="twitter:image" content="{{E(image)}}">
            <style>body{font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 20px;text-align:center}li{list-style:none;margin:10px 0}a{color:#5a3ff0}</style>
            </head><body>
            <h1>{{E(page.Title)}}</h1>
            <p>{{E(page.Bio)}}</p>
            <ul>{{items}}</ul>
            <p><a href="{{E(url)}}">Mở trang @{{E(page.Handle)}} trên Gọn</a></p>
            </body></html>
            """;
    }
}

public sealed class BioShareHtml(string html) : IResult
{
    public Task ExecuteAsync(HttpContext ctx)
    {
        var h = ctx.Response.Headers;
        h.ContentType = "text/html; charset=utf-8";
        h.CacheControl = "public, max-age=300";
        h.ContentSecurityPolicy = "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
        return ctx.Response.WriteAsync(html, ctx.RequestAborted);
    }
}

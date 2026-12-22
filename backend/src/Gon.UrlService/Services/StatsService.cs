using System.Globalization;
using System.Text;
using Gon.UrlService.Contracts;
using Gon.UrlService.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Gon.UrlService.Services;

public sealed class StatsService(UrlDbContext db, LinkService links, IOptions<ShortLinkOptions> options)
{
    private readonly ShortLinkOptions _o = options.Value;

    public int ClampDays(int days, Caller caller) =>
        Math.Clamp(days <= 0 ? 30 : days, 1, caller.IsPro ? _o.ProStatsDays : _o.FreeStatsDays);

    private sealed record DailyRow(DateOnly Day, int Clicks, int Visitors);

    public async Task<LinkStats> ForLinksAsync(IReadOnlyCollection<Guid> linkIds, long totalClicks, int days, bool includeTopLinks, CancellationToken ct)
    {
        var ids = linkIds.ToArray();
        var today = links.StartOfToday();
        var from = today.AddDays(-(days - 1));
        var tz = _o.TimeZone;

        var dailyRows = await db.Database.SqlQuery<DailyRow>($"""
            SELECT ("OccurredAt" AT TIME ZONE {tz})::date AS "Day",
                   count(*)::int AS "Clicks",
                   count(DISTINCT "VisitorHash")::int AS "Visitors"
            FROM url.click_events
            WHERE "LinkId" = ANY({ids}) AND "OccurredAt" >= {from}
            GROUP BY 1
            """).ToListAsync(ct);

        var byDay = dailyRows.ToDictionary(r => r.Day);
        var startDay = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(from, links.Zone).DateTime);
        var daily = Enumerable.Range(0, days).Select(i =>
        {
            var d = startDay.AddDays(i);
            return byDay.TryGetValue(d, out var r) ? new DailyPoint(d, r.Clicks, r.Visitors) : new DailyPoint(d, 0, 0);
        }).ToList();

        var range = db.ClickEvents.Where(c => ids.Contains(c.LinkId) && c.OccurredAt >= from);
        var unique = await range.Select(c => c.VisitorHash).Distinct().CountAsync(ct);
        var clicksToday = await range.CountAsync(c => c.OccurredAt >= today, ct);
        var clicksYesterday = await range.CountAsync(c => c.OccurredAt >= today.AddDays(-1) && c.OccurredAt < today, ct);

        // The same-length window right before, for "+18,2% so với kỳ trước".
        var prevFrom = from.AddDays(-days);
        var prevRange = db.ClickEvents.Where(c => ids.Contains(c.LinkId) && c.OccurredAt >= prevFrom && c.OccurredAt < from);
        var prevClicks = await prevRange.CountAsync(ct);
        var prevUnique = await prevRange.Select(c => c.VisitorHash).Distinct().CountAsync(ct);

        async Task<IReadOnlyList<Breakdown>> Top(System.Linq.Expressions.Expression<Func<ClickEvent, string?>> key, int take = 10) =>
            (await range.GroupBy(key).Select(g => new { g.Key, Clicks = g.Count() })
                .OrderByDescending(b => b.Clicks).Take(take).ToListAsync(ct))
                .Select(b => new Breakdown(b.Key ?? "unknown", b.Clicks)).ToList();

        IReadOnlyList<TopLink>? topLinks = null;
        if (includeTopLinks)
        {
            var top = await range.GroupBy(c => c.LinkId)
                .Select(g => new { LinkId = g.Key, Clicks = g.Count() })
                .OrderByDescending(x => x.Clicks).Take(5)
                .ToListAsync(ct);
            var topIds = top.Select(t => t.LinkId).ToArray();
            var meta = await db.Links.Where(l => topIds.Contains(l.Id))
                .Select(l => new { l.Id, l.Code, l.Title, l.OriginalUrl }).ToDictionaryAsync(l => l.Id, ct);
            topLinks = top.Where(t => meta.ContainsKey(t.LinkId))
                .Select(t => new TopLink(t.LinkId, meta[t.LinkId].Code, meta[t.LinkId].Title, meta[t.LinkId].OriginalUrl, t.Clicks))
                .ToList();
        }

        return new LinkStats(
            days,
            totalClicks,
            daily.Sum(d => d.Clicks),
            unique,
            clicksToday,
            daily,
            await Top(c => c.Source),
            await Top(c => c.Device),
            await Top(c => c.Country),
            await Top(c => c.City),
            await Top(c => c.Browser),
            await Top(c => c.Os),
            topLinks,
            prevClicks,
            prevUnique,
            clicksYesterday);
    }

    public async Task<string> ExportCsvAsync(Link link, int days, CancellationToken ct)
    {
        var from = links.StartOfToday().AddDays(-(days - 1));
        var rows = await db.ClickEvents.AsNoTracking()
            .Where(c => c.LinkId == link.Id && c.OccurredAt >= from)
            .OrderBy(c => c.OccurredAt)
            .Take(100_000)
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.Append('﻿'); // BOM so Excel opens Vietnamese text correctly
        sb.AppendLine("thoi_gian,nguon,trang_gioi_thieu,thiet_bi,trinh_duyet,he_dieu_hanh,quoc_gia,thanh_pho");
        foreach (var c in rows)
        {
            var local = TimeZoneInfo.ConvertTime(c.OccurredAt, links.Zone);
            sb.AppendJoin(',',
                local.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                Csv(c.Source), Csv(c.ReferrerHost), Csv(c.Device), Csv(c.Browser), Csv(c.Os), Csv(c.Country), Csv(c.City));
            sb.AppendLine();
        }
        return sb.ToString();
    }

    private static string Csv(string? v)
    {
        if (string.IsNullOrEmpty(v)) return string.Empty;
        // Neutralise spreadsheet formula injection, then quote.
        if (v[0] is '=' or '+' or '-' or '@' or '\t' or '\r') v = "'" + v;
        return v.IndexOfAny([',', '"', '\n', '\r']) >= 0 ? $"\"{v.Replace("\"", "\"\"")}\"" : v;
    }
}

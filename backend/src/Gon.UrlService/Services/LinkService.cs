using Gon.ServiceDefaults;
using Gon.UrlService.Contracts;
using Gon.UrlService.Data;
using Gon.UrlService.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Gon.UrlService.Services;

public sealed record Caller(Guid? UserId, string Plan, string? Ip)
{
    public bool IsPro => Plan == Plans.Pro;
}

/// <summary>Business errors surfaced to clients as ProblemDetails.</summary>
public sealed class LinkException(int status, string code, string message, string? field = null) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public string? Field { get; } = field;
}

public sealed class LinkService(
    UrlDbContext db,
    LinkCache cache,
    SafeBrowsingClient safeBrowsing,
    BlockList blockList,
    IOptions<ShortLinkOptions> options,
    TimeProvider clock)
{
    private static readonly PasswordHasher<Link> Hasher = new();
    private readonly ShortLinkOptions _o = options.Value;

    public TimeZoneInfo Zone => TimeZoneInfo.FindSystemTimeZoneById(_o.TimeZone);

    public DateTimeOffset StartOfToday()
    {
        var local = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Zone);
        return new DateTimeOffset(local.Date, local.Offset).ToUniversalTime();
    }

    public DateTimeOffset StartOfMonth()
    {
        var local = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Zone);
        return new DateTimeOffset(new DateTime(local.Year, local.Month, 1), local.Offset).ToUniversalTime();
    }

    public string StatusOf(Link l)
    {
        var now = clock.GetUtcNow();
        if (l.DisabledAt is not null) return "disabled";
        if (l.ExpiresAt is { } e && e <= now) return "expired";
        if (l.MaxClicks is { } max && l.Uses >= max) return "expired"; // click limit used up
        if (l.ExpiresAt is { } s && s <= now.AddDays(_o.ExpiringSoonDays)) return "expiring";
        return "active";
    }

    public LinkDto ToDto(Link l) => new(
        l.Id, l.Code, $"{_o.ShortBaseUrl.TrimEnd('/')}/{l.Code}", l.OriginalUrl, l.Title, l.IsCustomAlias,
        l.PasswordHash is not null, l.CreatedAt, l.UpdatedAt, l.ExpiresAt, l.Clicks, l.LastClickedAt, StatusOf(l),
        l.OpenInApp, l.TrackPixels, AppLinks.AppName(l.OriginalUrl), l.Tags, l.MaxClicks, l.Uses,
        l.Targets.Select(t => new LinkTargetDto(t.Kind, t.Value, t.Url)).ToList());

    /// <summary>Tags, click limit and redirect rules: validated here, applied to the entity.</summary>
    private async Task ApplyExtrasAsync(Link link, string[]? tags, int? maxClicks, bool clearMaxClicks, List<LinkTargetDto>? targets, CancellationToken ct)
    {
        if (tags is not null)
        {
            var (normalized, error) = LinkRules.NormalizeTags(tags);
            if (error is not null) throw new LinkException(400, "invalid_tags", error, "tags");
            link.Tags = normalized;
        }
        if (clearMaxClicks)
        {
            link.MaxClicks = null;
        }
        else if (maxClicks is not null)
        {
            if (LinkRules.ValidateMaxClicks(maxClicks) is { } error) throw new LinkException(400, "invalid_max_clicks", error, "maxClicks");
            if (maxClicks != link.MaxClicks) link.Uses = 0; // a new limit starts counting again
            link.MaxClicks = maxClicks;
        }
        if (targets is not null)
        {
            var rules = new List<LinkTarget>();
            foreach (var t in targets)
            {
                var kind = t.Kind.Trim().ToLowerInvariant();
                var value = kind == "country" ? t.Value.Trim().ToUpperInvariant() : t.Value.Trim().ToLowerInvariant();
                var (url, urlError) = UrlRules.Normalize(t.Url, _o.OwnHosts);
                if (urlError is not null) throw new LinkException(400, "invalid_target", $"Quy tắc {rules.Count + 1}: {urlError}", "targets");
                if (await blockList.IsBlockedAsync(url!, ct) || await safeBrowsing.IsUnsafeAsync(url!, ct))
                    throw new LinkException(422, "unsafe_url", $"Quy tắc {rules.Count + 1}: đường dẫn bị chặn hoặc không an toàn.", "targets");
                rules.Add(new LinkTarget { Kind = kind, Value = value, Url = url! });
            }
            if (LinkRules.ValidateTargets(rules) is { } error) throw new LinkException(400, "invalid_target", error, "targets");
            link.Targets = rules;
        }
    }

    public async Task<AliasAvailability> CheckAliasAsync(string alias, CancellationToken ct)
    {
        var normalized = AliasRules.Normalize(alias);
        var error = AliasRules.Validate(normalized);
        if (error is not null)
        {
            return new AliasAvailability(normalized, false, error);
        }
        var taken = await db.Links.AnyAsync(l => l.Code == normalized, ct);
        return new AliasAvailability(normalized, !taken, taken ? "Alias này đã có người dùng." : null);
    }

    public async Task<Link> CreateAsync(CreateLinkRequest req, Caller caller, CancellationToken ct)
    {
        var (url, urlError) = UrlRules.Normalize(req.Url, _o.OwnHosts);
        if (urlError is not null)
        {
            throw new LinkException(400, "invalid_url", urlError, "url");
        }

        var now = clock.GetUtcNow();
        if (caller.UserId is null && (!string.IsNullOrEmpty(req.Alias) || req.ExpiresAt is not null || !string.IsNullOrEmpty(req.Password)
            || req.Tags is { Length: > 0 } || req.MaxClicks is not null || req.Targets is { Count: > 0 }))
        {
            throw new LinkException(401, "login_required", "Đăng nhập để dùng alias, hạn dùng, mật khẩu, thẻ, giới hạn lượt nhấp và quy tắc chuyển hướng.");
        }
        if (!caller.IsPro && (req.ExpiresAt is not null || !string.IsNullOrEmpty(req.Password)))
        {
            throw new LinkException(403, "plan_required", "Hạn dùng và mật khẩu link là tính năng của gói Pro.");
        }
        if (req.ExpiresAt is { } exp && exp <= now.AddMinutes(1))
        {
            throw new LinkException(400, "invalid_expiry", "Thời hạn phải ở tương lai.", "expiresAt");
        }

        if (caller.UserId is { } uid && !caller.IsPro)
        {
            var created = await db.Links.CountAsync(l => l.UserId == uid && l.CreatedAt >= StartOfMonth(), ct);
            if (created >= Plans.FreeMonthlyLinkLimit)
            {
                throw new LinkException(403, "quota_exceeded",
                    $"Bạn đã dùng hết {Plans.FreeMonthlyLinkLimit} link của gói Miễn phí trong tháng này. Nâng cấp Pro để tạo không giới hạn.");
            }
        }

        if (await blockList.IsBlockedAsync(url!, ct))
        {
            throw new LinkException(422, "blocked_domain", "Tên miền này đã bị chặn trên Gọn vì vi phạm chính sách.", "url");
        }
        if (await safeBrowsing.IsUnsafeAsync(url!, ct))
        {
            throw new LinkException(422, "unsafe_url", "Đường dẫn này bị Google Safe Browsing đánh dấu là không an toàn.", "url");
        }

        var link = new Link
        {
            OriginalUrl = url!,
            Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim(),
            UserId = caller.UserId,
            CreatedAt = now,
            UpdatedAt = now,
            ExpiresAt = req.ExpiresAt?.ToUniversalTime(),
            PasswordHash = string.IsNullOrEmpty(req.Password) ? null : Hasher.HashPassword(null!, req.Password),
            CreatedByIp = caller.Ip,
            OpenInApp = req.OpenInApp ?? true,
            TrackPixels = caller.UserId is not null && (req.TrackPixels ?? false),
        };
        await ApplyExtrasAsync(link, req.Tags, req.MaxClicks, false, req.Targets, ct);

        if (!string.IsNullOrWhiteSpace(req.Alias))
        {
            var availability = await CheckAliasAsync(req.Alias, ct);
            if (!availability.Available)
            {
                throw new LinkException(409, "alias_unavailable", availability.Reason!, "alias");
            }
            link.Code = availability.Alias;
            link.IsCustomAlias = true;
            await SaveNewAsync(link, ct);
            return link;
        }

        for (var attempt = 0; ; attempt++)
        {
            link.Code = CodeGenerator.Next(attempt < 3 ? CodeGenerator.DefaultLength : CodeGenerator.DefaultLength + 1);
            try
            {
                await SaveNewAsync(link, ct);
                return link;
            }
            catch (LinkException ex) when (ex.Code == "alias_unavailable" && attempt < 5)
            {
                db.Entry(link).State = EntityState.Detached;
            }
        }
    }

    private async Task SaveNewAsync(Link link, CancellationToken ct)
    {
        db.Links.Add(link);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            db.Entry(link).State = EntityState.Detached;
            throw new LinkException(409, "alias_unavailable", "Alias này đã có người dùng.", "alias");
        }
        await cache.InvalidateAsync(link.Code);
        GonMetrics.LinksCreated.Add(1);
    }

    public async Task<Link> UpdateAsync(Guid id, UpdateLinkRequest req, Caller caller, CancellationToken ct)
    {
        var link = await FindOwnedAsync(id, caller, ct);
        var oldCode = link.Code;
        var now = clock.GetUtcNow();

        if (req.Url is not null)
        {
            var (url, error) = UrlRules.Normalize(req.Url, _o.OwnHosts);
            if (error is not null)
            {
                throw new LinkException(400, "invalid_url", error, "url");
            }
            if (url != link.OriginalUrl && await blockList.IsBlockedAsync(url!, ct))
            {
                throw new LinkException(422, "blocked_domain", "Tên miền này đã bị chặn trên Gọn vì vi phạm chính sách.", "url");
            }
            if (url != link.OriginalUrl && await safeBrowsing.IsUnsafeAsync(url!, ct))
            {
                throw new LinkException(422, "unsafe_url", "Đường dẫn này bị Google Safe Browsing đánh dấu là không an toàn.", "url");
            }
            link.OriginalUrl = url!;
        }

        if (req.Title is not null)
        {
            link.Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim();
        }
        if (req.OpenInApp is { } openInApp)
        {
            link.OpenInApp = openInApp;
        }
        if (req.TrackPixels is { } trackPixels)
        {
            link.TrackPixels = trackPixels;
        }
        await ApplyExtrasAsync(link, req.Tags, req.MaxClicks, req.ClearMaxClicks, req.Targets, ct);

        if (req.ExpiresAt is not null || !string.IsNullOrEmpty(req.Password))
        {
            if (!caller.IsPro)
            {
                throw new LinkException(403, "plan_required", "Hạn dùng và mật khẩu link là tính năng của gói Pro.");
            }
        }
        if (req.ClearExpiry)
        {
            link.ExpiresAt = null;
        }
        else if (req.ExpiresAt is { } exp)
        {
            if (exp <= now.AddMinutes(1))
            {
                throw new LinkException(400, "invalid_expiry", "Thời hạn phải ở tương lai.", "expiresAt");
            }
            link.ExpiresAt = exp.ToUniversalTime();
        }
        if (req.RemovePassword)
        {
            link.PasswordHash = null;
        }
        else if (!string.IsNullOrEmpty(req.Password))
        {
            link.PasswordHash = Hasher.HashPassword(link, req.Password);
        }

        if (!string.IsNullOrWhiteSpace(req.Alias) && AliasRules.Normalize(req.Alias) != link.Code)
        {
            var availability = await CheckAliasAsync(req.Alias, ct);
            if (!availability.Available)
            {
                throw new LinkException(409, "alias_unavailable", availability.Reason!, "alias");
            }
            link.Code = availability.Alias;
            link.IsCustomAlias = true;
        }

        link.UpdatedAt = now;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new LinkException(409, "alias_unavailable", "Alias này đã có người dùng.", "alias");
        }
        await cache.InvalidateAsync(oldCode, link.Code);
        return link;
    }

    public async Task DeleteAsync(Guid id, Caller caller, CancellationToken ct)
    {
        var link = await FindOwnedAsync(id, caller, ct);
        db.Links.Remove(link);
        await db.SaveChangesAsync(ct);
        await cache.InvalidateAsync(link.Code);
    }

    public async Task<Link> FindOwnedAsync(Guid id, Caller caller, CancellationToken ct)
    {
        var link = await db.Links.SingleOrDefaultAsync(l => l.Id == id && l.UserId == caller.UserId, ct);
        return link ?? throw new LinkException(404, "not_found", "Không tìm thấy link.");
    }

    public static bool VerifyPassword(Link link, string password) =>
        link.PasswordHash is not null
        && Hasher.VerifyHashedPassword(link, link.PasswordHash, password) != PasswordVerificationResult.Failed;
}

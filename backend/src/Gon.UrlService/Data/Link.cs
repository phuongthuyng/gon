namespace Gon.UrlService.Data;

public sealed class Link
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Code { get; set; } = string.Empty;
    public bool IsCustomAlias { get; set; }
    public string OriginalUrl { get; set; } = string.Empty;
    public string? Title { get; set; }
    public Guid? UserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? ExpiresAt { get; set; }
    public string? PasswordHash { get; set; }
    public long Clicks { get; set; }
    public DateTimeOffset? LastClickedAt { get; set; }
    public DateTimeOffset? DisabledAt { get; set; }
    public string? DisabledReason { get; set; }
    public string? CreatedByIp { get; set; }
    /// <summary>On phones, open the matching app (Shopee, TikTok, YouTube…) instead of the browser when possible.</summary>
    public bool OpenInApp { get; set; } = true;
    /// <summary>Fire the owner's Facebook / TikTok pixels on a short interstitial before redirecting.</summary>
    public bool TrackPixels { get; set; }
    /// <summary>When the "expires in 3 days" email was sent, so it is sent once.</summary>
    public DateTimeOffset? ExpiryWarnedAt { get; set; }

    /// <summary>Labels the owner uses to group links (like folders, but a link can have several).</summary>
    public string[] Tags { get; set; } = [];

    /// <summary>Stop redirecting after this many visits (1 = a one-time link). Null means no limit.</summary>
    public int? MaxClicks { get; set; }

    /// <summary>Visits counted against <see cref="MaxClicks"/>, incremented atomically on the redirect itself.</summary>
    public int Uses { get; set; }

    /// <summary>Send some visitors elsewhere: first matching rule wins, otherwise <see cref="OriginalUrl"/>.</summary>
    public List<LinkTarget> Targets { get; set; } = [];

    public List<ClickEvent> ClickEvents { get; set; } = [];
}

public sealed class ClickEvent
{
    public long Id { get; set; }
    public Guid LinkId { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
    /// <summary>Salted SHA-256 of IP + user agent: counts unique visitors without storing personal data.</summary>
    public string VisitorHash { get; set; } = string.Empty;
    public string Source { get; set; } = "Direct";
    public string? ReferrerHost { get; set; }
    public string Device { get; set; } = "desktop";
    public string? Browser { get; set; }
    public string? Os { get; set; }
    public string? Country { get; set; }
    public string? City { get; set; }

    /// <summary>Redis Stream entry id for clicks that came through the durable queue; unique, so retries never double-count.</summary>
    public string? StreamId { get; set; }
}

public enum ReportStatus
{
    Open = 0,
    Actioned = 1,
    Dismissed = 2,
}

public sealed class AbuseReport
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Code { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string? Details { get; set; }
    public string? ReporterEmail { get; set; }
    public string? ReporterIp { get; set; }
    public ReportStatus Status { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>
/// Per-user settings owned by the URL service, plus the contact details last seen in the user's access token
/// (so background jobs can email reports without calling the auth service).
/// </summary>
public sealed class UserProfile
{
    public Guid UserId { get; set; }
    public string? Email { get; set; }
    public string? DisplayName { get; set; }
    public string Locale { get; set; } = "vi";
    public bool EmailVerified { get; set; }
    public bool WeeklyReport { get; set; } = true;
    public string? FacebookPixelId { get; set; }
    public string? TikTokPixelId { get; set; }
    public string? WebhookUrl { get; set; }
    public string? WebhookSecret { get; set; }
    public DateTimeOffset? WeeklyReportSentAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

/// <summary>A "link in bio" page: gon-link.tech/@handle.</summary>
public sealed class BioPage
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }
    public string Handle { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Bio { get; set; }
    public string? AvatarUrl { get; set; }
    public string Theme { get; set; } = "brand";
    public bool Published { get; set; } = true;
    public long Views { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public List<BioItem> Items { get; set; } = [];
}

public sealed class BioItem
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid PageId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Emoji { get; set; }
    public int Position { get; set; }
    public bool Enabled { get; set; } = true;
    public long Clicks { get; set; }
}

/// <summary>Destinations that may never be shortened (phishing, malware…), matched on the host and its subdomains.</summary>
public sealed class BlockedDomain
{
    public string Domain { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>Personal API key. Only a SHA-256 hash is stored; the full key is shown once.</summary>
public sealed class ApiKey
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Prefix { get; set; } = string.Empty;
    public string KeyHash { get; set; } = string.Empty;
    public string Plan { get; set; } = "free";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? LastUsedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}

/// <summary>A redirect rule: Kind "os" (ios, android, windows, macos) or "country" (ISO code such as VN).</summary>
public sealed class LinkTarget
{
    public string Kind { get; set; } = "os";
    public string Value { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
}

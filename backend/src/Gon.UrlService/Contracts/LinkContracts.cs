using FluentValidation;

namespace Gon.UrlService.Contracts;

public sealed record CreateLinkRequest(string Url, string? Title, string? Alias, DateTimeOffset? ExpiresAt, string? Password, string? TurnstileToken,
    bool? OpenInApp = null, bool? TrackPixels = null, string[]? Tags = null, int? MaxClicks = null, List<LinkTargetDto>? Targets = null);

/// <summary>Redirect rule: Kind "os" (ios, android, windows, macos) or "country" (ISO code such as VN).</summary>
public sealed record LinkTargetDto(string Kind, string Value, string Url);

public sealed record TagCount(string Tag, int Count);

public sealed record UpdateLinkRequest(
    string? Url,
    string? Title,
    string? Alias,
    DateTimeOffset? ExpiresAt,
    bool ClearExpiry,
    string? Password,
    bool RemovePassword,
    bool? OpenInApp = null,
    bool? TrackPixels = null,
    string[]? Tags = null,
    int? MaxClicks = null,
    bool ClearMaxClicks = false,
    List<LinkTargetDto>? Targets = null);

public sealed record LinkDto(
    Guid Id,
    string Code,
    string ShortUrl,
    string OriginalUrl,
    string? Title,
    bool IsCustomAlias,
    bool HasPassword,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? ExpiresAt,
    long Clicks,
    DateTimeOffset? LastClickedAt,
    string Status,
    bool OpenInApp = true,
    bool TrackPixels = false,
    string? AppName = null,
    string[]? Tags = null,
    int? MaxClicks = null,
    int Uses = 0,
    List<LinkTargetDto>? Targets = null);

/// <summary>Settings the URL service keeps per user (pixels, webhook, report emails).</summary>
public sealed record UserSettingsDto(string? FacebookPixelId, string? TikTokPixelId, bool WeeklyReport, string? WebhookUrl, bool HasWebhookSecret);

public sealed record UpdateUserSettingsRequest(string? FacebookPixelId, string? TikTokPixelId, bool? WeeklyReport, string? WebhookUrl);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);

/// <summary>Dashboard KPIs. The *Prev / Yesterday values let clients show "+12,4% so với 30 ngày trước".</summary>
public sealed record LinkSummary(
    int TotalLinks,
    long TotalClicks,
    int ClicksToday,
    int ActiveLinks,
    int CreatedThisMonth,
    int? MonthlyLimit,
    string Plan,
    int ClicksLast30Days = 0,
    int ClicksPrev30Days = 0,
    int ClicksYesterday = 0,
    int CreatedLast7Days = 0,
    StatusCounts? Counts = null);

/// <summary>Number of links per dashboard filter tab.</summary>
public sealed record StatusCounts(int All, int Active, int Expiring, int Expired);

public sealed record AliasAvailability(string Alias, bool Available, string? Reason);

public sealed record UnlockRequest(string Password);
public sealed record UnlockResponse(string Url);
/// <summary>What a visitor may know about a link before opening it. Url is withheld for password and limited links.</summary>
public sealed record LinkPreview(string Code, bool RequiresPassword, string Status, string? Host, string? Url = null, string? Title = null,
    DateTimeOffset? CreatedAt = null, bool Limited = false, bool Targeted = false, string? AppName = null);

public sealed record ReportRequest(string Code, string Reason, string? Details, string? Email, string? TurnstileToken);

public sealed record DailyPoint(DateOnly Date, int Clicks, int Visitors);
public sealed record Breakdown(string Key, int Clicks);
public sealed record TopLink(Guid Id, string Code, string? Title, string OriginalUrl, int Clicks);

public sealed record LinkStats(
    int Days,
    long TotalClicks,
    int ClicksInRange,
    int UniqueVisitors,
    int ClicksToday,
    IReadOnlyList<DailyPoint> Daily,
    IReadOnlyList<Breakdown> Sources,
    IReadOnlyList<Breakdown> Devices,
    IReadOnlyList<Breakdown> Countries,
    IReadOnlyList<Breakdown> Cities,
    IReadOnlyList<Breakdown> Browsers,
    IReadOnlyList<Breakdown> OperatingSystems,
    IReadOnlyList<TopLink>? TopLinks = null,
    int PrevClicksInRange = 0,
    int PrevUniqueVisitors = 0,
    int ClicksYesterday = 0);

internal sealed class CreateLinkValidator : AbstractValidator<CreateLinkRequest>
{
    public CreateLinkValidator()
    {
        RuleFor(x => x.Url).NotEmpty().WithMessage("Vui lòng nhập đường dẫn.");
        RuleFor(x => x.Title).MaximumLength(200).WithMessage("Tiêu đề tối đa 200 ký tự.");
        RuleFor(x => x.Alias).MaximumLength(50).WithMessage("Alias tối đa 50 ký tự.");
        RuleFor(x => x.Password).MinimumLength(4).MaximumLength(100).When(x => !string.IsNullOrEmpty(x.Password))
            .WithMessage("Mật khẩu link cần từ 4 đến 100 ký tự.");
    }
}

internal sealed class UpdateLinkValidator : AbstractValidator<UpdateLinkRequest>
{
    public UpdateLinkValidator()
    {
        RuleFor(x => x.Title).MaximumLength(200).WithMessage("Tiêu đề tối đa 200 ký tự.");
        RuleFor(x => x.Alias).MaximumLength(50).WithMessage("Alias tối đa 50 ký tự.");
        RuleFor(x => x.Password).MinimumLength(4).MaximumLength(100).When(x => !string.IsNullOrEmpty(x.Password))
            .WithMessage("Mật khẩu link cần từ 4 đến 100 ký tự.");
    }
}

internal sealed class ReportValidator : AbstractValidator<ReportRequest>
{
    public static readonly string[] Reasons = ["phishing", "malware", "spam", "scam", "illegal", "other"];

    public ReportValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(64);
        RuleFor(x => x.Reason).Must(r => Reasons.Contains(r)).WithMessage("Lý do không hợp lệ.");
        RuleFor(x => x.Details).MaximumLength(1000);
        RuleFor(x => x.Email).EmailAddress().When(x => !string.IsNullOrEmpty(x.Email)).WithMessage("Email không hợp lệ.");
    }
}

public sealed record BulkRow(string Url, string? Title, string? Alias);
public sealed record BulkCreateRequest(List<BulkRow> Rows, bool? OpenInApp = null, bool? TrackPixels = null);
public sealed record BulkRowResult(int Row, string Url, LinkDto? Link, string? Code, string? Error);
public sealed record BulkCreateResponse(int Created, int Failed, List<BulkRowResult> Results);

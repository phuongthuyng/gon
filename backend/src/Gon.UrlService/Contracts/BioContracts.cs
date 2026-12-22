namespace Gon.UrlService.Contracts;

public sealed record BioItemDto(Guid Id, string Title, string Url, string? Emoji, bool Enabled, long Clicks, string? AppName);

public sealed record BioPageDto(
    Guid Id, string Handle, string Url, string Title, string? Bio, string? AvatarUrl, string Theme, bool Published, long Views,
    IReadOnlyList<BioItemDto> Items);

public sealed record SaveBioItem(Guid? Id, string Title, string Url, string? Emoji, bool Enabled = true);

public sealed record SaveBioPageRequest(
    string Handle, string Title, string? Bio, string? AvatarUrl, string Theme, bool Published, IReadOnlyList<SaveBioItem> Items);

public sealed record PublicBioItem(Guid Id, string Title, string? Emoji, string Host);

public sealed record PublicBioPage(string Handle, string Title, string? Bio, string? AvatarUrl, string Theme, IReadOnlyList<PublicBioItem> Items);

public sealed record HandleAvailability(string Handle, bool Available, string? Reason);

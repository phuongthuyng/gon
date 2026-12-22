using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Gon.AuthService.Data;
using Gon.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Gon.AuthService.Services;

public sealed record IssuedTokens(string AccessToken, DateTimeOffset AccessTokenExpiresAt, string RefreshToken, DateTimeOffset RefreshTokenExpiresAt);

public sealed class TokenService(AuthDbContext db, IOptions<JwtOptions> options, TimeProvider clock, AdminList admins)
{
    private readonly JwtOptions _jwt = options.Value;

    public string CreateAccessToken(AppUser user, out DateTimeOffset expiresAt)
    {
        var now = clock.GetUtcNow();
        expiresAt = now.AddMinutes(_jwt.AccessTokenMinutes);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(JwtRegisteredClaimNames.Name, user.DisplayName),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new(GonClaims.Plan, user.EffectivePlan(now)),
            new(GonClaims.EmailVerified, user.EmailConfirmed ? "true" : "false"),
            new(GonClaims.Locale, user.Locale),
        };
        // Only a verified address counts: otherwise anyone could register the admin email first.
        if (user.EmailConfirmed && admins.IsAdmin(user.Email))
        {
            claims.Add(new Claim(GonClaims.Role, GonClaims.AdminRole));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.SigningKey));
        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expiresAt.UtcDateTime,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public async Task<IssuedTokens> IssueAsync(AppUser user, string? ip, string? userAgent, Guid? familyId = null, CancellationToken ct = default)
    {
        var access = CreateAccessToken(user, out var accessExpires);
        var (raw, entity) = NewRefreshToken(user.Id, familyId ?? Guid.NewGuid(), ip, userAgent);
        db.RefreshTokens.Add(entity);
        await db.SaveChangesAsync(ct);
        return new IssuedTokens(access, accessExpires, raw, entity.ExpiresAt);
    }

    /// <summary>Rotates a refresh token. Returns null when the token is unknown, expired or revoked.
    /// Presenting an already-rotated token is treated as theft and revokes the whole token family.</summary>
    public async Task<(AppUser User, IssuedTokens Tokens)?> RotateAsync(string rawToken, string? ip, string? userAgent, CancellationToken ct = default)
    {
        var hash = Hash(rawToken);
        var existing = await db.RefreshTokens.Include(t => t.User).SingleOrDefaultAsync(t => t.TokenHash == hash, ct);
        var now = clock.GetUtcNow();
        if (existing?.User is null)
        {
            return null;
        }

        if (!existing.IsActive(now))
        {
            if (existing.ReplacedByHash is not null)
            {
                await RevokeFamilyAsync(existing.UserId, existing.FamilyId, ct);
            }
            return null;
        }

        var (raw, next) = NewRefreshToken(existing.UserId, existing.FamilyId, ip, userAgent);
        existing.RevokedAt = now;
        existing.ReplacedByHash = next.TokenHash;
        db.RefreshTokens.Add(next);
        await db.SaveChangesAsync(ct);

        var access = CreateAccessToken(existing.User, out var accessExpires);
        return (existing.User, new IssuedTokens(access, accessExpires, raw, next.ExpiresAt));
    }

    public async Task RevokeAsync(string rawToken, CancellationToken ct = default)
    {
        var hash = Hash(rawToken);
        var token = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (token is not null)
        {
            await RevokeFamilyAsync(token.UserId, token.FamilyId, ct);
        }
    }

    public Task RevokeAllAsync(Guid userId, CancellationToken ct = default) =>
        db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, clock.GetUtcNow()), ct);

    private Task RevokeFamilyAsync(Guid userId, Guid familyId, CancellationToken ct) =>
        db.RefreshTokens.Where(t => t.UserId == userId && t.FamilyId == familyId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, clock.GetUtcNow()), ct);

    private (string Raw, RefreshToken Entity) NewRefreshToken(Guid userId, Guid familyId, string? ip, string? userAgent)
    {
        var raw = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(48));
        var entity = new RefreshToken
        {
            UserId = userId,
            FamilyId = familyId,
            TokenHash = Hash(raw),
            CreatedAt = clock.GetUtcNow(),
            ExpiresAt = clock.GetUtcNow().AddDays(_jwt.RefreshTokenDays),
            CreatedByIp = ip,
            UserAgent = userAgent is { Length: > 300 } ? userAgent[..300] : userAgent,
        };
        return (raw, entity);
    }

    public static string Hash(string raw) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}

using System.Security.Claims;
using System.Text;
using Gon.AuthService.Data;
using Gon.AuthService.Services;
using Gon.ServiceDefaults;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Gon.AuthService.Endpoints;

public sealed record TwoFactorStatus(bool Enabled, int RecoveryCodesLeft);
public sealed record TwoFactorSetup(string SharedKey, string OtpauthUri);
public sealed record TwoFactorCodeRequest(string Code);
public sealed record DisableTwoFactorRequest(string? Password, string? Code);
public sealed record RecoveryCodes(string[] Codes);
public sealed record TwoFactorChallenge(bool TwoFactorRequired, string Challenge);
public sealed record TwoFactorLoginRequest(string Challenge, string? Code, string? RecoveryCode);
public sealed record SessionDto(Guid Id, string Device, string? Ip, DateTimeOffset SignedInAt, DateTimeOffset LastActiveAt, bool Current);

/// <summary>
/// Two-step sign-in with an authenticator app (TOTP, RFC 6238) plus one-time recovery codes,
/// and the list of signed-in devices (one per refresh-token family) with remote sign-out.
/// </summary>
public static class SecurityEndpoints
{
    private const string ChallengePurpose = "Gon.TwoFactorChallenge";
    private const string Issuer = "Gọn";

    public static void MapSecurityEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/v1/auth").WithTags("Auth");
        auth.MapPost("/login/2fa", CompleteLogin).RequireRateLimiting(AuthEndpoints.StrictPolicy);

        var me = auth.MapGroup("/me").RequireAuthorization();
        me.MapGet("/2fa", async (ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var user = await FindAsync(users, p);
            return user is null ? Results.Unauthorized() : Results.Ok(new TwoFactorStatus(user.TwoFactorEnabled, await users.CountRecoveryCodesAsync(user)));
        });

        // A fresh secret each time setup starts; it only takes effect once a code from it is confirmed.
        me.MapPost("/2fa/setup", async (ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var user = await FindAsync(users, p);
            if (user is null) return Results.Unauthorized();
            if (user.TwoFactorEnabled) return Errors.Conflict("already_enabled", "Xác thực 2 lớp đang bật.");
            await users.ResetAuthenticatorKeyAsync(user);
            var key = (await users.GetAuthenticatorKeyAsync(user))!;
            var label = Uri.EscapeDataString($"{Issuer}:{user.Email}");
            return Results.Ok(new TwoFactorSetup(Group(key), $"otpauth://totp/{label}?secret={key}&issuer={Uri.EscapeDataString(Issuer)}&digits=6"));
        }).RequireRateLimiting(AuthEndpoints.StrictPolicy);

        me.MapPost("/2fa/enable", async (TwoFactorCodeRequest req, ClaimsPrincipal p, UserManager<AppUser> users, ILoggerFactory lf) =>
        {
            var user = await FindAsync(users, p);
            if (user is null) return Results.Unauthorized();
            if (!await users.VerifyTwoFactorTokenAsync(user, users.Options.Tokens.AuthenticatorTokenProvider, Clean(req.Code)))
                return Errors.BadRequest("invalid_code", "Mã không đúng. Kiểm tra giờ trên điện thoại và thử mã mới.");
            await users.SetTwoFactorEnabledAsync(user, true);
            var codes = await users.GenerateNewTwoFactorRecoveryCodesAsync(user, 10);
            lf.CreateLogger("Security").LogInformation("2FA enabled for {User}", user.Id);
            return Results.Ok(new RecoveryCodes(codes!.ToArray()));
        }).RequireRateLimiting(AuthEndpoints.StrictPolicy);

        me.MapPost("/2fa/disable", async (DisableTwoFactorRequest req, ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var user = await FindAsync(users, p);
            if (user is null) return Results.Unauthorized();
            var ok = (!string.IsNullOrEmpty(req.Password) && user.PasswordHash is not null && await users.CheckPasswordAsync(user, req.Password))
                     || (!string.IsNullOrEmpty(req.Code) && await users.VerifyTwoFactorTokenAsync(user, users.Options.Tokens.AuthenticatorTokenProvider, Clean(req.Code)));
            if (!ok) return Errors.BadRequest("invalid_code", "Mật khẩu hoặc mã xác thực không đúng.");
            await users.SetTwoFactorEnabledAsync(user, false);
            await users.ResetAuthenticatorKeyAsync(user);
            return Results.NoContent();
        }).RequireRateLimiting(AuthEndpoints.StrictPolicy);

        me.MapPost("/2fa/recovery-codes", async (TwoFactorCodeRequest req, ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var user = await FindAsync(users, p);
            if (user is null) return Results.Unauthorized();
            if (!user.TwoFactorEnabled) return Errors.BadRequest("not_enabled", "Hãy bật xác thực 2 lớp trước.");
            if (!await users.VerifyTwoFactorTokenAsync(user, users.Options.Tokens.AuthenticatorTokenProvider, Clean(req.Code)))
                return Errors.BadRequest("invalid_code", "Mã không đúng.");
            return Results.Ok(new RecoveryCodes((await users.GenerateNewTwoFactorRecoveryCodesAsync(user, 10))!.ToArray()));
        }).RequireRateLimiting(AuthEndpoints.StrictPolicy);

        me.MapGet("/sessions", async (ClaimsPrincipal p, HttpContext ctx, AuthDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            if (p.GetUserId() is not { } uid) return Results.Unauthorized();
            var now = clock.GetUtcNow();
            var tokens = await db.RefreshTokens.AsNoTracking().Where(t => t.UserId == uid).ToListAsync(ct);
            var current = AuthEndpoints.CurrentRefreshHash(ctx) is { } h ? tokens.FirstOrDefault(t => t.TokenHash == h)?.FamilyId : null;
            var sessions = tokens.GroupBy(t => t.FamilyId)
                .Select(g => (Latest: g.MaxBy(t => t.CreatedAt)!, First: g.Min(t => t.CreatedAt)))
                .Where(x => x.Latest.IsActive(now))
                .OrderByDescending(x => x.Latest.CreatedAt)
                .Select(x => new SessionDto(x.Latest.FamilyId, DescribeDevice(x.Latest.UserAgent), MaskIp(x.Latest.CreatedByIp), x.First, x.Latest.CreatedAt,
                    x.Latest.FamilyId == current))
                .ToList();
            return Results.Ok(sessions);
        });

        me.MapDelete("/sessions/{id:guid}", async (Guid id, ClaimsPrincipal p, AuthDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            if (p.GetUserId() is not { } uid) return Results.Unauthorized();
            await db.RefreshTokens.Where(t => t.UserId == uid && t.FamilyId == id && t.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, clock.GetUtcNow()), ct);
            return Results.NoContent();
        });
    }

    /// <summary>Called after the first factor (password or Google) succeeded for a user with 2FA on.</summary>
    internal static IResult Challenge(AppUser user, bool remember, IDataProtectionProvider dp)
    {
        var protector = dp.CreateProtector(ChallengePurpose).ToTimeLimitedDataProtector();
        var token = protector.Protect($"{user.Id}|{remember}|{user.SecurityStamp}", TimeSpan.FromMinutes(5));
        GonMetrics.SignIns.Add(1, new KeyValuePair<string, object?>("result", "two_factor"));
        return Results.Ok(new TwoFactorChallenge(true, token));
    }

    private static async Task<IResult> CompleteLogin(TwoFactorLoginRequest req, HttpContext ctx, UserManager<AppUser> users,
        TokenService tokens, IDataProtectionProvider dp, TimeProvider clock)
    {
        string[] parts;
        try
        {
            parts = dp.CreateProtector(ChallengePurpose).ToTimeLimitedDataProtector().Unprotect(req.Challenge).Split('|');
        }
        catch (Exception)
        {
            return Errors.Unauthorized("challenge_expired", "Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.");
        }
        var user = await users.FindByIdAsync(parts[0]);
        if (user is null || parts.Length != 3 || user.SecurityStamp != parts[2] || !user.TwoFactorEnabled)
            return Errors.Unauthorized("challenge_expired", "Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.");
        if (await users.IsLockedOutAsync(user))
            return Errors.TooMany("locked_out", "Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khoá 15 phút.");

        var ok = !string.IsNullOrWhiteSpace(req.RecoveryCode)
            ? (await users.RedeemTwoFactorRecoveryCodeAsync(user, req.RecoveryCode.Trim().Replace(" ", ""))).Succeeded
            : await users.VerifyTwoFactorTokenAsync(user, users.Options.Tokens.AuthenticatorTokenProvider, Clean(req.Code));
        if (!ok)
        {
            await users.AccessFailedAsync(user);
            return Errors.Unauthorized("invalid_code", "Mã xác thực không đúng.");
        }
        await users.ResetAccessFailedCountAsync(user);
        user.LastLoginAt = clock.GetUtcNow();
        await users.UpdateAsync(user);
        return await AuthEndpoints.SignedInAsync(ctx, user, tokens, clock, parts[1] == bool.TrueString);
    }

    private static string Clean(string? code) => (code ?? string.Empty).Replace(" ", "").Replace("-", "");

    private static string Group(string key)
    {
        var sb = new StringBuilder();
        for (var i = 0; i < key.Length; i += 4) sb.Append(key.AsSpan(i, Math.Min(4, key.Length - i))).Append(' ');
        return sb.ToString().TrimEnd().ToLowerInvariant();
    }

    private static Task<AppUser?> FindAsync(UserManager<AppUser> users, ClaimsPrincipal p) =>
        p.GetUserId() is { } id ? users.FindByIdAsync(id.ToString()) : Task.FromResult<AppUser?>(null);

    /// <summary>Enough of the address to recognise a network, not to identify a person.</summary>
    private static string? MaskIp(string? ip)
    {
        if (string.IsNullOrEmpty(ip)) return null;
        return ip.Contains('.') ? string.Join('.', ip.Split('.').Take(3)) + ".x" : string.Join(':', ip.Split(':').Take(3)) + ":…";
    }

    /// <summary>"Chrome · Windows", "Ứng dụng Gọn · Android", … from the user agent stored with the session.</summary>
    internal static string DescribeDevice(string? ua)
    {
        if (string.IsNullOrWhiteSpace(ua)) return "Thiết bị không rõ";
        var os = ua.Contains("iPhone") || ua.Contains("iPad") || ua.Contains("iOS") ? "iOS"
            : ua.Contains("Android") ? "Android"
            : ua.Contains("Windows") ? "Windows"
            : ua.Contains("Mac OS") || ua.Contains("Macintosh") ? "macOS"
            : ua.Contains("Linux") ? "Linux" : null;
        var app = ua.Contains("Expo") || ua.Contains("okhttp") || ua.Contains("CFNetwork") || ua.Contains("Darwin") ? "Ứng dụng Gọn"
            : ua.Contains("Edg/") ? "Edge"
            : ua.Contains("CocCoc") || ua.Contains("coc_coc") ? "Cốc Cốc"
            : ua.Contains("Firefox/") ? "Firefox"
            : ua.Contains("Chrome/") ? "Chrome"
            : ua.Contains("Safari/") ? "Safari" : "Trình duyệt";
        return os is null ? app : $"{app} · {os}";
    }
}

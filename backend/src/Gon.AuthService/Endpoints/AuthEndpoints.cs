using Microsoft.AspNetCore.DataProtection;
using System.Security.Claims;
using System.Text;
using Gon.AuthService.Contracts;
using Gon.AuthService.Data;
using Gon.AuthService.Services;
using Gon.ServiceDefaults;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

namespace Gon.AuthService.Endpoints;

public static class AuthEndpoints
{
    public const string RefreshCookie = "gon_rt";
    public const string StrictPolicy = "auth-strict";

    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/api/v1/auth").WithTags("Auth");

        auth.MapPost("/register", Register).Validate<RegisterRequest>().RequireRateLimiting(StrictPolicy);
        auth.MapPost("/login", Login).Validate<LoginRequest>().RequireRateLimiting(StrictPolicy);
        auth.MapPost("/google", GoogleLogin).RequireRateLimiting(StrictPolicy);
        auth.MapPost("/refresh", Refresh);
        auth.MapPost("/logout", Logout);
        auth.MapPost("/logout-all", LogoutAll).RequireAuthorization();
        auth.MapPost("/verify-email", VerifyEmail);
        auth.MapPost("/resend-verification", ResendVerification).RequireAuthorization().RequireRateLimiting(StrictPolicy);
        auth.MapPost("/forgot-password", ForgotPassword).Validate<ForgotPasswordRequest>().RequireRateLimiting(StrictPolicy);
        auth.MapPost("/reset-password", ResetPassword).Validate<ResetPasswordRequest>().RequireRateLimiting(StrictPolicy);
        auth.MapGet("/config", (IConfiguration config, PayOsClient payOs) => Results.Ok(new
        {
            googleClientId = config["Google:ClientId"],
            turnstileSiteKey = config["Turnstile:SiteKey"],
            billingEnabled = payOs.Enabled,
            emailEnabled = EmailProviders.Enabled(config),
        }));

        var me = auth.MapGroup("/me").RequireAuthorization();
        me.MapGet("/", GetMe);
        me.MapPatch("/", UpdateMe).Validate<UpdateProfileRequest>();
        me.MapPost("/password", ChangePassword).Validate<ChangePasswordRequest>().RequireRateLimiting(StrictPolicy);
        me.MapDelete("/", DeleteMe);
    }

    // ---------- helpers ----------

    internal static UserDto ToDto(AppUser u, DateTimeOffset now) => new(
        u.Id, u.Email!, u.DisplayName, u.AvatarUrl, u.EmailConfirmed, u.EffectivePlan(now),
        u.EffectivePlan(now) == Plans.Pro ? u.PlanExpiresAt : null, u.Locale, u.PasswordHash is not null, u.CreatedAt);

    private static bool IsMobile(HttpContext ctx) =>
        string.Equals(ctx.Request.Headers["X-Client"], "mobile", StringComparison.OrdinalIgnoreCase);

    internal static IResult Banned() =>
        Errors.Forbidden("account_banned", "Tài khoản này đã bị khoá vì vi phạm điều khoản. Liên hệ hỗ trợ nếu bạn nghĩ đây là nhầm lẫn.");

    internal static Task<IResult> SignedInAsync(HttpContext ctx, AppUser user, TokenService tokens, TimeProvider clock, bool persistent) =>
        SignedIn(ctx, user, tokens, clock, persistent);

    internal static string? CurrentRefreshHash(HttpContext ctx) =>
        ReadRefreshToken(ctx, null) is { Length: > 0 } raw ? TokenService.Hash(raw) : null;

    private static async Task<IResult> SignedIn(HttpContext ctx, AppUser user, TokenService tokens, TimeProvider clock,
        bool persistent = true, Guid? family = null)
    {
        if (user.BannedAt is not null)
        {
            GonMetrics.SignIns.Add(1, new KeyValuePair<string, object?>("result", "banned"));
            return Banned();
        }
        GonMetrics.SignIns.Add(1, new KeyValuePair<string, object?>("result", "success"));
        var issued = await tokens.IssueAsync(user, ctx.GetClientIp(), ctx.Request.Headers.UserAgent, family, ctx.RequestAborted);
        return Respond(ctx, user, issued, clock, persistent);
    }

    private static IResult Respond(HttpContext ctx, AppUser user, IssuedTokens issued, TimeProvider clock, bool persistent = true)
    {
        if (IsMobile(ctx))
        {
            return Results.Ok(new AuthResponse(issued.AccessToken, issued.AccessTokenExpiresAt, ToDto(user, clock.GetUtcNow()), issued.RefreshToken));
        }

        ctx.Response.Cookies.Append(RefreshCookie, issued.RefreshToken, CookieOptions(ctx, persistent ? issued.RefreshTokenExpiresAt : null));
        return Results.Ok(new AuthResponse(issued.AccessToken, issued.AccessTokenExpiresAt, ToDto(user, clock.GetUtcNow())));
    }

    private static CookieOptions CookieOptions(HttpContext ctx, DateTimeOffset? expires)
    {
        var config = ctx.RequestServices.GetRequiredService<IConfiguration>();
        return new CookieOptions
        {
            HttpOnly = true,
            Secure = config.GetValue("Auth:SecureCookies", true),
            SameSite = SameSiteMode.Strict,
            Path = "/api/v1/auth",
            Expires = expires,
            IsEssential = true,
        };
    }

    private static string? ReadRefreshToken(HttpContext ctx, RefreshRequest? body) =>
        ctx.Request.Cookies.TryGetValue(RefreshCookie, out var cookie) && !string.IsNullOrEmpty(cookie) ? cookie : body?.RefreshToken;

    private static Guid? UserId(ClaimsPrincipal principal) =>
        Guid.TryParse(principal.FindFirstValue("sub"), out var id) ? id : null;

    private static string EncodeToken(string token) => WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));

    private static string? DecodeToken(string token)
    {
        try { return Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(token)); }
        catch (FormatException) { return null; }
    }

    private static IResult IdentityProblem(IdentityResult result) =>
        Results.ValidationProblem(result.Errors.GroupBy(e => e.Code.Contains("Password") ? "password" : "email")
            .ToDictionary(g => g.Key, g => g.Select(e => IdentityMessages.Translate(e)).ToArray()));

    internal static async Task SendVerificationAsync(AppUser user, UserManager<AppUser> users, IEmailSender email, AppUrls urls, CancellationToken ct)
    {
        var token = await users.GenerateEmailConfirmationTokenAsync(user);
        var (subject, html) = EmailTemplates.VerifyEmail(user.DisplayName, urls.VerifyEmail(user.Id, EncodeToken(token)));
        await email.SendAsync(user.Email!, subject, html, ct);
    }

    // ---------- handlers ----------

    private static async Task<IResult> Register(RegisterRequest req, HttpContext ctx, UserManager<AppUser> users,
        TokenService tokens, TurnstileVerifier turnstile, IEmailSender email, AppUrls urls, TimeProvider clock, ILoggerFactory lf)
    {
        if (!await turnstile.VerifyAsync(req.TurnstileToken, ctx.GetClientIp(), ctx.RequestAborted))
        {
            return Errors.BadRequest("captcha_failed", "Xác minh chống bot không thành công. Vui lòng thử lại.");
        }

        var user = new AppUser
        {
            Email = req.Email.Trim(),
            UserName = req.Email.Trim(),
            DisplayName = req.DisplayName.Trim(),
            CreatedAt = clock.GetUtcNow(),
        };
        var result = await users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code is "DuplicateEmail" or "DuplicateUserName"))
            {
                return Errors.Conflict("email_taken", "Email này đã được sử dụng.");
            }
            return IdentityProblem(result);
        }

        try
        {
            await SendVerificationAsync(user, users, email, urls, ctx.RequestAborted);
        }
        catch (Exception ex)
        {
            lf.CreateLogger("Auth").LogError(ex, "Could not send verification email to {UserId}", user.Id);
        }

        user.LastLoginAt = clock.GetUtcNow();
        await users.UpdateAsync(user);
        return await SignedIn(ctx, user, tokens, clock);
    }

    private static async Task<IResult> Login(LoginRequest req, HttpContext ctx, UserManager<AppUser> users,
        SignInManager<AppUser> signIn, TokenService tokens, TurnstileVerifier turnstile, TimeProvider clock, IDataProtectionProvider dp)
    {
        if (!await turnstile.VerifyAsync(req.TurnstileToken, ctx.GetClientIp(), ctx.RequestAborted))
        {
            return Errors.BadRequest("captcha_failed", "Xác minh chống bot không thành công. Vui lòng thử lại.");
        }

        var user = await users.FindByEmailAsync(req.Email.Trim());
        if (user is null || user.PasswordHash is null)
        {
            return Errors.Unauthorized("invalid_credentials", "Email hoặc mật khẩu không đúng.");
        }

        var result = await signIn.CheckPasswordSignInAsync(user, req.Password, lockoutOnFailure: true);
        if (result.IsLockedOut)
        {
            return Errors.TooMany("locked_out", "Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khoá 15 phút.");
        }
        if (!result.Succeeded)
        {
            GonMetrics.SignIns.Add(1, new KeyValuePair<string, object?>("result", "failure"));
            return Errors.Unauthorized("invalid_credentials", "Email hoặc mật khẩu không đúng.");
        }

        if (user.BannedAt is not null) return Banned();
        if (user.TwoFactorEnabled) return SecurityEndpoints.Challenge(user, req.Remember, dp);

        user.LastLoginAt = clock.GetUtcNow();
        await users.UpdateAsync(user);
        return await SignedIn(ctx, user, tokens, clock, req.Remember);
    }

    private static async Task<IResult> GoogleLogin(GoogleLoginRequest req, HttpContext ctx, UserManager<AppUser> users,
        TokenService tokens, IConfiguration config, TimeProvider clock, ILoggerFactory lf, IDataProtectionProvider dp,
        IEmailSender email, AppUrls urls)
    {
        var clientIds = (config["Google:ClientIds"] ?? config["Google:ClientId"] ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (clientIds.Length == 0)
        {
            return Errors.Problem(StatusCodes.Status503ServiceUnavailable, "google_disabled", "Đăng nhập Google chưa được cấu hình.");
        }

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(req.IdToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = clientIds });
        }
        catch (InvalidJwtException ex)
        {
            lf.CreateLogger("Auth").LogWarning(ex, "Invalid Google id_token");
            return Errors.Unauthorized("google_invalid", "Không xác thực được tài khoản Google.");
        }

        if (!payload.EmailVerified)
        {
            return Errors.Unauthorized("google_unverified", "Email Google chưa được xác minh.");
        }

        var login = await users.FindByLoginAsync("Google", payload.Subject);
        var user = login ?? await users.FindByEmailAsync(payload.Email);
        if (user is null)
        {
            user = new AppUser
            {
                Email = payload.Email,
                UserName = payload.Email,
                EmailConfirmed = true,
                DisplayName = payload.Name ?? payload.Email.Split('@')[0],
                AvatarUrl = payload.Picture,
                Locale = payload.Locale?.StartsWith("en") == true ? "en" : "vi",
                CreatedAt = clock.GetUtcNow(),
            };
            var created = await users.CreateAsync(user);
            if (!created.Succeeded)
            {
                return IdentityProblem(created);
            }
            try
            {
                var (subject, html) = EmailTemplates.Welcome(user.DisplayName, urls.Dashboard);
                await email.SendAsync(user.Email!, subject, html, ctx.RequestAborted);
            }
            catch (Exception ex)
            {
                lf.CreateLogger("Auth").LogWarning(ex, "Could not send welcome email to {UserId}", user.Id);
            }
        }

        if (login is null)
        {
            await users.AddLoginAsync(user, new UserLoginInfo("Google", payload.Subject, "Google"));
        }

        user.EmailConfirmed = true;
        user.AvatarUrl ??= payload.Picture;
        if (user.BannedAt is not null) return Banned();
        if (user.TwoFactorEnabled)
        {
            await users.UpdateAsync(user);
            return SecurityEndpoints.Challenge(user, true, dp);
        }
        user.LastLoginAt = clock.GetUtcNow();
        await users.UpdateAsync(user);
        return await SignedIn(ctx, user, tokens, clock);
    }

    private static async Task<IResult> Refresh(HttpContext ctx, TokenService tokens, TimeProvider clock, RefreshRequest? body = null)
    {
        var raw = ReadRefreshToken(ctx, body);
        if (string.IsNullOrEmpty(raw))
        {
            return Errors.Unauthorized("no_session", "Phiên đăng nhập đã hết hạn.");
        }

        var rotated = await tokens.RotateAsync(raw, ctx.GetClientIp(), ctx.Request.Headers.UserAgent, ctx.RequestAborted);
        if (rotated is null)
        {
            ctx.Response.Cookies.Delete(RefreshCookie, CookieOptions(ctx, null));
            return Errors.Unauthorized("session_expired", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        }

        if (rotated.Value.User.BannedAt is not null)
        {
            await tokens.RevokeAllAsync(rotated.Value.User.Id, ctx.RequestAborted);
            ctx.Response.Cookies.Delete(RefreshCookie, CookieOptions(ctx, null));
            return Banned();
        }
        return Respond(ctx, rotated.Value.User, rotated.Value.Tokens, clock);
    }

    private static async Task<IResult> Logout(HttpContext ctx, TokenService tokens, RefreshRequest? body = null)
    {
        var raw = ReadRefreshToken(ctx, body);
        if (!string.IsNullOrEmpty(raw))
        {
            await tokens.RevokeAsync(raw, ctx.RequestAborted);
        }
        ctx.Response.Cookies.Delete(RefreshCookie, CookieOptions(ctx, null));
        return Results.NoContent();
    }

    private static async Task<IResult> LogoutAll(HttpContext ctx, ClaimsPrincipal principal, TokenService tokens)
    {
        if (UserId(principal) is not { } id)
        {
            return Results.Unauthorized();
        }
        await tokens.RevokeAllAsync(id, ctx.RequestAborted);
        ctx.Response.Cookies.Delete(RefreshCookie, CookieOptions(ctx, null));
        return Results.NoContent();
    }

    private static async Task<IResult> VerifyEmail(VerifyEmailRequest req, UserManager<AppUser> users, TimeProvider clock)
    {
        var user = await users.FindByIdAsync(req.UserId.ToString());
        var token = DecodeToken(req.Token);
        if (user is null || token is null)
        {
            return Errors.BadRequest("invalid_token", "Liên kết xác nhận không hợp lệ hoặc đã hết hạn.");
        }
        if (user.EmailConfirmed)
        {
            return Results.Ok(ToDto(user, clock.GetUtcNow()));
        }

        var result = await users.ConfirmEmailAsync(user, token);
        return result.Succeeded
            ? Results.Ok(ToDto(user, clock.GetUtcNow()))
            : Errors.BadRequest("invalid_token", "Liên kết xác nhận không hợp lệ hoặc đã hết hạn.");
    }

    private static async Task<IResult> ResendVerification(ClaimsPrincipal principal, UserManager<AppUser> users,
        IEmailSender email, AppUrls urls, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(UserId(principal)?.ToString() ?? string.Empty);
        if (user is null)
        {
            return Results.Unauthorized();
        }
        if (!user.EmailConfirmed)
        {
            await SendVerificationAsync(user, users, email, urls, ct);
        }
        return Results.NoContent();
    }

    private static async Task<IResult> ForgotPassword(ForgotPasswordRequest req, HttpContext ctx, UserManager<AppUser> users,
        TurnstileVerifier turnstile, IEmailSender email, AppUrls urls)
    {
        if (!await turnstile.VerifyAsync(req.TurnstileToken, ctx.GetClientIp(), ctx.RequestAborted))
        {
            return Errors.BadRequest("captcha_failed", "Xác minh chống bot không thành công. Vui lòng thử lại.");
        }

        // Always answer the same way so the endpoint cannot be used to discover registered emails.
        var user = await users.FindByEmailAsync(req.Email.Trim());
        if (user is not null)
        {
            var token = await users.GeneratePasswordResetTokenAsync(user);
            var (subject, html) = EmailTemplates.ResetPassword(user.DisplayName, urls.ResetPassword(user.Email!, EncodeToken(token)));
            await email.SendAsync(user.Email!, subject, html, ctx.RequestAborted);
        }
        return Results.Accepted();
    }

    private static async Task<IResult> ResetPassword(ResetPasswordRequest req, UserManager<AppUser> users, TokenService tokens)
    {
        var user = await users.FindByEmailAsync(req.Email.Trim());
        var token = DecodeToken(req.Token);
        if (user is null || token is null)
        {
            return Errors.BadRequest("invalid_token", "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
        }

        var result = await users.ResetPasswordAsync(user, token, req.NewPassword);
        if (!result.Succeeded)
        {
            return result.Errors.Any(e => e.Code == "InvalidToken")
                ? Errors.BadRequest("invalid_token", "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.")
                : IdentityProblem(result);
        }

        user.EmailConfirmed = true;
        await users.UpdateAsync(user);
        await users.SetLockoutEndDateAsync(user, null);
        await tokens.RevokeAllAsync(user.Id);
        return Results.NoContent();
    }

    private static async Task<IResult> GetMe(ClaimsPrincipal principal, UserManager<AppUser> users, TimeProvider clock)
    {
        var user = await users.FindByIdAsync(UserId(principal)?.ToString() ?? string.Empty);
        return user is null ? Results.Unauthorized() : Results.Ok(ToDto(user, clock.GetUtcNow()));
    }

    private static async Task<IResult> UpdateMe(UpdateProfileRequest req, ClaimsPrincipal principal, UserManager<AppUser> users, TimeProvider clock)
    {
        var user = await users.FindByIdAsync(UserId(principal)?.ToString() ?? string.Empty);
        if (user is null)
        {
            return Results.Unauthorized();
        }
        user.DisplayName = req.DisplayName.Trim();
        user.Locale = req.Locale ?? user.Locale;
        await users.UpdateAsync(user);
        return Results.Ok(ToDto(user, clock.GetUtcNow()));
    }

    private static async Task<IResult> ChangePassword(ChangePasswordRequest req, HttpContext ctx, ClaimsPrincipal principal,
        UserManager<AppUser> users, TokenService tokens, TimeProvider clock)
    {
        var user = await users.FindByIdAsync(UserId(principal)?.ToString() ?? string.Empty);
        if (user is null)
        {
            return Results.Unauthorized();
        }

        IdentityResult result;
        if (user.PasswordHash is null)
        {
            result = await users.AddPasswordAsync(user, req.NewPassword);
        }
        else
        {
            if (string.IsNullOrEmpty(req.CurrentPassword) || !await users.CheckPasswordAsync(user, req.CurrentPassword))
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["currentPassword"] = ["Mật khẩu hiện tại không đúng."] });
            }
            result = await users.ChangePasswordAsync(user, req.CurrentPassword, req.NewPassword);
        }

        if (!result.Succeeded)
        {
            return IdentityProblem(result);
        }

        // Sign out every other device, keep this one signed in with a fresh session.
        await tokens.RevokeAllAsync(user.Id, ctx.RequestAborted);
        return await SignedIn(ctx, user, tokens, clock);
    }

    private static async Task<IResult> DeleteMe(HttpContext ctx, ClaimsPrincipal principal, UserManager<AppUser> users,
        UserEvents events, [Microsoft.AspNetCore.Mvc.FromBody] DeleteAccountRequest? req = null)
    {
        var user = await users.FindByIdAsync(UserId(principal)?.ToString() ?? string.Empty);
        if (user is null)
        {
            return Results.Unauthorized();
        }
        if (user.PasswordHash is not null && (req?.Password is null || !await users.CheckPasswordAsync(user, req.Password)))
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["password"] = ["Mật khẩu không đúng."] });
        }

        await users.DeleteAsync(user);
        await events.UserDeletedAsync(user.Id);
        ctx.Response.Cookies.Delete(RefreshCookie, CookieOptions(ctx, null));
        return Results.NoContent();
    }
}

internal static class IdentityMessages
{
    public static string Translate(IdentityError e) => e.Code switch
    {
        "PasswordTooShort" => "Mật khẩu quá ngắn.",
        "PasswordRequiresDigit" => "Mật khẩu cần có ít nhất một chữ số.",
        "PasswordRequiresLower" => "Mật khẩu cần có chữ thường.",
        "PasswordRequiresUpper" => "Mật khẩu cần có chữ hoa.",
        "PasswordRequiresNonAlphanumeric" => "Mật khẩu cần có ký tự đặc biệt.",
        "InvalidEmail" => "Email không hợp lệ.",
        "DuplicateEmail" or "DuplicateUserName" => "Email này đã được sử dụng.",
        "PasswordMismatch" => "Mật khẩu không đúng.",
        _ => e.Description,
    };
}

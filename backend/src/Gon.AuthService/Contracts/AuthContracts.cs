using FluentValidation;

namespace Gon.AuthService.Contracts;

public sealed record RegisterRequest(string Email, string Password, string DisplayName, string? TurnstileToken);
public sealed record LoginRequest(string Email, string Password, bool Remember, string? TurnstileToken);
public sealed record GoogleLoginRequest(string IdToken);
public sealed record RefreshRequest(string? RefreshToken);
public sealed record VerifyEmailRequest(Guid UserId, string Token);
public sealed record ForgotPasswordRequest(string Email, string? TurnstileToken);
public sealed record ResetPasswordRequest(string Email, string Token, string NewPassword);
public sealed record ChangePasswordRequest(string? CurrentPassword, string NewPassword);
public sealed record UpdateProfileRequest(string DisplayName, string? Locale);
public sealed record DeleteAccountRequest(string? Password);
public sealed record CheckoutRequest(int Months);

public sealed record UserDto(
    Guid Id,
    string Email,
    string DisplayName,
    string? AvatarUrl,
    bool EmailVerified,
    string Plan,
    DateTimeOffset? PlanExpiresAt,
    string Locale,
    bool HasPassword,
    DateTimeOffset CreatedAt);

public sealed record AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, UserDto User, string? RefreshToken = null);
public sealed record CheckoutResponse(string CheckoutUrl, long OrderCode, int Amount);
public sealed record PaymentDto(long OrderCode, int Amount, int Months, string Plan, string Status, DateTimeOffset CreatedAt, DateTimeOffset? PaidAt);

internal static class Rules
{
    public static IRuleBuilderOptions<T, string> StrongPassword<T>(this IRuleBuilder<T, string> rule) => rule
        .NotEmpty().WithMessage("Vui lòng nhập mật khẩu.")
        .MinimumLength(8).WithMessage("Mật khẩu cần ít nhất 8 ký tự.")
        .MaximumLength(128)
        .Matches("[A-Za-z]").WithMessage("Mật khẩu cần có ít nhất một chữ cái.")
        .Matches("[0-9]").WithMessage("Mật khẩu cần có ít nhất một chữ số.");

    public static IRuleBuilderOptions<T, string> ValidEmail<T>(this IRuleBuilder<T, string> rule) => rule
        .NotEmpty().WithMessage("Vui lòng nhập email.")
        .MaximumLength(254)
        .EmailAddress().WithMessage("Email không hợp lệ.");
}

internal sealed class RegisterValidator : AbstractValidator<RegisterRequest>
{
    public RegisterValidator()
    {
        RuleFor(x => x.Email).ValidEmail();
        RuleFor(x => x.Password).StrongPassword();
        RuleFor(x => x.DisplayName).NotEmpty().WithMessage("Vui lòng nhập họ tên.").MaximumLength(100);
    }
}

internal sealed class LoginValidator : AbstractValidator<LoginRequest>
{
    public LoginValidator()
    {
        RuleFor(x => x.Email).ValidEmail();
        RuleFor(x => x.Password).NotEmpty().WithMessage("Vui lòng nhập mật khẩu.").MaximumLength(128);
    }
}

internal sealed class ForgotPasswordValidator : AbstractValidator<ForgotPasswordRequest>
{
    public ForgotPasswordValidator() => RuleFor(x => x.Email).ValidEmail();
}

internal sealed class ResetPasswordValidator : AbstractValidator<ResetPasswordRequest>
{
    public ResetPasswordValidator()
    {
        RuleFor(x => x.Email).ValidEmail();
        RuleFor(x => x.Token).NotEmpty();
        RuleFor(x => x.NewPassword).StrongPassword();
    }
}

internal sealed class ChangePasswordValidator : AbstractValidator<ChangePasswordRequest>
{
    public ChangePasswordValidator() => RuleFor(x => x.NewPassword).StrongPassword();
}

internal sealed class UpdateProfileValidator : AbstractValidator<UpdateProfileRequest>
{
    public UpdateProfileValidator()
    {
        RuleFor(x => x.DisplayName).NotEmpty().WithMessage("Vui lòng nhập họ tên.").MaximumLength(100);
        RuleFor(x => x.Locale).Must(l => l is null or "vi" or "en").WithMessage("Ngôn ngữ không được hỗ trợ.");
    }
}

internal sealed class CheckoutValidator : AbstractValidator<CheckoutRequest>
{
    public CheckoutValidator() => RuleFor(x => x.Months).Must(m => m is 1 or 6 or 12).WithMessage("Chỉ hỗ trợ gói 1, 6 hoặc 12 tháng.");
}

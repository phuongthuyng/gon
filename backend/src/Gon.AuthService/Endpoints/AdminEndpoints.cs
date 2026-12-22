using Gon.AuthService.Data;
using Gon.AuthService.Services;
using Gon.ServiceDefaults;
using Microsoft.EntityFrameworkCore;

namespace Gon.AuthService.Endpoints;

public sealed record AdminUserDto(Guid Id, string Email, string DisplayName, string Plan, bool EmailVerified, bool IsAdmin,
    DateTimeOffset CreatedAt, DateTimeOffset? LastLoginAt, DateTimeOffset? BannedAt, string? BanReason);
public sealed record AdminUserPage(List<AdminUserDto> Items, int Total, int Page, int PageSize);
public sealed record AdminUserStats(int Users, int Verified, int Pro, int NewLast7Days, int Banned);
public sealed record BanRequest(string? Reason);
/// <summary>Months of Pro to grant (1–24), or 0 to move the user back to Free.</summary>
public sealed record GrantPlanRequest(int Months);

/// <summary>Admin-only user management: list, search, ban and unban accounts.</summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this WebApplication app)
    {
        var admin = app.MapGroup("/api/v1/auth/admin").RequireAuthorization(GonClaims.AdminPolicy).WithTags("Admin");

        admin.MapGet("/stats", async (AuthDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var weekAgo = clock.GetUtcNow().AddDays(-7);
            var now = clock.GetUtcNow();
            return Results.Ok(new AdminUserStats(
                await db.Users.CountAsync(ct),
                await db.Users.CountAsync(u => u.EmailConfirmed, ct),
                await db.Users.CountAsync(u => u.Plan == Plans.Pro && (u.PlanExpiresAt == null || u.PlanExpiresAt > now), ct),
                await db.Users.CountAsync(u => u.CreatedAt >= weekAgo, ct),
                await db.Users.CountAsync(u => u.BannedAt != null, ct)));
        });

        admin.MapGet("/users", async (string? q, string? filter, int? page, AuthDbContext db, AdminList admins, TimeProvider clock, CancellationToken ct) =>
        {
            const int size = 20;
            var p = Math.Max(1, page ?? 1);
            var now = clock.GetUtcNow();
            var query = db.Users.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(q))
            {
                var term = q.Trim().ToUpperInvariant();
                query = query.Where(u => u.NormalizedEmail!.Contains(term) || u.DisplayName.ToUpper().Contains(term));
            }
            query = filter switch
            {
                "banned" => query.Where(u => u.BannedAt != null),
                "pro" => query.Where(u => u.Plan == Plans.Pro && (u.PlanExpiresAt == null || u.PlanExpiresAt > now)),
                "unverified" => query.Where(u => !u.EmailConfirmed),
                _ => query,
            };
            var total = await query.CountAsync(ct);
            var rows = await query.OrderByDescending(u => u.CreatedAt).Skip((p - 1) * size).Take(size).ToListAsync(ct);
            var items = rows.Select(u => new AdminUserDto(u.Id, u.Email!, u.DisplayName, u.EffectivePlan(now), u.EmailConfirmed,
                u.EmailConfirmed && admins.IsAdmin(u.Email), u.CreatedAt, u.LastLoginAt, u.BannedAt, u.BanReason)).ToList();
            return Results.Ok(new AdminUserPage(items, total, p, size));
        });

        admin.MapPost("/users/{id:guid}/ban", async (Guid id, BanRequest req, HttpContext ctx, AuthDbContext db, TokenService tokens,
            AdminList admins, TimeProvider clock, ILoggerFactory lf, CancellationToken ct) =>
        {
            var user = await db.Users.FindAsync([id], ct);
            if (user is null) return Errors.NotFound("not_found", "Không tìm thấy người dùng.");
            if (user.Id == ctx.User.GetUserId() || admins.IsAdmin(user.Email))
                return Errors.BadRequest("cannot_ban_admin", "Không thể khoá tài khoản quản trị.");
            user.BannedAt = clock.GetUtcNow();
            user.BanReason = string.IsNullOrWhiteSpace(req.Reason) ? null : req.Reason.Trim()[..Math.Min(req.Reason.Trim().Length, 300)];
            await db.SaveChangesAsync(ct);
            await tokens.RevokeAllAsync(user.Id, ct);
            lf.CreateLogger("Admin").LogWarning("Admin {Admin} banned user {User}", ctx.User.GetUserId(), user.Id);
            return Results.NoContent();
        });

        // For demos and support: give an account Pro without a payment (extends an active Pro), or take it back.
        admin.MapPost("/users/{id:guid}/plan", async (Guid id, GrantPlanRequest req, HttpContext ctx, AuthDbContext db, TimeProvider clock,
            ILoggerFactory lf, CancellationToken ct) =>
        {
            if (req.Months is < 0 or > 24) return Errors.BadRequest("invalid_months", "Số tháng phải từ 0 đến 24.");
            var user = await db.Users.FindAsync([id], ct);
            if (user is null) return Errors.NotFound("not_found", "Không tìm thấy người dùng.");
            var now = clock.GetUtcNow();
            if (req.Months == 0)
            {
                user.Plan = Plans.Free;
                user.PlanExpiresAt = null;
            }
            else
            {
                var from = user.Plan == Plans.Pro && user.PlanExpiresAt > now ? user.PlanExpiresAt.Value : now;
                user.Plan = Plans.Pro;
                user.PlanExpiresAt = from.AddMonths(req.Months);
            }
            await db.SaveChangesAsync(ct);
            lf.CreateLogger("Admin").LogWarning("Admin {Admin} set plan of {User} to {Plan} until {Until}", ctx.User.GetUserId(), user.Id, user.Plan, user.PlanExpiresAt);
            // The new plan reaches the user's access token at its next refresh (within minutes) or on next sign-in.
            return Results.Ok(new { plan = user.EffectivePlan(now), planExpiresAt = user.PlanExpiresAt });
        });

        admin.MapPost("/users/{id:guid}/unban", async (Guid id, HttpContext ctx, AuthDbContext db, ILoggerFactory lf, CancellationToken ct) =>
        {
            var user = await db.Users.FindAsync([id], ct);
            if (user is null) return Errors.NotFound("not_found", "Không tìm thấy người dùng.");
            user.BannedAt = null;
            user.BanReason = null;
            await db.SaveChangesAsync(ct);
            lf.CreateLogger("Admin").LogWarning("Admin {Admin} unbanned user {User}", ctx.User.GetUserId(), user.Id);
            return Results.NoContent();
        });
    }
}

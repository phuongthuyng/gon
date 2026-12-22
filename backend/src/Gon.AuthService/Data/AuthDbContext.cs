using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Gon.AuthService.Data;

public sealed class AuthDbContext(DbContextOptions<AuthDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Payment> Payments => Set<Payment>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.HasDefaultSchema("auth");

        builder.Entity<AppUser>(e =>
        {
            e.Property(u => u.DisplayName).HasMaxLength(100);
            e.Property(u => u.Locale).HasMaxLength(8);
            e.Property(u => u.Plan).HasMaxLength(16);
            e.Property(u => u.AvatarUrl).HasMaxLength(500);
        });

        builder.Entity<RefreshToken>(e =>
        {
            e.HasKey(t => t.Id);
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.HasIndex(t => new { t.UserId, t.FamilyId });
            e.Property(t => t.TokenHash).HasMaxLength(64);
            e.Property(t => t.ReplacedByHash).HasMaxLength(64);
            e.Property(t => t.CreatedByIp).HasMaxLength(64);
            e.Property(t => t.UserAgent).HasMaxLength(300);
            e.HasOne(t => t.User).WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<Payment>(e =>
        {
            e.HasKey(p => p.Id);
            e.HasIndex(p => p.OrderCode).IsUnique();
            e.HasIndex(p => p.UserId);
            e.Property(p => p.Plan).HasMaxLength(16);
            e.Property(p => p.PaymentLinkId).HasMaxLength(100);
            e.Property(p => p.CheckoutUrl).HasMaxLength(500);
        });
    }
}

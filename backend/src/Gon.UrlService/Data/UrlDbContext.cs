using Microsoft.EntityFrameworkCore;

namespace Gon.UrlService.Data;

public sealed class UrlDbContext(DbContextOptions<UrlDbContext> options) : DbContext(options)
{
    public const string Schema = "url";

    public DbSet<Link> Links => Set<Link>();
    public DbSet<ClickEvent> ClickEvents => Set<ClickEvent>();
    public DbSet<AbuseReport> AbuseReports => Set<AbuseReport>();
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<BioPage> BioPages => Set<BioPage>();
    public DbSet<BioItem> BioItems => Set<BioItem>();
    public DbSet<BlockedDomain> BlockedDomains => Set<BlockedDomain>();
    public DbSet<ApiKey> ApiKeys => Set<ApiKey>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.HasDefaultSchema(Schema);

        b.Entity<Link>(e =>
        {
            e.ToTable("links");
            e.HasKey(l => l.Id);
            e.Property(l => l.Code).HasMaxLength(64).IsRequired();
            e.HasIndex(l => l.Code).IsUnique();
            e.Property(l => l.OriginalUrl).HasMaxLength(2048).IsRequired();
            e.Property(l => l.Title).HasMaxLength(200);
            e.Property(l => l.PasswordHash).HasMaxLength(200);
            e.Property(l => l.DisabledReason).HasMaxLength(200);
            e.Property(l => l.CreatedByIp).HasMaxLength(64);
            e.HasIndex(l => new { l.UserId, l.CreatedAt });
            e.Property(l => l.Tags).HasDefaultValueSql("'{}'::text[]");
            e.HasIndex(l => l.Tags).HasMethod("gin");
            e.OwnsMany(l => l.Targets, t => t.ToJson("targets"));
            e.HasMany(l => l.ClickEvents).WithOne().HasForeignKey(c => c.LinkId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<ClickEvent>(e =>
        {
            e.ToTable("click_events");
            e.HasKey(c => c.Id);
            e.Property(c => c.Id).UseIdentityAlwaysColumn();
            e.Property(c => c.VisitorHash).HasMaxLength(64);
            e.Property(c => c.Source).HasMaxLength(40);
            e.Property(c => c.ReferrerHost).HasMaxLength(255);
            e.Property(c => c.Device).HasMaxLength(16);
            e.Property(c => c.Browser).HasMaxLength(60);
            e.Property(c => c.Os).HasMaxLength(60);
            e.Property(c => c.Country).HasMaxLength(2);
            e.Property(c => c.City).HasMaxLength(100);
            e.HasIndex(c => new { c.LinkId, c.OccurredAt });
            e.Property(c => c.StreamId).HasMaxLength(32);
            e.HasIndex(c => c.StreamId).IsUnique().HasFilter("\"StreamId\" IS NOT NULL");
        });

        b.Entity<AbuseReport>(e =>
        {
            e.ToTable("abuse_reports");
            e.HasKey(r => r.Id);
            e.Property(r => r.Code).HasMaxLength(64);
            e.Property(r => r.Reason).HasMaxLength(40);
            e.Property(r => r.Details).HasMaxLength(1000);
            e.Property(r => r.ReporterEmail).HasMaxLength(254);
            e.Property(r => r.ReporterIp).HasMaxLength(64);
            e.HasIndex(r => new { r.Code, r.Status });
        });

        // Sentinel true: an explicit "false" is still written instead of being replaced by the database default.
        b.Entity<Link>(e => e.Property(l => l.OpenInApp).HasDefaultValue(true).HasSentinel(true));

        b.Entity<UserProfile>(e =>
        {
            e.ToTable("user_profiles");
            e.HasKey(p => p.UserId);
            e.Property(p => p.Email).HasMaxLength(254);
            e.Property(p => p.DisplayName).HasMaxLength(100);
            e.Property(p => p.Locale).HasMaxLength(8);
            e.Property(p => p.FacebookPixelId).HasMaxLength(32);
            e.Property(p => p.TikTokPixelId).HasMaxLength(32);
            e.Property(p => p.WebhookUrl).HasMaxLength(500);
            e.Property(p => p.WebhookSecret).HasMaxLength(100);
            e.Property(p => p.WeeklyReport).HasDefaultValue(true).HasSentinel(true);
        });

        b.Entity<BioPage>(e =>
        {
            e.ToTable("bio_pages");
            e.HasKey(p => p.Id);
            e.Property(p => p.Handle).HasMaxLength(30).IsRequired();
            e.HasIndex(p => p.Handle).IsUnique();
            e.HasIndex(p => p.UserId).IsUnique();
            e.Property(p => p.Title).HasMaxLength(80).IsRequired();
            e.Property(p => p.Bio).HasMaxLength(300);
            e.Property(p => p.AvatarUrl).HasMaxLength(500);
            e.Property(p => p.Theme).HasMaxLength(20);
            e.HasMany(p => p.Items).WithOne().HasForeignKey(i => i.PageId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<BioItem>(e =>
        {
            e.ToTable("bio_items");
            e.HasKey(i => i.Id);
            e.Property(i => i.Title).HasMaxLength(80).IsRequired();
            e.Property(i => i.Url).HasMaxLength(2048).IsRequired();
            e.Property(i => i.Emoji).HasMaxLength(16);
            e.HasIndex(i => new { i.PageId, i.Position });
        });

        b.Entity<BlockedDomain>(e =>
        {
            e.ToTable("blocked_domains");
            e.HasKey(d => d.Domain);
            e.Property(d => d.Domain).HasMaxLength(253);
            e.Property(d => d.Reason).HasMaxLength(200);
        });

        b.Entity<ApiKey>(e =>
        {
            e.ToTable("api_keys");
            e.HasKey(k => k.Id);
            e.Property(k => k.Name).HasMaxLength(60).IsRequired();
            e.Property(k => k.Prefix).HasMaxLength(16).IsRequired();
            e.Property(k => k.KeyHash).HasMaxLength(64).IsRequired();
            e.HasIndex(k => k.KeyHash).IsUnique();
            e.HasIndex(k => k.UserId);
            e.Property(k => k.Plan).HasMaxLength(16);
        });
    }
}

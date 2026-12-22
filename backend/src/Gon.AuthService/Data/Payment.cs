namespace Gon.AuthService.Data;

public enum PaymentStatus
{
    Pending = 0,
    Paid = 1,
    Cancelled = 2,
}

public sealed class Payment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public long OrderCode { get; set; }
    public int Amount { get; set; }
    public int Months { get; set; } = 1;
    public string Plan { get; set; } = "pro";
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? PaymentLinkId { get; set; }
    public string? CheckoutUrl { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? PaidAt { get; set; }
}

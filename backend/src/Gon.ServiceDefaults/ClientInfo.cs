using Microsoft.AspNetCore.Http;

namespace Gon.ServiceDefaults;

public static class ClientInfo
{
    /// <summary>The caller's IP. Cloudflare sets CF-Connecting-IP; otherwise the forwarded-headers middleware has already resolved it.</summary>
    public static string? GetClientIp(this HttpContext context)
    {
        var cf = context.Request.Headers["CF-Connecting-IP"].ToString();
        return string.IsNullOrWhiteSpace(cf) ? context.Connection.RemoteIpAddress?.ToString() : cf;
    }
}

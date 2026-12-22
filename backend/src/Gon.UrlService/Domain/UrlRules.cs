using System.Net;
using System.Net.Sockets;

namespace Gon.UrlService.Domain;

public static class UrlRules
{
    public const int MaxLength = 2048;

    /// <summary>Normalises user input into an absolute http(s) URL, or returns an error message.</summary>
    public static (string? Url, string? Error) Normalize(string? input, IReadOnlyCollection<string> ownHosts)
    {
        var raw = input?.Trim() ?? string.Empty;
        if (raw.Length == 0)
        {
            return (null, "Vui lòng nhập đường dẫn.");
        }
        if (raw.Length > MaxLength)
        {
            return (null, $"Đường dẫn quá dài (tối đa {MaxLength} ký tự).");
        }
        if (!raw.Contains("://", StringComparison.Ordinal))
        {
            raw = "https://" + raw;
        }

        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || string.IsNullOrEmpty(uri.Host)
            || (!uri.Host.Contains('.') && uri.HostNameType == UriHostNameType.Dns))
        {
            return (null, "Đường dẫn không hợp lệ. Hãy dùng dạng https://vidu.com/trang.");
        }
        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            return (null, "Đường dẫn không được chứa thông tin đăng nhập.");
        }
        if (IsPrivateHost(uri))
        {
            return (null, "Không thể rút gọn địa chỉ nội bộ.");
        }
        if (ownHosts.Any(h => uri.Host.Equals(h, StringComparison.OrdinalIgnoreCase)))
        {
            return (null, "Đường dẫn này đã là link rút gọn của Gọn.");
        }
        return (uri.AbsoluteUri, null);
    }

    public static bool IsPrivateHost(Uri uri)
    {
        if (uri.IsLoopback || uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
            || uri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase)
            || uri.Host.EndsWith(".internal", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }
        return IPAddress.TryParse(uri.Host.Trim('[', ']'), out var ip) && IsPrivateAddress(ip);
    }

    /// <summary>Loopback, private, link-local and carrier-grade NAT ranges: never a destination for server-side requests.</summary>
    public static bool IsPrivateAddress(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
        {
            ip = ip.MapToIPv4();
        }
        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            return ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6UniqueLocal || IPAddress.IsLoopback(ip);
        }
        var b = ip.GetAddressBytes();
        return b[0] switch
        {
            10 or 127 or 0 or >= 224 => true,
            169 => b[1] == 254,
            172 => b[1] >= 16 && b[1] <= 31,
            192 => b[1] == 168,
            100 => b[1] >= 64 && b[1] <= 127,
            _ => false,
        };
    }
}

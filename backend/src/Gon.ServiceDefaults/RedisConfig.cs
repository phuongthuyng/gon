namespace Gon.ServiceDefaults;

/// <summary>
/// Accepts both StackExchange.Redis strings ("host:6379,password=…") and the redis:// / rediss:// URLs that hosted
/// Redis services such as Upstash show, and never lets a Redis outage stop the app from starting.
/// </summary>
public static class RedisConfig
{
    public static string Normalize(string value)
    {
        var v = value.Trim();
        if (v.StartsWith("redis://", StringComparison.OrdinalIgnoreCase) || v.StartsWith("rediss://", StringComparison.OrdinalIgnoreCase))
        {
            var uri = new Uri(v);
            var parts = new List<string> { $"{uri.Host}:{(uri.Port > 0 ? uri.Port : 6379)}" };
            if (!string.IsNullOrEmpty(uri.UserInfo))
            {
                var userInfo = uri.UserInfo.Split(':', 2);
                var (user, password) = userInfo.Length == 2 ? (userInfo[0], userInfo[1]) : (null, userInfo[0]);
                if (!string.IsNullOrEmpty(user) && user != "default") parts.Add("user=" + Uri.UnescapeDataString(user));
                if (!string.IsNullOrEmpty(password)) parts.Add("password=" + Uri.UnescapeDataString(password));
            }
            if (uri.Scheme.Equals("rediss", StringComparison.OrdinalIgnoreCase)) parts.Add("ssl=true");
            v = string.Join(',', parts);
        }
        if (!v.Contains("abortConnect", StringComparison.OrdinalIgnoreCase)) v += ",abortConnect=false";
        return v;
    }
}

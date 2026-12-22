using Gon.ServiceDefaults;
using Yarp.ReverseProxy.Configuration;

namespace Gon.Gateway;

/// <summary>
/// Everything is served from one origin so the refresh-token cookie can be HttpOnly + SameSite=Strict:
///   /api/v1/auth/**, /api/v1/billing/**  → auth service
///   /api/v1/**                          → url service
///   web app pages and static assets      → web (nginx serving the SPA)
///   /{code}                              → url service (short-link redirect)
///   anything else                        → web (SPA shows its 404)
/// </summary>
public static class GatewayRoutes
{
    public static readonly string[] WebPages = WebRoutes.Pages;

    public static (IReadOnlyList<RouteConfig> Routes, IReadOnlyList<ClusterConfig> Clusters) Build(IConfiguration config)
    {
        string Addr(string name, string fallback) => config[$"Services:{name}"] ?? fallback;

        var clusters = new List<ClusterConfig>
        {
            Cluster("auth", Addr("Auth", "http://localhost:5101")),
            Cluster("url", Addr("Url", "http://localhost:5102")),
            Cluster("web", Addr("Web", "http://localhost:5173")),
        };

        var routes = new List<RouteConfig>
        {
            Route("auth-api", "auth", "/api/v1/auth/{**rest}", 1),
            Route("billing-api", "auth", "/api/v1/billing/{**rest}", 1),
            Route("url-api", "url", "/api/v1/{**rest}", 2),
            Route("web-root", "web", "/", 3),
        };
        routes.AddRange(WebPages.Select(p => Route($"web-{p}", "web", $"/{p}/{{**rest}}", 3)));
        routes.Add(Route("redirect", "url", "/{code:regex(^[a-zA-Z0-9-]{{1,64}}$)}", 50));
        routes.Add(Route("web-fallback", "web", "/{**rest}", 100));
        return (routes, clusters);
    }

    private static ClusterConfig Cluster(string id, string address) => new()
    {
        ClusterId = id,
        Destinations = new Dictionary<string, DestinationConfig> { ["d1"] = new() { Address = address } },
        HttpRequest = new Yarp.ReverseProxy.Forwarder.ForwarderRequestConfig { ActivityTimeout = TimeSpan.FromSeconds(30) },
    };

    private static RouteConfig Route(string id, string cluster, string path, int order) => new()
    {
        RouteId = id,
        ClusterId = cluster,
        Order = order,
        Match = new RouteMatch { Path = path },
    };
}

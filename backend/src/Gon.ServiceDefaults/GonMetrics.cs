using System.Diagnostics.Metrics;

namespace Gon.ServiceDefaults;

/// <summary>
/// Business metrics exported over OpenTelemetry (meter "Gon"). In Prometheus/Grafana they appear as gon_redirects_total,
/// gon_redirect_duration_seconds, gon_clicks_stored_total, gon_click_queue_backlog and so on.
/// </summary>
public static class GonMetrics
{
    public const string MeterName = "Gon";
    public static readonly Meter Meter = new(MeterName, "1.0");

    /// <summary>Tag "outcome": redirect, app, interstitial, not_found, expired, blocked, password, limit, preview, bot.</summary>
    public static readonly Counter<long> Redirects = Meter.CreateCounter<long>("gon.redirects", description: "Short-link requests by outcome");
    public static readonly Histogram<double> RedirectDuration = Meter.CreateHistogram<double>("gon.redirect.duration", unit: "s",
        description: "Time to answer a short-link request", advice: new InstrumentAdvice<double> { HistogramBucketBoundaries = [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1] });

    /// <summary>Tag "queue": redis or memory-fallback.</summary>
    public static readonly Counter<long> ClicksQueued = Meter.CreateCounter<long>("gon.clicks.queued", description: "Clicks handed to the click queue");
    public static readonly Counter<long> ClicksStored = Meter.CreateCounter<long>("gon.clicks.stored", description: "Clicks written to Postgres");
    public static readonly Counter<long> ClicksDeduplicated = Meter.CreateCounter<long>("gon.clicks.deduplicated", description: "Retried clicks skipped because they were already stored");
    public static readonly Counter<long> ClickWriteFailures = Meter.CreateCounter<long>("gon.clicks.write_failures", description: "Click batches that failed to store (retried later)");

    public static readonly Counter<long> LinksCreated = Meter.CreateCounter<long>("gon.links.created", description: "Links created");

    /// <summary>Tag "result": success, failure, two_factor, banned.</summary>
    public static readonly Counter<long> SignIns = Meter.CreateCounter<long>("gon.auth.sign_ins", description: "Sign-in attempts by result");
}

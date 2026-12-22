# Performance

Load tests of the redirect hot path with [k6](https://k6.io), script in [`tests/load/redirect.js`](../tests/load/redirect.js).
The numbers below are real runs, not estimates. Read them with the setup in mind.

## Setup

| | |
|---|---|
| Machine | 4 vCPU (Intel Xeon @ 2.30 GHz), 15 GB RAM, Linux container |
| Running on that one machine | Gọn single container (`deploy/Dockerfile.single`, .NET 10, Release), PostgreSQL 17, Redis 7.4, Grafana LGTM **and k6 itself** |
| Load | k6 v2.4, 50 virtual users with no think time; ramp up 10 s, hold 45 s, ramp down 5 s |
| Clicks | Durable queue on (Redis Streams). Every redirect is also counted, enriched and written to Postgres |
| Data | 1,000 links (`load-0` … `load-999`) |

Everything competes for the same 4 cores, k6 included. Treat the throughput figures as a lower bound for the app.
Network latency between users and the server is not included. Redirects are not followed, so we measure Gọn, not the destination site.

## Results

| Scenario | What it does | Requests/s | p50 | p95 | p99 | Errors |
|---|---|---:|---:|---:|---:|---:|
| `hot` | every request hits one link | 4,845 | 6.6 ms | 23.4 ms | 45.6 ms | 0 % |
| `spread` | random link out of 1,000 | 3,409 | 9.1 ms | 35.9 ms | 59.8 ms | 0 % |
| `notfound` | random codes that do not exist (scanner traffic) | 2,289 | 16.3 ms | 41.4 ms | 61.6 ms | 0 % |
| `mixed` | 80 % spread, 10 % not found, 10 % preview API | 3,359 | 9.0 ms | 38.3 ms | 64.1 ms | 0 % |

**No click is lost or counted twice.** After each run, the number of rows in `click_events` was compared with the number
of requests k6 sent. Examples: `hot` 290,686 = 290,686; `spread` 204,569 = 204,569; in `mixed`, the redirect requests (80 %)
equal the stored clicks. A test (`ClickStreamTests`) also simulates a worker that stores a batch and crashes before
acknowledging it. The clicks are claimed by another worker and still counted once.

## The optimization story

The first load test showed that redirects were fast, but **writing clicks to Postgres could not keep up**. Redis absorbed
the difference, so nothing was lost, but statistics lagged by more than a minute after a burst.

| Step | What changed | Click writer throughput (one worker) |
|---|---|---:|
| Before | (baseline) | ~1,450 clicks/s (hot link) · ~1,930 clicks/s (1,000 links) |
| 1 | Cache the parsed User-Agent. UA parsing is regex-heavy, and the same few hundred UAs repeat constantly. Measuring the writer before and after this one change confirmed it was the main cost. | **~5,600 clicks/s** (hot link) |
| 2 | One `UPDATE … FROM unnest(@ids, @counts, @lasts)` per batch instead of one `UPDATE` per link. Spread traffic was paying hundreds of round trips per 500-click batch. | **~4,640 clicks/s** (1,000 links) |

Both steps together: about **3.9×** faster on a hot link and **2.4×** on spread traffic. The writer is now faster than
the peak redirect rate. After a 45-second burst at full load, the Redis backlog drains in 5–20 seconds, down from over a minute.

Peak redirects per second dropped somewhat after step 1 (for example `spread` 5,114/s → 3,409/s). This is expected, not
a regression: the writer now uses its share of the 4 shared cores *during* the test instead of falling behind. With the
app and its database on separate machines, both would rise.

## Not done yet (and why)

- **Scanner traffic** (`notfound`) is the slowest path: every random code is a cache miss and a database lookup.
  A Bloom filter of existing codes in memory would answer most misses without Postgres. It is worth adding if scanners
  ever become a real load. At 2,300 misses/s on shared hardware, they are not one yet.
- **`COPY` for click inserts** would make the writer faster still, but it is not needed while the writer already
  outpaces redirects.
- **Partitioning `click_events` by month** helps once the table holds tens of millions of rows (retention deletes become
  `DROP PARTITION`). Not needed at the current size.

## Run it yourself

```bash
# 1. Start the stack (or point BASE_URL at a staging server you own — never at someone else's).
docker compose up -d --build

# 2. Create the 1,000 test links (needs a Pro account or raised limits; see the bulk API in /developers).

# 3. Run a scenario.
docker run --rm -i --network host -e BASE_URL=http://localhost:8080 -e SCENARIO=mixed grafana/k6 run - < tests/load/redirect.js
```

Watch it live on the Grafana dashboard (`deploy/grafana/gon-dashboard.json`):

![Grafana during a load test](screenshots/grafana.png)

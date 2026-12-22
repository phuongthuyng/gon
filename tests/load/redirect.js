// Load test for the redirect hot path.
//
//   docker run --rm -i --network host -e BASE_URL=http://localhost:8080 -e SCENARIO=mixed grafana/k6 run - < tests/load/redirect.js
//
// SCENARIO:
//   hot      every request hits one link (best case: always in the in-process cache)
//   spread   random link among load-0 … load-999 (create them first, see docs/PERFORMANCE.md)
//   notfound random codes that do not exist (scanner traffic; misses are cached too)
//   mixed    80% spread, 10% not found, 10% preview API
// VUS (default 50) concurrent virtual users, DURATION (default 60s) at full load.
import http from 'k6/http'
import { check } from 'k6'
import { Counter } from 'k6/metrics'

const BASE = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '')
const SCENARIO = __ENV.SCENARIO || 'mixed'
const VUS = Number(__ENV.VUS || 50)
const DURATION = __ENV.DURATION || '60s'
const LINKS = Number(__ENV.LINKS || 1000)
const unexpected = new Counter('unexpected_status')

export const options = {
  scenarios: {
    load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: VUS },
        { duration: DURATION, target: VUS },
        { duration: '5s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{kind:redirect}': ['p(95)<50'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

// Redirects are not followed: we measure Gọn, not example.com.
const params = (kind) => ({ redirects: 0, tags: { kind }, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 k6' } })
const rnd = (n) => Math.floor(Math.random() * n)

function redirect(code) {
  const r = http.get(`${BASE}/${code}`, params('redirect'))
  if (!check(r, { '302 to destination': (x) => x.status === 302 && (x.headers.Location || '').startsWith('https://example.com/') })) unexpected.add(1)
}

function notFound() {
  const r = http.get(`${BASE}/nx${rnd(1e9).toString(36)}`, params('not_found'))
  if (!check(r, { '302 to not-found page': (x) => x.status === 302 && (x.headers.Location || '').includes('/not-found') })) unexpected.add(1)
}

function preview() {
  const r = http.get(`${BASE}/api/v1/public/links/load-${rnd(LINKS)}`, params('preview_api'))
  if (!check(r, { 'preview 200': (x) => x.status === 200 })) unexpected.add(1)
}

export default function () {
  if (SCENARIO === 'hot') return redirect('load-0')
  if (SCENARIO === 'spread') return redirect(`load-${rnd(LINKS)}`)
  if (SCENARIO === 'notfound') return notFound()
  const p = Math.random()
  if (p < 0.8) redirect(`load-${rnd(LINKS)}`)
  else if (p < 0.9) notFound()
  else preview()
}

export function handleSummary(data) {
  const m = data.metrics
  const line = (name) => {
    const v = m[name]?.values
    return v ? `${name}: avg ${v.avg?.toFixed(2)}ms, p50 ${v.med?.toFixed(2)}ms, p95 ${v['p(95)']?.toFixed(2)}ms, p99 ${v['p(99)']?.toFixed(2)}ms` : `${name}: -`
  }
  const text = [
    `scenario=${SCENARIO} vus=${VUS} duration=${DURATION}`,
    `requests: ${m.http_reqs.values.count} (${m.http_reqs.values.rate.toFixed(0)}/s), failed: ${(m.http_req_failed.values.rate * 100).toFixed(2)}%, unexpected: ${m.unexpected_status?.values.count ?? 0}`,
    line('http_req_duration'),
    line('http_req_duration{kind:redirect}'),
  ].join('\n')
  return { stdout: text + '\n', [`/out/summary-${SCENARIO}.json`]: JSON.stringify(data, null, 2) }
}

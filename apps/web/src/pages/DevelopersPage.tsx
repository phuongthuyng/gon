import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { toast } from 'sonner'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader'
import { usePageTitle } from '@/lib/usePageTitle'

const BASE = typeof window === 'undefined' ? 'https://gon-link.tech' : window.location.origin

function Code({ children, lang }: { children: string; lang?: string }) {
  return (
    <div className="relative mt-3 overflow-hidden rounded-md bg-[#0d0d1a]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-1.5 text-xs text-white/50">
        <span>{lang ?? 'bash'}</span>
        <button type="button" className="flex items-center gap-1 hover:text-white" onClick={() => navigator.clipboard.writeText(children).then(() => toast.success('Đã sao chép'))}>
          <Copy className="size-3.5" /> Sao chép
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-6 text-white/90">
        <code>{children}</code>
      </pre>
    </div>
  )
}

function Endpoint({ method, path, children }: { method: string; path: string; children: ReactNode }) {
  const tone = method === 'GET' ? 'bg-info-subtle text-fg-info' : method === 'DELETE' ? 'bg-danger-subtle text-fg-danger' : 'bg-success-subtle text-fg-success'
  return (
    <div className="mt-6 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
        <span className={`rounded-sm px-2 py-0.5 font-bold ${tone}`}>{method}</span>
        <span className="font-semibold text-fg">{path}</span>
      </div>
      <div className="mt-2 text-sm">{children}</div>
    </div>
  )
}

export function DevelopersPage() {
  usePageTitle('API cho nhà phát triển')
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <article className="container-page max-w-3xl py-16 text-[15px] leading-7 text-fg-secondary [&_h2]:mt-12 [&_h2]:mb-2 [&_h2]:text-h4 [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_strong]:text-fg [&_code:not(pre_code)]:rounded-sm [&_code:not(pre_code)]:bg-canvas [&_code:not(pre_code)]:px-1.5 [&_code:not(pre_code)]:font-mono [&_code:not(pre_code)]:text-[13px] [&_code:not(pre_code)]:text-fg">
        <p className="text-sm font-semibold text-fg-brand">Gọn API v1</p>
        <h1 className="text-h1 font-bold text-fg">API cho nhà phát triển</h1>
        <p>
          Tạo link rút gọn, xem thống kê và nhận thông báo mỗi lượt nhấp từ hệ thống của bạn: website bán hàng, Google Sheets, Zapier, n8n hay ứng
          dụng riêng. API dùng JSON, địa chỉ gốc là <code>{BASE}/api/v1</code>.
        </p>

        <h2>1. Lấy khoá API</h2>
        <p>
          Đăng nhập, vào{' '}
          <RouterLink to="/settings/developer" className="font-semibold text-fg-brand hover:underline">
            Cài đặt → Nhà phát triển
          </RouterLink>{' '}
          và bấm <strong>Tạo khoá</strong>. Khoá có dạng <code>gon_…</code> và chỉ hiện một lần. Mỗi tài khoản có tối đa 5 khoá. Gửi khoá trong header:
        </p>
        <Code>{`Authorization: Bearer gon_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
# hoặc
X-Api-Key: gon_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}</Code>
        <p>
          Khoá API dùng được cho các đường dẫn <code>/api/v1/links</code> và <code>/api/v1/stats</code>, với hạn mức của gói hiện tại của bạn (gói
          Miễn phí: 50 link mỗi tháng). Đừng để khoá trong mã chạy trên trình duyệt hoặc ứng dụng điện thoại: ai xem được mã đều lấy được khoá.
        </p>

        <h2>2. Rút gọn một link</h2>
        <Endpoint method="POST" path="/api/v1/links">
          Trường: <code>url</code> (bắt buộc), <code>title</code>, <code>alias</code>, <code>openInApp</code>, <code>trackPixels</code>,{' '}
          <code>tags</code> (tối đa 5 thẻ), <code>maxClicks</code> (1 = link dùng một lần), <code>targets</code> (tối đa 5 quy tắc{' '}
          <code>{'{ kind: "os" | "country", value: "ios" | "android" | "windows" | "macos" | "VN"…, url }'}</code>); gói Pro thêm{' '}
          <code>expiresAt</code> (ISO 8601) và <code>password</code>.
        </Endpoint>
        <Code>{`curl -X POST ${BASE}/api/v1/links \\
  -H "Authorization: Bearer $GON_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://shopee.vn/san-pham-123","title":"Áo thun","alias":"ao-thun"}'`}</Code>
        <Code lang="json">{`{
  "id": "0193f0c2-…",
  "code": "ao-thun",
  "shortUrl": "${BASE}/ao-thun",
  "originalUrl": "https://shopee.vn/san-pham-123",
  "title": "Áo thun",
  "clicks": 0,
  "appName": "Shopee",
  …
}`}</Code>

        <h2>3. Rút gọn hàng loạt</h2>
        <Endpoint method="POST" path="/api/v1/links/bulk">
          Tối đa 50 dòng (gói Pro: 1.000) mỗi lần. Dòng lỗi không làm hỏng các dòng khác; kết quả trả về theo đúng thứ tự.
        </Endpoint>
        <Code>{`curl -X POST ${BASE}/api/v1/links/bulk \\
  -H "Authorization: Bearer $GON_API_KEY" -H "Content-Type: application/json" \\
  -d '{"rows":[{"url":"https://a.vn/1"},{"url":"https://a.vn/2","alias":"sp-2"}]}'

# → {"created":2,"failed":0,"results":[{"row":1,"url":"…","link":{…},"code":null,"error":null}, …]}`}</Code>

        <h2>4. Quản lý link</h2>
        <Endpoint method="GET" path="/api/v1/links?page=1&pageSize=10&q=&status=">
          Danh sách link của bạn, mới nhất trước. <code>status</code>: <code>active</code>, <code>expiring</code> (sắp hết hạn), <code>expired</code> (hết hạn hoặc đã tắt); <code>q</code>: tìm theo
          mã, tiêu đề, đích đến; <code>tag</code>: lọc theo thẻ.
        </Endpoint>
        <Endpoint method="GET" path="/api/v1/links/tags">
          Các thẻ bạn đã dùng, kèm số link mỗi thẻ.
        </Endpoint>
        <Endpoint method="GET" path="/api/v1/links/{id}">
          Chi tiết một link.
        </Endpoint>
        <Endpoint method="PATCH" path="/api/v1/links/{id}">
          Sửa đích đến, tiêu đề, alias, thẻ, giới hạn lượt (<code>clearMaxClicks: true</code> để bỏ giới hạn) hoặc quy tắc (<code>targets: []</code>{' '}
          để xoá hết). Chỉ gửi những trường muốn đổi.
        </Endpoint>
        <Endpoint method="DELETE" path="/api/v1/links/{id}">
          Xoá link (không khôi phục được).
        </Endpoint>

        <h2>5. Thống kê</h2>
        <Endpoint method="GET" path="/api/v1/links/{id}/stats?days=30">
          Lượt nhấp theo ngày, quốc gia, thiết bị, trình duyệt, nguồn truy cập. <code>days</code>: số ngày gần nhất (gói Miễn phí xem tối đa 30
          ngày).
        </Endpoint>
        <Endpoint method="GET" path="/api/v1/links/{id}/export.csv?days=30">
          Tải lượt nhấp dạng CSV.
        </Endpoint>

        <h2>6. Webhook mỗi lượt nhấp</h2>
        <p>
          Nhập địa chỉ https của bạn ở{' '}
          <RouterLink to="/settings/developer" className="font-semibold text-fg-brand hover:underline">
            Cài đặt → Nhà phát triển
          </RouterLink>
          . Mỗi lượt nhấp (trừ bot), Gọn gửi <code>POST</code> với nội dung:
        </p>
        <Code lang="json">{`{
  "type": "link.clicked",
  "id": "clk_123456",
  "createdAt": "2026-12-18T08:30:00+00:00",
  "link": { "id": "…", "code": "ao-thun", "shortUrl": "${BASE}/ao-thun", "url": "https://shopee.vn/…", "title": "Áo thun" },
  "click": { "country": "VN", "city": "Hà Nội", "device": "mobile", "browser": "Chrome", "os": "Android",
             "source": "Facebook", "referrerHost": "m.facebook.com" }
}`}</Code>
        <p>
          Máy chủ của bạn cần trả về mã 2xx trong 5 giây; nếu không, Gọn thử lại một lần sau 2 giây rồi bỏ qua. Không có địa chỉ IP người nhấp trong
          webhook. Mỗi yêu cầu có header <code>Gon-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>, với <code>v1</code> là HMAC-SHA256 của chuỗi{' '}
          <code>{'{t}.{nội dung}'}</code> bằng khoá ký của bạn. Kiểm tra chữ ký trước khi tin dữ liệu:
        </p>
        <Code lang="javascript (Node.js / Express)">{`import crypto from 'node:crypto'
import express from 'express'

const app = express()
app.post('/gon-webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const header = req.get('Gon-Signature') ?? ''
  const { t, v1 } = Object.fromEntries(header.split(',').map((p) => p.split('=')))
  const expected = crypto.createHmac('sha256', process.env.GON_WEBHOOK_SECRET)
    .update(\`\${t}.\${req.body}\`).digest('hex')
  const fresh = Math.abs(Date.now() / 1000 - Number(t)) < 300
  if (!fresh || !v1 || !crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected)))
    return res.sendStatus(401)

  const event = JSON.parse(req.body)
  console.log('Click on', event.link.code, 'from', event.click.country)
  res.sendStatus(204)
})`}</Code>

        <h2>7. Lỗi và giới hạn</h2>
        <ul>
          <li>
            Lỗi trả về theo chuẩn <code>application/problem+json</code>, có trường <code>code</code> (ví dụ <code>invalid_url</code>,{' '}
            <code>alias_unavailable</code>, <code>quota_exceeded</code>, <code>blocked_domain</code>).
          </li>
          <li>
            <code>401</code>: thiếu khoá, khoá sai hoặc đã thu hồi. <code>403</code>: tính năng cần gói Pro hoặc đã hết hạn mức tháng.
          </li>
          <li>
            <code>429</code>: gọi quá nhanh (mặc định 30 lần tạo link mỗi phút cho mỗi tài khoản). Hãy đợi theo header <code>Retry-After</code>.
          </li>
        </ul>
        <p className="mt-10 text-sm">
          Cần thêm tính năng cho API? Hãy{' '}
          <RouterLink to="/report" className="font-semibold text-fg-brand hover:underline">
            nhắn cho chúng tôi
          </RouterLink>
          .
        </p>
      </article>
      <SiteFooter />
    </div>
  )
}

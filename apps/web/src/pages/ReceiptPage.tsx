import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Printer } from 'lucide-react'
import { Link as RouterLink, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { Skeleton } from '@/components/ui/misc'
import { api } from '@/lib/api'
import { formatDateTime, formatVnd } from '@/lib/format'
import { usePageTitle } from '@/lib/usePageTitle'

type Receipt = {
  orderCode: number
  amount: number
  months: number
  plan: string
  createdAt: string
  paidAt: string
  buyerName: string
  buyerEmail: string
  seller: { name: string; address: string | null; taxCode: string | null; email: string | null }
}

/** Printable payment receipt (biên nhận). Print → "Save as PDF" gives the user a file. */
export function ReceiptPage() {
  const { orderCode = '' } = useParams()
  usePageTitle(`Biên nhận #${orderCode}`)
  const receipt = useQuery({ queryKey: ['receipt', orderCode], queryFn: () => api<Receipt>(`/billing/payments/${orderCode}/receipt`) })
  const r = receipt.data

  return (
    <div className="min-h-dvh bg-canvas py-10 print:bg-white print:py-0">
      <div className="mx-auto flex max-w-2xl justify-between px-4 pb-4 print:hidden">
        <Button variant="ghost" asChild>
          <RouterLink to="/settings/billing">
            <ArrowLeft /> Quay lại
          </RouterLink>
        </Button>
        <Button onClick={() => window.print()} disabled={!r}>
          <Printer /> In / Lưu PDF
        </Button>
      </div>
      <article className="mx-auto max-w-2xl rounded-lg border border-line bg-surface p-10 text-sm text-fg print:border-0 print:p-0">
        {receipt.isPending ? <Skeleton className="h-96" /> : null}
        {receipt.isError ? <p className="text-fg-danger">Không tìm thấy giao dịch này.</p> : null}
        {r ? (
          <>
            <div className="flex items-start justify-between gap-6">
              <div>
                <Logo />
                <div className="mt-3 text-fg-secondary">
                  <div className="font-semibold text-fg">{r.seller.name}</div>
                  {r.seller.address ? <div>{r.seller.address}</div> : null}
                  {r.seller.taxCode ? <div>MST: {r.seller.taxCode}</div> : null}
                  {r.seller.email ? <div>{r.seller.email}</div> : null}
                </div>
              </div>
              <div className="text-right">
                <h1 className="text-2xl font-bold">Biên nhận thanh toán</h1>
                <div className="mt-1 text-fg-secondary">Mã đơn #{r.orderCode}</div>
                <div className="text-fg-secondary">{formatDateTime(r.paidAt)}</div>
              </div>
            </div>

            <div className="mt-8 rounded-md bg-canvas p-4">
              <div className="text-xs font-semibold tracking-wide text-fg-tertiary uppercase">Khách hàng</div>
              <div className="mt-1 font-semibold">{r.buyerName}</div>
              <div className="text-fg-secondary">{r.buyerEmail}</div>
            </div>

            <table className="mt-8 w-full">
              <thead className="border-b border-line text-left text-xs text-fg-tertiary">
                <tr>
                  <th className="pb-2 font-semibold">Nội dung</th>
                  <th className="pb-2 text-right font-semibold">Số tiền</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line">
                  <td className="py-3">
                    Gọn {r.plan === 'pro' ? 'Pro' : r.plan} – {r.months} tháng
                  </td>
                  <td className="py-3 text-right">{formatVnd(r.amount)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-3 text-right font-semibold">Tổng đã thanh toán</td>
                  <td className="pt-3 text-right text-lg font-bold">{formatVnd(r.amount)}</td>
                </tr>
              </tfoot>
            </table>

            <p className="mt-10 text-xs text-fg-tertiary">
              Thanh toán qua PayOS (chuyển khoản VietQR). Đây là biên nhận xác nhận bạn đã thanh toán, không phải hoá đơn giá trị gia tăng (VAT).
            </p>
          </>
        ) : null}
      </article>
    </div>
  )
}

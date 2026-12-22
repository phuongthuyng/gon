import type { ReactNode } from 'react'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader'
import { contactEmail } from '@/lib/config'
import { usePageTitle } from '@/lib/usePageTitle'

const UPDATED = '18/12/2026'

function Contact() {
  return contactEmail ? (
    <>
      gửi về <a href={`mailto:${contactEmail}`} className="text-fg-brand underline">{contactEmail}</a>
    </>
  ) : (
    <>
      gửi qua trang <a href="/report" className="text-fg-brand underline">Liên hệ & báo cáo</a>
    </>
  )
}

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <article className="container-page max-w-3xl py-16 text-[15px] leading-7 text-fg-secondary [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-h4 [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_strong]:text-fg">
        <h1 className="text-h1 font-bold text-fg">{title}</h1>
        <p className="text-sm text-fg-tertiary">Cập nhật lần cuối: {UPDATED}</p>
        {children}
      </article>
      <SiteFooter />
    </div>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Điều khoản sử dụng">
      <p>
        Chào mừng bạn đến với <strong>Gọn</strong> – dịch vụ rút gọn đường dẫn, tạo mã QR và thống kê lượt nhấp. Khi truy cập hoặc sử dụng Gọn, bạn đồng ý tuân thủ
        các điều khoản dưới đây.
      </p>
      <h2>1. Tài khoản</h2>
      <ul>
        <li>Bạn phải từ đủ 16 tuổi trở lên hoặc có sự đồng ý của cha mẹ/người giám hộ.</li>
        <li>Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và mọi hoạt động diễn ra trên tài khoản của mình.</li>
        <li>Thông tin bạn cung cấp khi đăng ký phải chính xác và được cập nhật khi có thay đổi.</li>
      </ul>
      <h2>2. Nội dung bị cấm</h2>
      <p>Bạn không được dùng Gọn để rút gọn, chia sẻ hoặc che giấu đường dẫn tới:</p>
      <ul>
        <li>Trang lừa đảo, giả mạo (phishing), chiếm đoạt tài khoản hoặc tài sản;</li>
        <li>Phần mềm độc hại, virus, mã khai thác lỗ hổng;</li>
        <li>Nội dung vi phạm pháp luật Việt Nam, xâm phạm quyền sở hữu trí tuệ, nội dung khiêu dâm trẻ em, bạo lực, kích động thù địch;</li>
        <li>Thư rác (spam) hoặc các hành vi gây quá tải hệ thống.</li>
      </ul>
      <p>
        Chúng tôi tự động kiểm tra đường dẫn bằng Google Safe Browsing và có quyền khoá link, tạm ngưng hoặc chấm dứt tài khoản vi phạm mà không cần báo trước. Bạn có thể
        báo cáo link vi phạm tại trang <a href="/report" className="text-fg-brand underline">Báo cáo link xấu</a>.
      </p>
      <h2>3. Gói dịch vụ và thanh toán</h2>
      <ul>
        <li>Gói Miễn phí cho phép tạo tối đa 50 link mỗi tháng và xem thống kê 30 ngày gần nhất.</li>
        <li>Gói Pro được thanh toán trước theo kỳ (1, 6 hoặc 12 tháng) qua cổng PayOS. Gói không tự động gia hạn.</li>
        <li>Phí đã thanh toán không được hoàn lại, trừ trường hợp dịch vụ gián đoạn do lỗi của chúng tôi kéo dài quá 72 giờ liên tục.</li>
        <li>Khi gói Pro hết hạn, link đã tạo vẫn hoạt động nhưng các tính năng Pro sẽ bị giới hạn. Chúng tôi gửi email nhắc trước 7 ngày.</li>
        <li>Sau mỗi lần thanh toán, bạn xem và in biên nhận tại Cài đặt › Gói &amp; thanh toán. Biên nhận không phải hoá đơn giá trị gia tăng.</li>
      </ul>
      <h2>4. Trang Link in bio, API và công cụ đo lường</h2>
      <ul>
        <li>Nội dung trên trang Link in bio (tên, giới thiệu, ảnh, các link) do bạn đăng và chịu trách nhiệm, cũng phải tuân thủ mục 2.</li>
        <li>
          Khoá API và webhook chỉ dùng cho tài khoản của bạn. Không chia sẻ khoá, không vượt giới hạn tốc độ, không dùng API để tạo link hàng loạt nhằm spam. Chúng tôi có
          thể thu hồi khoá bị lạm dụng.
        </li>
        <li>
          Khi bật Facebook Pixel hoặc TikTok Pixel cho link, <strong>bạn là bên kiểm soát dữ liệu</strong> của người nhấp vào link: bạn phải thông báo và xin sự đồng ý
          của họ khi pháp luật yêu cầu. Gọn chỉ hiển thị thông báo ngắn trên trang chuyển hướng và xử lý theo chỉ dẫn của bạn.
        </li>
      </ul>
      <h2>5. Tính sẵn sàng của dịch vụ</h2>
      <p>
        Chúng tôi nỗ lực duy trì dịch vụ hoạt động liên tục nhưng không cam kết dịch vụ không bao giờ gián đoạn. Link do khách vãng lai (không đăng nhập) tạo có thể bị xoá
        nếu không có lượt truy cập trong 12 tháng.
      </p>
      <h2>6. Giới hạn trách nhiệm</h2>
      <p>
        Gọn không chịu trách nhiệm về nội dung của các trang đích mà người dùng rút gọn. Trong phạm vi pháp luật cho phép, trách nhiệm của chúng tôi giới hạn ở số tiền bạn
        đã thanh toán trong 3 tháng gần nhất.
      </p>
      <h2>7. Thay đổi điều khoản</h2>
      <p>Khi điều khoản thay đổi đáng kể, chúng tôi sẽ thông báo qua email hoặc trên ứng dụng ít nhất 7 ngày trước khi có hiệu lực.</p>
      <h2>8. Luật áp dụng</h2>
      <p>Điều khoản này được điều chỉnh bởi pháp luật Việt Nam. Tranh chấp phát sinh được ưu tiên giải quyết bằng thương lượng, sau đó tại Toà án có thẩm quyền.</p>
      <h2>9. Liên hệ</h2>
      <p>
        Mọi thắc mắc vui lòng <Contact />.
      </p>
    </LegalLayout>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Chính sách bảo mật">
      <p>
        Chính sách này cho biết Gọn thu thập dữ liệu cá nhân nào, dùng để làm gì, chia sẻ với ai và bạn có quyền gì. Chính sách được xây dựng theo{' '}
        <strong>Nghị định 13/2023/NĐ-CP</strong> về bảo vệ dữ liệu cá nhân và các quy định pháp luật Việt Nam có liên quan.
      </p>
      <p>
        <strong>Bên Kiểm soát và xử lý dữ liệu:</strong> Gọn (gon-link.tech). Liên hệ về dữ liệu cá nhân: <Contact />.
      </p>

      <h2>1. Dữ liệu chúng tôi thu thập</h2>
      <p>Gọn chỉ thu thập <strong>dữ liệu cá nhân cơ bản</strong>, không thu thập dữ liệu cá nhân nhạy cảm.</p>
      <ul>
        <li>
          <strong>Tài khoản:</strong> họ tên, email, ngôn ngữ, ảnh đại diện (khi đăng nhập bằng Google). Mật khẩu được băm một chiều. Nếu bạn bật xác thực 2 lớp, chúng tôi lưu khoá bí mật
          và mã khôi phục để kiểm tra mã bạn nhập.
        </li>
        <li>
          <strong>Phiên đăng nhập:</strong> địa chỉ IP và thông tin trình duyệt/thiết bị của <em>bạn</em> khi đăng nhập, để hiện danh sách thiết bị và phát hiện đăng
          nhập lạ.
        </li>
        <li>
          <strong>Nội dung bạn tạo:</strong> link gốc, tiêu đề, alias, hạn dùng, trang Link in bio, ID pixel quảng cáo, địa chỉ webhook. Khoá API chỉ được lưu dạng băm.
        </li>
        <li>
          <strong>Lượt nhấp vào link:</strong> thời điểm, trang giới thiệu, loại thiết bị, trình duyệt, hệ điều hành, quốc gia/thành phố ước tính.{' '}
          <strong>Không lưu địa chỉ IP người nhấp</strong>: IP chỉ dùng tức thời để ước tính vị trí và tạo một mã băm không thể đảo ngược để đếm người truy cập duy nhất.
        </li>
        <li>
          <strong>Thanh toán:</strong> mã đơn, số tiền, thời điểm. Thông tin tài khoản ngân hàng do PayOS và ngân hàng xử lý, Gọn không nhận.
        </li>
      </ul>

      <h2>2. Mục đích và cơ sở xử lý</h2>
      <ul>
        <li>Cung cấp dịch vụ rút gọn, chuyển hướng, mã QR, trang Link in bio, API và thống kê (thực hiện hợp đồng với bạn);</li>
        <li>Bảo mật tài khoản, chống lừa đảo, spam và lạm dụng; khoá link vi phạm (lợi ích hợp pháp, nghĩa vụ pháp lý);</li>
        <li>Gửi email cần thiết: xác nhận email, đặt lại mật khẩu, cảnh báo link sắp hết hạn, nhắc gia hạn, biên nhận;</li>
        <li>Gửi báo cáo tuần (bạn tắt được tại Cài đặt › Tích hợp hoặc bằng liên kết trong email);</li>
        <li>Cải thiện sản phẩm dựa trên số liệu sử dụng tổng hợp (chỉ khi bạn đồng ý).</li>
      </ul>
      <p>
        Bạn đồng ý với việc xử lý dữ liệu khi tạo tài khoản. Bạn có thể rút lại sự đồng ý bất cứ lúc nào bằng cách xoá tài khoản hoặc liên hệ chúng tôi; việc rút lại
        không ảnh hưởng tới việc xử lý đã thực hiện trước đó.
      </p>

      <h2>3. Pixel quảng cáo trên link của người dùng</h2>
      <p>
        Chủ link có thể gắn Facebook Pixel hoặc TikTok Pixel. Khi đó, trang chuyển hướng tải mã của Facebook/TikTok, và các nền tảng này có thể nhận thông tin về lượt truy
        cập (ví dụ IP, trình duyệt, cookie của họ) theo chính sách riêng của họ. Trang chuyển hướng luôn hiện thông báo về việc này. Với dữ liệu đó, chủ link là bên kiểm
        soát dữ liệu; Gọn xử lý theo chỉ dẫn của họ. Gọn không bao giờ gắn pixel cho mục đích quảng cáo của chính mình.
      </p>

      <h2>4. Chia sẻ dữ liệu và chuyển dữ liệu ra nước ngoài</h2>
      <p>Chúng tôi không bán dữ liệu cá nhân. Dữ liệu chỉ được chia sẻ với các nhà cung cấp giúp vận hành dịch vụ:</p>
      <ul>
        <li>Vercel, Render, Cloudflare (lưu trữ và phân phối website, chống bot);</li>
        <li>Neon (cơ sở dữ liệu), Upstash (bộ nhớ đệm, nếu dùng);</li>
        <li>Resend hoặc Brevo (gửi email), PayOS (thanh toán, tại Việt Nam);</li>
        <li>Google (đăng nhập bằng Google, kiểm tra link độc hại Safe Browsing), Sentry (theo dõi lỗi), PostHog (phân tích sản phẩm, nếu bạn đồng ý);</li>
        <li>Máy chủ webhook do chính bạn cấu hình (chỉ nhận thông tin lượt nhấp vào link của bạn, không có IP).</li>
      </ul>
      <p>
        Phần lớn các nhà cung cấp trên đặt máy chủ ngoài Việt Nam (như Hoa Kỳ, Liên minh châu Âu, Singapore), nên dữ liệu của bạn được chuyển ra nước ngoài. Chúng tôi chỉ
        chọn nhà cung cấp có cam kết bảo mật, giới hạn dữ liệu chuyển đi ở mức cần thiết, và lập, lưu giữ hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài theo quy
        định. Chúng tôi cũng cung cấp dữ liệu cho cơ quan nhà nước có thẩm quyền khi pháp luật yêu cầu.
      </p>

      <h2>5. Thời gian lưu trữ</h2>
      <ul>
        <li>Dữ liệu tài khoản và link: đến khi bạn xoá tài khoản hoặc xoá link.</li>
        <li>Chi tiết lượt nhấp: tối đa 24 tháng. Phiên đăng nhập: hết hạn sau tối đa 30 ngày không dùng.</li>
        <li>Khi bạn xoá tài khoản, link, thống kê, trang bio, khoá API và webhook bị xoá trong vòng 30 ngày; dữ liệu thanh toán được giữ theo thời hạn kế toán bắt buộc.</li>
      </ul>

      <h2>6. Quyền của bạn</h2>
      <p>Theo Nghị định 13/2023/NĐ-CP, bạn có quyền:</p>
      <ul>
        <li>Được biết về hoạt động xử lý dữ liệu; đồng ý hoặc không đồng ý; rút lại sự đồng ý;</li>
        <li>Truy cập, xem và chỉnh sửa dữ liệu (Cài đặt › Hồ sơ); yêu cầu cung cấp bản sao dữ liệu; xuất thống kê ra CSV;</li>
        <li>Xoá dữ liệu: tự xoá tại Cài đặt › Bảo mật › Xoá tài khoản;</li>
        <li>Yêu cầu hạn chế xử lý; phản đối xử lý (ví dụ tắt báo cáo tuần);</li>
        <li>Khiếu nại, tố cáo, khởi kiện; yêu cầu bồi thường thiệt hại; tự bảo vệ theo quy định của pháp luật.</li>
      </ul>
      <p>Chúng tôi phản hồi yêu cầu trong vòng 72 giờ và hoàn tất trong thời hạn pháp luật quy định.</p>

      <h2>7. Trẻ em</h2>
      <p>
        Gọn dành cho người từ đủ 16 tuổi. Người dưới 16 tuổi chỉ được dùng khi có sự đồng ý của cha mẹ hoặc người giám hộ. Nếu phát hiện tài khoản của trẻ em chưa có sự
        đồng ý này, chúng tôi sẽ xoá dữ liệu liên quan.
      </p>

      <h2>8. Cookie</h2>
      <p>
        Gọn dùng một cookie bắt buộc (<code>gon_rt</code>, HttpOnly) để giữ phiên đăng nhập. Cookie và công cụ phân tích sản phẩm chỉ chạy khi bạn đồng ý. Pixel của chủ
        link (mục 3) chỉ có trên trang chuyển hướng của những link bật tính năng này.
      </p>

      <h2>9. Bảo mật và sự cố</h2>
      <p>
        Dữ liệu được truyền qua HTTPS; mật khẩu và khoá API được băm; bạn có thể bật xác thực 2 lớp và đăng xuất từng thiết bị. Quyền quản trị chỉ cấp cho
        tài khoản đã xác minh email; các thao tác khoá tài khoản và khoá link được ghi nhật ký. Nếu xảy ra vi phạm dữ liệu cá nhân, chúng tôi thông báo cho cơ quan chuyên trách bảo vệ dữ liệu
        cá nhân (Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao – Bộ Công an) trong vòng 72 giờ và thông báo cho bạn nếu bạn bị ảnh hưởng.
      </p>

      <h2>10. Thay đổi chính sách</h2>
      <p>Khi chính sách thay đổi đáng kể, chúng tôi thông báo qua email hoặc trong ứng dụng ít nhất 7 ngày trước khi áp dụng.</p>

      <h2>11. Liên hệ</h2>
      <p>
        Mọi yêu cầu về dữ liệu cá nhân, vui lòng <Contact />.
      </p>
    </LegalLayout>
  )
}

import {
  Ban,
  Flag,
  Globe,
  Link2,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  Pagination,
  Segmented,
  Skeleton,
} from "@/components/ui/misc";
import {
  adminApi,
  useAdminAction,
  useAdminLinks,
  useAdminOverview,
  useAdminReports,
  useAdminUsers,
  useAdminUserStats,
  useBlockedDomains,
} from "@/features/admin/api";
import { useAuth } from "@/lib/auth";
import { toastError } from "@/lib/errors";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

// The admin area is for the site owner only, so it is written in Vietnamese without translations.
const TABS = [
  { value: "reports", label: "Báo cáo vi phạm", icon: Flag },
  { value: "links", label: "Link", icon: Link2 },
  { value: "users", label: "Người dùng", icon: Users },
  { value: "domains", label: "Tên miền bị chặn", icon: Globe },
] as const;
type Tab = (typeof TABS)[number]["value"];

const ask = (msg: string) => {
  const r = window.prompt(msg);
  return r === null ? null : r.trim();
};

export function AdminPage() {
  usePageTitle("Quản trị");
  const { isAdmin } = useAuth();
  const { tab = "reports" } = useParams();
  const navigate = useNavigate();
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  const current = (TABS.some((t) => t.value === tab) ? tab : "reports") as Tab;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="size-7 text-fg-brand" />
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.24px]">Quản trị</h1>
          <p className="text-sm text-fg-secondary">
            Chỉ tài khoản có email trong Admin__Emails (đã xác minh) mới thấy
            trang này.
          </p>
        </div>
      </div>
      <Overview />
      <div className="overflow-x-auto">
        <Segmented
          value={current}
          onChange={(v) => navigate(`/admin/${v}`)}
          options={TABS.map((t) => ({ value: t.value, label: t.label }))}
        />
      </div>
      {current === "reports" ? (
        <ReportsTab />
      ) : current === "links" ? (
        <LinksTab />
      ) : current === "users" ? (
        <UsersTab />
      ) : (
        <DomainsTab />
      )}
    </div>
  );
}

function Overview() {
  const o = useAdminOverview();
  const u = useAdminUserStats();
  if (!o.data || !u.data) return <Skeleton className="h-28 rounded-lg" />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        icon={<Users />}
        label="Người dùng"
        value={formatNumber(u.data.users)}
        caption={`+${u.data.newLast7Days} trong 7 ngày · ${u.data.pro} Pro`}
      />
      <StatCard
        icon={<Link2 />}
        label="Link"
        value={formatNumber(o.data.links)}
        caption={`+${o.data.linksLast7Days} trong 7 ngày`}
      />
      <StatCard
        icon={<Flag />}
        label="Báo cáo chờ xử lý"
        value={formatNumber(o.data.openReports)}
        caption={`${o.data.disabledLinks} link đã khoá`}
      />
      <StatCard
        icon={<Globe />}
        label="Lượt nhấp hôm nay"
        value={formatNumber(o.data.clicksToday)}
        caption={`${o.data.blockedDomains} tên miền bị chặn`}
      />
    </div>
  );
}

function ReportsTab() {
  const [status, setStatus] = useState("open");
  const reports = useAdminReports(status);
  const resolve = useAdminAction(
    ({ id, action }: { id: string; action: "disable" | "dismiss" }) =>
      adminApi.resolveReport(id, action),
  );
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Báo cáo từ người dùng</CardTitle>
        <Segmented
          size="sm"
          value={status}
          onChange={setStatus}
          options={[
            { value: "open", label: "Chờ xử lý" },
            { value: "actioned", label: "Đã khoá link" },
            { value: "dismissed", label: "Đã bỏ qua" },
          ]}
        />
      </CardHeader>
      <CardBody className="flex flex-col divide-y divide-line">
        {reports.isPending ? <Skeleton className="h-40" /> : null}
        {reports.data?.length === 0 ? (
          <EmptyState icon={<Flag />} title="Không có báo cáo nào" />
        ) : null}
        {reports.data?.map((r) => (
          <div
            key={r.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold">/{r.code}</span>
                <Badge tone="danger">{r.reason}</Badge>
                {r.linkDisabled ? <Badge>Link đã khoá</Badge> : null}
                <span className="text-xs text-fg-tertiary">
                  {formatDateTime(r.createdAt)}
                </span>
              </div>
              <p className="truncate font-mono text-xs text-fg-secondary">
                {r.originalUrl ?? "Link không còn tồn tại"}
              </p>
              {r.details ? <p className="text-sm">{r.details}</p> : null}
              {r.reporterEmail ? (
                <p className="text-xs text-fg-tertiary">
                  Người báo cáo: {r.reporterEmail}
                </p>
              ) : null}
            </div>
            {status === "open" ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    resolve
                      .mutateAsync({ id: r.id, action: "disable" })
                      .then(() => toast.success("Đã khoá link"), toastError)
                  }
                >
                  <Ban /> Khoá link
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    resolve
                      .mutateAsync({ id: r.id, action: "dismiss" })
                      .then(() => toast.success("Đã bỏ qua"), toastError)
                  }
                >
                  Bỏ qua
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(draft.trim());
      }}
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        leading={<Search className="size-4" />}
        className="w-72"
      />
      <Button type="submit" variant="secondary">
        Tìm
      </Button>
    </form>
  );
}

function LinksTab() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const links = useAdminLinks({
    q,
    filter: filter === "all" ? undefined : filter,
    page,
  });
  const disable = useAdminAction(
    ({ id, reason }: { id: string; reason?: string }) =>
      adminApi.disableLink(id, reason),
  );
  const enable = useAdminAction((id: string) => adminApi.enableLink(id));
  const pages = links.data
    ? Math.max(1, Math.ceil(links.data.total / links.data.pageSize))
    : 1;
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox
          value={q}
          onChange={(v) => (setQ(v), setPage(1))}
          placeholder="Mã, URL hoặc tiêu đề"
        />
        <Segmented
          size="sm"
          value={filter}
          onChange={(v) => (setFilter(v), setPage(1))}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "reported", label: "Bị báo cáo" },
            { value: "disabled", label: "Đã khoá" },
          ]}
        />
      </CardHeader>
      <CardBody className="flex flex-col divide-y divide-line">
        {links.data?.items.length === 0 ? (
          <EmptyState icon={<Link2 />} title="Không có link nào" />
        ) : null}
        {links.data?.items.map((l) => (
          <div
            key={l.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={l.shortUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono font-semibold text-fg-brand hover:underline"
                >
                  /{l.code}
                </a>
                {l.disabledAt ? <Badge tone="danger">Đã khoá</Badge> : null}
                {l.openReports ? (
                  <Badge tone="warning">{l.openReports} báo cáo</Badge>
                ) : null}
                <span className="text-xs text-fg-tertiary">
                  {formatNumber(l.clicks)} lượt nhấp · {formatDate(l.createdAt)}{" "}
                  · {l.ownerEmail ?? (l.userId ? "người dùng" : "khách")}
                </span>
              </div>
              <p className="truncate font-mono text-xs text-fg-secondary">
                {l.originalUrl}
              </p>
              {l.disabledReason ? (
                <p className="text-xs text-fg-danger">{l.disabledReason}</p>
              ) : null}
            </div>
            {l.disabledAt ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  enable
                    .mutateAsync(l.id)
                    .then(() => toast.success("Đã mở khoá"), toastError)
                }
              >
                Mở khoá
              </Button>
            ) : (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  const reason = ask(
                    "Lý do khoá link (người truy cập sẽ thấy link bị chặn):",
                  );
                  if (reason !== null)
                    disable
                      .mutateAsync({ id: l.id, reason })
                      .then(() => toast.success("Đã khoá link"), toastError);
                }}
              >
                <Ban /> Khoá
              </Button>
            )}
          </div>
        ))}
        {pages > 1 ? (
          <Pagination
            page={page}
            pages={pages}
            onChange={setPage}
            label={(p) => `Trang ${p}`}
          />
        ) : null}
      </CardBody>
    </Card>
  );
}

function UsersTab() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const users = useAdminUsers({
    q,
    filter: filter === "all" ? undefined : filter,
    page,
  });
  const ban = useAdminAction(
    ({ id, reason }: { id: string; reason?: string }) =>
      adminApi.ban(id, reason),
  );
  const unban = useAdminAction((id: string) => adminApi.unban(id));
  const setPlan = useAdminAction(
    ({ id, months }: { id: string; months: number }) =>
      adminApi.setPlan(id, months),
  );
  const pages = users.data
    ? Math.max(1, Math.ceil(users.data.total / users.data.pageSize))
    : 1;
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox
          value={q}
          onChange={(v) => (setQ(v), setPage(1))}
          placeholder="Email hoặc tên"
        />
        <Segmented
          size="sm"
          value={filter}
          onChange={(v) => (setFilter(v), setPage(1))}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "pro", label: "Pro" },
            { value: "unverified", label: "Chưa xác minh" },
            { value: "banned", label: "Bị khoá" },
          ]}
        />
      </CardHeader>
      <CardBody className="flex flex-col divide-y divide-line">
        {users.data?.items.length === 0 ? (
          <EmptyState icon={<Users />} title="Không có người dùng nào" />
        ) : null}
        {users.data?.items.map((u) => (
          <div
            key={u.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{u.displayName}</span>
                <span className="text-sm text-fg-secondary">{u.email}</span>
                {u.plan === "pro" ? <Badge tone="brand">Pro</Badge> : null}
                {u.isAdmin ? <Badge tone="info">Admin</Badge> : null}
                {!u.emailVerified ? (
                  <Badge tone="warning">Chưa xác minh</Badge>
                ) : null}
                {u.bannedAt ? <Badge tone="danger">Bị khoá</Badge> : null}
              </div>
              <p className="text-xs text-fg-tertiary">
                Tham gia {formatDate(u.createdAt)} ·{" "}
                {u.lastLoginAt
                  ? `đăng nhập ${formatDateTime(u.lastLoginAt)}`
                  : "chưa đăng nhập lại"}
                {u.banReason ? ` · Lý do khoá: ${u.banReason}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {u.plan === "pro" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setPlan
                      .mutateAsync({ id: u.id, months: 0 })
                      .then(
                        () => toast.success("Đã chuyển về gói Miễn phí"),
                        toastError,
                      )
                  }
                >
                  Về Miễn phí
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const m = ask(
                      `Cấp gói Pro cho ${u.email} trong bao nhiêu tháng? (1–24)`,
                    );
                    if (m)
                      setPlan
                        .mutateAsync({ id: u.id, months: Number(m) })
                        .then(
                          () =>
                            toast.success(
                              "Đã cấp gói Pro. Người dùng thấy sau vài phút hoặc khi đăng nhập lại.",
                            ),
                          toastError,
                        );
                  }}
                >
                  <Sparkles /> Cấp Pro
                </Button>
              )}
              {u.isAdmin ? null : u.bannedAt ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    unban
                      .mutateAsync(u.id)
                      .then(
                        () =>
                          toast.success(
                            "Đã mở khoá tài khoản (link vẫn khoá, mở lại ở tab Link nếu cần)",
                          ),
                        toastError,
                      )
                  }
                >
                  Mở khoá
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    const reason = ask(
                      `Khoá ${u.email}? Mọi phiên đăng nhập bị thu hồi và mọi link của họ bị tắt.\nLý do:`,
                    );
                    if (reason !== null)
                      ban
                        .mutateAsync({ id: u.id, reason })
                        .then(
                          (r) =>
                            toast.success(
                              `Đã khoá tài khoản và ${r.disabled} link`,
                            ),
                          toastError,
                        );
                  }}
                >
                  <Ban /> Khoá tài khoản
                </Button>
              )}
            </div>
          </div>
        ))}
        {pages > 1 ? (
          <Pagination
            page={page}
            pages={pages}
            onChange={setPage}
            label={(p) => `Trang ${p}`}
          />
        ) : null}
      </CardBody>
    </Card>
  );
}

function DomainsTab() {
  const domains = useBlockedDomains();
  const [domain, setDomain] = useState("");
  const [reason, setReason] = useState("");
  const block = useAdminAction(() =>
    adminApi.blockDomain(domain, reason || undefined),
  );
  const unblock = useAdminAction((d: string) => adminApi.unblockDomain(d));
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Chặn tên miền</CardTitle>
          <p className="text-sm text-fg-secondary">
            Chặn cả tên miền con. Link cũ trỏ tới tên miền này bị khoá ngay,
            link mới không tạo được.
          </p>
        </div>
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!domain.trim()) return;
            block.mutateAsync(undefined).then((r) => {
              toast.success(
                `Đã chặn ${r.domain}, khoá ${r.disabledLinks} link`,
              );
              setDomain("");
              setReason("");
            }, toastError);
          }}
        >
          <Input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="vi-du-lua-dao.com"
            className="w-64 font-mono"
          />
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lý do (không bắt buộc)"
            className="w-64"
          />
          <Button type="submit" variant="danger" loading={block.isPending}>
            <Ban /> Chặn
          </Button>
        </form>
        <div className="flex flex-col divide-y divide-line">
          {domains.data?.length === 0 ? (
            <p className="text-sm text-fg-secondary">Chưa chặn tên miền nào.</p>
          ) : null}
          {domains.data?.map((d) => (
            <div key={d.domain} className="flex items-center gap-3 py-2.5">
              <span className="font-mono font-semibold">{d.domain}</span>
              <span className="flex-1 truncate text-sm text-fg-secondary">
                {d.reason}
              </span>
              <span className="text-xs text-fg-tertiary">
                {formatDate(d.createdAt)}
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Bỏ chặn"
                onClick={() =>
                  unblock
                    .mutateAsync(d.domain)
                    .then(() => toast.success("Đã bỏ chặn"), toastError)
                }
              >
                <Trash2 className="text-fg-danger" />
              </Button>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

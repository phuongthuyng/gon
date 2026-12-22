import { BarChart3, Check, ChevronDown, Filter, Hash, Link2, MousePointerClick, Plus, Search, TrendingUp, Zap } from 'lucide-react'
import { StatCard } from '@/components/StatCard'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from '@/components/ui/dropdown'
import { EmptyState, Pagination, Segmented, Skeleton } from '@/components/ui/misc'
import { useLinkActions } from '@/features/links/LinkActions'
import { LinkCard, LinkRow } from '@/features/links/LinkList'
import { useLinks, useLinkSummary, useTags, type LinkFilter } from '@/features/links/api'
import { useAuth } from '@/lib/auth'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { usePageTitle } from '@/lib/usePageTitle'

export { StatCard } from '@/components/StatCard'

/** Percentage change between two periods; null when there is nothing to compare with. */
export function percentChange(current: number | undefined, previous: number | undefined): number | null {
  if (current === undefined || previous === undefined || previous <= 0) return null
  return ((current - previous) / previous) * 100
}

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return v
}

export function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const actions = useLinkActions()
  usePageTitle(t('nav.myLinks'))
  // ?status=expiring comes from the "links expiring soon" email.
  const [status, setStatus] = useState<LinkFilter['status']>(() => {
    const q = new URLSearchParams(window.location.search).get('status')
    return q === 'active' || q === 'expiring' || q === 'expired' ? q : 'all'
  })
  const [sort, setSort] = useState<LinkFilter['sort']>('newest')
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | undefined>()
  const tags = useTags()
  const [page, setPage] = useState(1)
  const debouncedQ = useDebounced(q)
  const searchRef = useRef<HTMLInputElement>(null)
  const summary = useLinkSummary()
  const links = useLinks({ status, sort, q: debouncedQ, page, tag })

  useEffect(() => setPage(1), [status, sort, debouncedQ, tag])

  // ⌘K / Ctrl+K focuses search, "n" opens the create dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input,textarea,[contenteditable]')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (!typing && e.key === 'n' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        actions.create()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [actions])

  const s = summary.data
  const data = links.data
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0
  const to = data ? Math.min(data.page * data.pageSize, data.total) : 0
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  const counts = s?.counts
  const tab = (key: LinkFilter['status'], label: string) => ({ value: key, label: counts ? `${label} · ${formatNumber(counts[key])}` : label })
  const sortLabel = { newest: t('dashboard.sortNewest'), oldest: t('dashboard.sortOldest'), clicks: t('dashboard.sortClicks') }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-9 font-bold tracking-[-0.48px] sm:text-[32px] sm:leading-10">{t('dashboard.title')}</h1>
          <p className="mt-1 text-fg-secondary">
            {t('dashboard.hello', { name: user?.displayName.split(' ').slice(-1)[0], count: formatNumber(s?.clicksToday ?? 0) })}
          </p>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <Input
            ref={searchRef}
            className="h-11 w-full sm:w-[300px]"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('dashboard.search')}
            leading={<Search className="size-[18px]" />}
            trailing={<kbd className="hidden rounded-[6px] bg-canvas px-1.5 py-0.5 font-sans text-[11px] font-semibold text-fg-tertiary sm:inline">⌘K</kbd>}
            aria-label={t('dashboard.search')}
          />
          <Button onClick={actions.create} className="hidden shrink-0 lg:inline-flex">
            <Plus /> {t('nav.newLink')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {s ? (
          <>
            <StatCard
              label={t('dashboard.totalLinks')}
              value={formatNumber(s.totalLinks)}
              icon={<Link2 />}
              badge={
                s.createdLast7Days ? (
                  <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-success-subtle px-1.5 py-0.5 text-xs font-medium text-fg-success">
                    <TrendingUp className="size-3.5" /> {t('dashboard.newThisWeek', { count: s.createdLast7Days })}
                  </span>
                ) : undefined
              }
              caption={t('dashboard.thisMonth', { count: s.createdThisMonth })}
            />
            <StatCard label={t('dashboard.totalClicks')} value={formatNumber(s.totalClicks)} icon={<MousePointerClick />} delta={percentChange(s.clicksLast30Days, s.clicksPrev30Days)} caption={t('dashboard.vsPrev30')} />
            <StatCard label={t('dashboard.clicksToday')} value={formatNumber(s.clicksToday)} icon={<BarChart3 />} delta={percentChange(s.clicksToday, s.clicksYesterday)} caption={t('dashboard.vsYesterday')} />
            <StatCard label={t('dashboard.activeLinks')} value={formatNumber(s.activeLinks)} icon={<Zap />} caption={t('dashboard.ofTotal', { total: formatNumber(s.totalLinks) })} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-lg" />)
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-1 overflow-x-auto px-1">
          <Segmented
            className="bg-[#eeeef4]"
            value={status}
            onChange={setStatus}
            options={[tab('all', t('dashboard.all')), tab('active', t('dashboard.active')), tab('expiring', t('dashboard.expiring')), tab('expired', t('dashboard.expired'))]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {tags.data?.length ? (
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant={tag ? 'primary' : 'secondary'} aria-label={t('dashboard.filterTag')}>
                <Hash /> {tag ?? t('dashboard.allTags')} <ChevronDown />
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              <DropdownItem onSelect={() => setTag(undefined)}>
                {!tag ? <Check /> : <span className="size-4" />} {t('dashboard.allTags')}
              </DropdownItem>
              {tags.data.map((x) => (
                <DropdownItem key={x.tag} onSelect={() => setTag(x.tag)}>
                  {tag === x.tag ? <Check /> : <span className="size-4" />} #{x.tag} <span className="ml-auto pl-3 text-xs text-fg-tertiary">{x.count}</span>
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        ) : null}
        <Dropdown>
          <DropdownTrigger asChild>
            <Button variant="secondary" className="self-start sm:self-auto" aria-label={t('dashboard.sortBy')}>
              <Filter /> {sortLabel[sort]} <ChevronDown />
            </Button>
          </DropdownTrigger>
          <DropdownContent>
            {(['newest', 'oldest', 'clicks'] as const).map((k) => (
              <DropdownItem key={k} onSelect={() => setSort(k)}>
                {sort === k ? <Check /> : <span className="size-4" />} {sortLabel[k]}
              </DropdownItem>
            ))}
          </DropdownContent>
        </Dropdown>
        </div>
      </div>

      {links.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[100px] rounded-lg" />
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <>
          <div className={cn('hidden flex-col gap-3 sm:flex', links.isFetching && 'opacity-70')}>
            {data.items.map((l) => (
              <LinkRow key={l.id} link={l} onTag={setTag} />
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:hidden">
            {data.items.map((l) => (
              <LinkCard key={l.id} link={l} onTag={setTag} />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-secondary">
            <span>{t('dashboard.showing', { from, to, total: data.total })}</span>
            {pages > 1 ? <Pagination page={page} pages={pages} onChange={setPage} label={(p) => t('dashboard.pageLabel', { page: p })} /> : null}
          </div>
        </>
      ) : (
        <Card>
          {debouncedQ || status !== 'all' ? (
            <EmptyState icon={<Search />} title={t('dashboard.noResults')} />
          ) : (
            <EmptyState
              icon={<Link2 />}
              title={t('dashboard.emptyTitle')}
              description={t('dashboard.emptyDesc')}
              action={
                <Button onClick={actions.create}>
                  <Plus /> {t('nav.newLink')}
                </Button>
              }
            />
          )}
        </Card>
      )}
    </div>
  )
}

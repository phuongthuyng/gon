export type Plan = 'free' | 'pro'

export type User = {
  id: string
  email: string
  displayName: string
  avatarUrl: string | null
  emailVerified: boolean
  plan: Plan
  planExpiresAt: string | null
  locale: 'vi' | 'en'
  hasPassword: boolean
  createdAt: string
}

export type AuthResponse = { accessToken: string; expiresAt: string; user: User }
export type TwoFactorChallenge = { twoFactorRequired: true; challenge: string }

export type PublicConfig = { googleClientId: string | null; turnstileSiteKey: string | null; billingEnabled: boolean; emailEnabled?: boolean }

export type LinkStatus = 'active' | 'expiring' | 'expired' | 'disabled'

export type Link = {
  id: string
  code: string
  shortUrl: string
  originalUrl: string
  title: string | null
  isCustomAlias: boolean
  hasPassword: boolean
  createdAt: string
  updatedAt: string
  expiresAt: string | null
  clicks: number
  lastClickedAt: string | null
  status: LinkStatus
  openInApp?: boolean
  trackPixels?: boolean
  appName?: string | null
  tags?: string[]
  maxClicks?: number | null
  uses?: number
  targets?: LinkTarget[]
}

export type LinkTarget = { kind: 'os' | 'country'; value: string; url: string }

export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number }

export type LinkSummary = {
  totalLinks: number
  totalClicks: number
  clicksToday: number
  activeLinks: number
  createdThisMonth: number
  monthlyLimit: number | null
  plan: Plan
  clicksLast30Days?: number
  clicksPrev30Days?: number
  clicksYesterday?: number
  createdLast7Days?: number
  counts?: { all: number; active: number; expiring: number; expired: number } | null
}

export type Breakdown = { key: string; clicks: number }
export type DailyPoint = { date: string; clicks: number; visitors: number }
export type TopLink = { id: string; code: string; title: string | null; originalUrl: string; clicks: number }

export type LinkStats = {
  days: number
  totalClicks: number
  clicksInRange: number
  uniqueVisitors: number
  clicksToday: number
  daily: DailyPoint[]
  sources: Breakdown[]
  devices: Breakdown[]
  countries: Breakdown[]
  cities: Breakdown[]
  browsers: Breakdown[]
  operatingSystems: Breakdown[]
  topLinks?: TopLink[] | null
  prevClicksInRange?: number
  prevUniqueVisitors?: number
  clicksYesterday?: number
}

export type LinkPreview = { code: string; requiresPassword: boolean; status: LinkStatus; host: string | null }

export type PlanPrice = { months: number; amount: number }
export type Payment = { orderCode: number; amount: number; months: number; plan: Plan; status: string; createdAt: string; paidAt: string | null }

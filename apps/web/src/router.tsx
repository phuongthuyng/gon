import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/lib/auth'
import { LandingPage } from '@/pages/LandingPage'
import { ExpiredLinkPage, NotFoundLinkPage, NotFoundPage } from '@/pages/PublicPages'
import { RouteError } from '@/components/RouteError'

// App screens are split into their own chunk so the landing page stays light.
const AppShell = lazy(() => import('@/components/AppShell').then((m) => ({ default: m.AppShell })))
const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/RecoveryPages').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/pages/auth/RecoveryPages').then((m) => ({ default: m.ResetPasswordPage })))
const VerifyEmailPage = lazy(() => import('@/pages/auth/RecoveryPages').then((m) => ({ default: m.VerifyEmailPage })))
const UnlockPage = lazy(() => import('@/pages/PublicPages').then((m) => ({ default: m.UnlockPage })))
const ReportPage = lazy(() => import('@/pages/PublicPages').then((m) => ({ default: m.ReportPage })))
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const LinkStatsPage = lazy(() => import('@/pages/LinkStatsPage').then((m) => ({ default: m.LinkStatsPage })))
const StatsOverviewPage = lazy(() => import('@/pages/StatsOverviewPage').then((m) => ({ default: m.StatsOverviewPage })))
const QrPage = lazy(() => import('@/pages/QrPage').then((m) => ({ default: m.QrPage })))
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const BioEditorPage = lazy(() => import('@/pages/BioEditorPage').then((m) => ({ default: m.BioEditorPage })))
const HandleRoute = lazy(() => import('@/pages/BioPublicPage').then((m) => ({ default: m.HandleRoute })))
const BulkPage = lazy(() => import('@/pages/BulkPage').then((m) => ({ default: m.BulkPage })))
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const DevelopersPage = lazy(() => import('@/pages/DevelopersPage').then((m) => ({ default: m.DevelopersPage })))
const ReceiptPage = lazy(() => import('@/pages/ReceiptPage').then((m) => ({ default: m.ReceiptPage })))
const PreviewPage = lazy(() => import('@/pages/PreviewPage').then((m) => ({ default: m.PreviewPage })))
const TermsPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.TermsPage })))
const PrivacyPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.PrivacyPage })))

export function FullPageSpinner() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <Spinner className="size-8 text-brand" />
    </div>
  )
}

const page = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>

function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

function GuestOnly() {
  const { status } = useAuth()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/pricing', element: <Navigate to="/#pricing" replace /> },
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: page(<LoginPage />) },
          { path: '/register', element: page(<RegisterPage />) },
          { path: '/forgot-password', element: page(<ForgotPasswordPage />) },
        ],
      },
      { path: '/reset-password', element: page(<ResetPasswordPage />) },
      { path: '/verify-email', element: page(<VerifyEmailPage />) },
      { path: '/unlock/:code', element: page(<UnlockPage />) },
      { path: '/expired', element: <ExpiredLinkPage /> },
      { path: '/not-found', element: <NotFoundLinkPage /> },
      { path: '/preview/:code', element: page(<PreviewPage />) },
      { path: '/report', element: page(<ReportPage />) },
      { path: '/terms', element: page(<TermsPage />) },
      { path: '/privacy', element: page(<PrivacyPage />) },
      { path: '/developers', element: page(<DevelopersPage />) },
      {
        element: <RequireAuth />,
        children: [
          { path: '/invoices/:orderCode', element: page(<ReceiptPage />) },
          {
            element: page(<AppShell />),
            children: [
              { path: '/dashboard', element: page(<DashboardPage />) },
              { path: '/links/:id', element: page(<LinkStatsPage />) },
              { path: '/stats', element: page(<StatsOverviewPage />) },
              { path: '/qr', element: page(<QrPage />) },
              { path: '/bio', element: page(<BioEditorPage />) },
              { path: '/bulk', element: page(<BulkPage />) },
              { path: '/admin/:tab?', element: page(<AdminPage />) },
              { path: '/settings/:tab?', element: page(<SettingsPage />) },
            ],
          },
        ],
      },
      { path: '/:handle', element: page(<HandleRoute />) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

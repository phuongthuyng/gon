import { useQueryClient } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router, Stack } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Check, Crown } from 'lucide-react-native'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import { Card } from '@/components/Card'
import { Screen } from '@/components/Screen'
import { Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { useCheckout, usePayments, usePlans } from '@/features/billing'
import { useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatVnd } from '@/lib/format'
import { colors, radius } from '@/theme'

export default function Upgrade() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const { user, reloadUser } = useAuth()
  const config = usePublicConfig()
  const plans = usePlans()
  const payments = usePayments()
  const checkout = useCheckout()
  const [months, setMonths] = useState(12)
  const monthly = plans.data?.find((p) => p.months === 1)?.amount ?? 0
  const selected = plans.data?.find((p) => p.months === months)

  const pay = async () => {
    try {
      const { checkoutUrl } = await checkout.mutateAsync(months)
      await WebBrowser.openAuthSessionAsync(checkoutUrl, Linking.createURL('/upgrade'))
      toast.success(t('billing.checking'))
      await reloadUser()
      void qc.invalidateQueries()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const wasPro = user?.plan === 'pro'

  return (
    <Screen topInset={false}>
      <Stack.Screen options={{ title: t('billing.title') }} />
      <View style={{ backgroundColor: colors.brandStrong, borderRadius: radius.xl, padding: 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Crown size={24} color={colors.accent} />
          <Text variant="h2" color={colors.white}>Gọn Pro</Text>
        </View>
        <Text variant="small" color="#C7C2E8">{t('billing.subtitle')}</Text>
        {[t('billing.f1'), t('billing.f2'), t('billing.f3'), t('billing.f4')].map((f) => (
          <View key={f} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Check size={12} color={colors.fg} strokeWidth={3} />
            </View>
            <Text variant="bodyMedium" color={colors.white}>{f}</Text>
          </View>
        ))}
        {wasPro && user?.planExpiresAt ? <Badge tone="accent">{t('account.proUntil', { date: formatDate(user.planExpiresAt) })}</Badge> : null}
      </View>

      {config.data && !config.data.billingEnabled ? (
        <Card style={{ backgroundColor: colors.warningSubtle, borderColor: colors.warningSubtle }}>
          <Text variant="small" color={colors.fgWarning}>{t('billing.disabled')}</Text>
        </Card>
      ) : null}

      {!plans.data ? (
        <Loading />
      ) : (
        <View style={{ gap: 10 }}>
          {plans.data.map((p) => {
            const active = p.months === months
            const perMonth = Math.round(p.amount / p.months)
            const pct = monthly ? Math.round((1 - perMonth / monthly) * 100) : 0
            return (
              <Pressable
                key={p.months}
                onPress={() => setMonths(p.months)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: active ? 2 : 1, borderColor: active ? colors.brand : colors.line }}
              >
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: active ? colors.brand : colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
                  {active ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.brand }} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="title">{t('billing.months', { count: p.months })}</Text>
                  <Text variant="small" color={colors.fgSecondary}>{t('billing.perMonth', { price: formatVnd(perMonth) })}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text variant="title">{formatVnd(p.amount)}</Text>
                  {pct > 0 ? <Badge tone="accent">{t('billing.save', { pct })}</Badge> : null}
                </View>
              </Pressable>
            )
          })}
        </View>
      )}

      <Button size="lg" full loading={checkout.isPending} disabled={!selected || config.data?.billingEnabled === false} onPress={() => void pay()}>
        {selected ? t('billing.pay', { price: formatVnd(selected.amount) }) : t('common.loading')}
      </Button>

      {payments.data?.length ? (
        <Card style={{ gap: 12 }}>
          <Text variant="title">{t('billing.history')}</Text>
          {payments.data.map((p) => (
            <View key={p.orderCode} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text variant="smallMedium">{t('billing.months', { count: p.months })} · {formatVnd(p.amount)}</Text>
                <Text variant="caption" color={colors.fgTertiary}>#{p.orderCode} · {formatDate(p.createdAt)}</Text>
              </View>
              <Badge tone={p.status === 'paid' ? 'success' : p.status === 'pending' ? 'warning' : 'neutral'}>
                {p.status === 'paid' ? t('billing.paid') : p.status === 'pending' ? t('billing.pending') : t('billing.cancelled')}
              </Badge>
            </View>
          ))}
        </Card>
      ) : null}
      <Button variant="ghost" full onPress={() => router.back()}>{t('common.close')}</Button>
    </Screen>
  )
}

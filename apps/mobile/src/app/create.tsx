import { zodResolver } from '@hookform/resolvers/zod'
import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { CalendarClock, Check, ClipboardPaste, Crown, Link2, Lock, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, IconButton } from '@/components/Button'
import { FormInput } from '@/components/FormInput'
import { Input } from '@/components/Input'
import { Segmented } from '@/components/Segmented'
import { Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { checkAlias, useCreateLink, useLink, useLinkSummary, useUpdateLink } from '@/features/links/api'
import { linkFormSchema, slugify, type LinkFormValues } from '@/features/links/schema'
import { ShareActions } from '@/features/links/ShareActions'
import { useAuth } from '@/lib/auth'
import { shortHost } from '@/lib/env'
import { displayUrl, formatDate, normalizeUrl } from '@/lib/format'
import { applyServerErrors } from '@/lib/forms'
import type { Link } from '@/lib/types'
import { useDebounced } from '@/lib/useDebounced'
import { colors, fonts, radius } from '@/theme'

const expiryOptions = [null, 7, 30, 90] as const

/** M04 – Create / edit link bottom sheet. `?id=` switches to edit mode. */
export default function CreateLinkSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = useLink(id ?? '')
  const [created, setCreated] = useState<Link | null>(null)
  const insets = useSafeAreaInsets()

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 24, paddingBottom: insets.bottom + 24, gap: 16 }}>
        {created ? <Success link={created} onAnother={() => setCreated(null)} /> : id && !existing.data ? <Loading /> : <LinkForm editing={id ? existing.data : undefined} onCreated={setCreated} />}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function SheetHeader({ title }: { title: string }) {
  const { t } = useTranslation()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="h2">{title}</Text>
      <IconButton label={t('common.close')} onPress={() => router.back()}>
        <X size={20} color={colors.fg} />
      </IconButton>
    </View>
  )
}

function LinkForm({ editing, onCreated }: { editing?: Link; onCreated: (l: Link) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const { user } = useAuth()
  const isPro = user?.plan === 'pro'
  const summary = useLinkSummary()
  const create = useCreateLink()
  const update = useUpdateLink(editing?.id ?? '')
  const [aliasTouched, setAliasTouched] = useState(!!editing?.isCustomAlias)

  const { control, handleSubmit, setValue, setError, formState } = useForm<LinkFormValues>({
    resolver: zodResolver(linkFormSchema),
    defaultValues: {
      url: editing?.originalUrl ?? '',
      title: editing?.title ?? '',
      alias: editing?.isCustomAlias ? editing.code : '',
      expiryDays: null,
      password: '',
    },
  })
  const [title, alias, expiryDays] = useWatch({ control, name: ['title', 'alias', 'expiryDays'] })
  const [removeExpiry, setRemoveExpiry] = useState(false)
  const [removePassword, setRemovePassword] = useState(false)
  const [usePassword, setUsePassword] = useState(false)

  // Suggest an alias from the title until the user edits the alias themselves.
  useEffect(() => {
    if (!aliasTouched && !editing && title) setValue('alias', slugify(title))
  }, [title, aliasTouched, editing, setValue])

  const debouncedAlias = useDebounced(alias ?? '', 400)
  const [aliasState, setAliasState] = useState<{ alias: string; available: boolean; reason: string | null } | 'checking' | null>(null)
  useEffect(() => {
    if (!debouncedAlias || debouncedAlias.length < 3 || (editing && debouncedAlias === editing.code)) {
      setAliasState(null)
      return
    }
    const ctrl = new AbortController()
    setAliasState('checking')
    checkAlias(debouncedAlias, ctrl.signal).then(setAliasState).catch(() => setAliasState(null))
    return () => ctrl.abort()
  }, [debouncedAlias, editing])

  const limitReached = !editing && summary.data?.monthlyLimit != null && summary.data.createdThisMonth >= summary.data.monthlyLimit

  const submit = handleSubmit(async (v) => {
    const expiresAt = v.expiryDays ? new Date(Date.now() + v.expiryDays * 86_400_000).toISOString() : null
    try {
      if (editing) {
        await update.mutateAsync({
          url: normalizeUrl(v.url),
          title: v.title?.trim() || undefined,
          alias: v.alias || undefined,
          expiresAt,
          clearExpiry: removeExpiry,
          password: usePassword && v.password ? v.password : undefined,
          removePassword,
        })
        toast.success(t('link.saved'))
        router.back()
      } else {
        const link = await create.mutateAsync({
          url: normalizeUrl(v.url),
          title: v.title?.trim() || undefined,
          alias: v.alias || undefined,
          expiresAt,
          password: usePassword && v.password ? v.password : undefined,
        })
        onCreated(link)
      }
    } catch (e) {
      const msg = applyServerErrors(e, setError, ['url', 'title', 'alias', 'password'])
      if (msg) toast.error(msg)
    }
  })

  const proLock = !isPro ? (
    <Pressable onPress={() => router.push('/upgrade')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Crown size={12} color={colors.fg} />
      <Text style={{ fontFamily: fonts.bold, fontSize: 11 }}>PRO</Text>
    </Pressable>
  ) : null

  return (
    <>
      <SheetHeader title={editing ? t('create.editTitle') : t('create.title')} />
      {limitReached ? (
        <Pressable onPress={() => router.push('/upgrade')} style={{ backgroundColor: colors.warningSubtle, borderRadius: radius.md, padding: 12, gap: 4 }}>
          <Text variant="smallMedium" color={colors.fgWarning}>{t('create.limitReached', { limit: summary.data?.monthlyLimit })}</Text>
          <Text variant="small" color={colors.fgBrand}>{t('common.upgradePro')} →</Text>
        </Pressable>
      ) : null}

      <FormInput
        control={control}
        name="url"
        label={t('create.url')}
        placeholder={t('create.urlPlaceholder')}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={!editing}
        left={<Link2 size={20} color={colors.fgTertiary} />}
        right={
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            onPress={async () => {
              const text = await Clipboard.getStringAsync()
              if (text) setValue('url', text.trim(), { shouldValidate: true })
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.brandSubtle, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 5 }}
          >
            <ClipboardPaste size={14} color={colors.fgBrand} />
            <Text variant="caption" color={colors.fgBrand}>{t('create.paste')}</Text>
          </Pressable>
        }
      />
      <FormInput control={control} name="title" label={t('create.linkTitle')} placeholder={t('create.titlePlaceholder')} />
      <Controller
        control={control}
        name="alias"
        render={({ field, fieldState }) => (
          <Input
            label={t('create.alias')}
            placeholder={t('create.aliasPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            value={field.value ?? ''}
            onChangeText={(v) => {
              setAliasTouched(true)
              field.onChange(v.toLowerCase().replace(/\s+/g, '-'))
            }}
            onBlur={field.onBlur}
            error={fieldState.error?.message ?? (aliasState && aliasState !== 'checking' && !aliasState.available ? aliasState.reason ?? t('create.aliasTaken') : undefined)}
            hint={aliasState && aliasState !== 'checking' && aliasState.available ? `✓ ${t('create.aliasAvailable')}` : undefined}
            hintTone="success"
            left={<Text variant="mono" color={colors.fgTertiary}>{shortHost}/</Text>}
            right={aliasState === 'checking' ? <ActivityIndicator size="small" color={colors.brand} /> : aliasState?.available ? <Check size={18} color={colors.fgSuccess} /> : null}
          />
        )}
      />

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <CalendarClock size={18} color={colors.fgSecondary} />
          <Text variant="smallMedium" color={colors.fgSecondary} style={{ flex: 1 }}>{t('create.expiry')}</Text>
          {proLock}
        </View>
        {editing?.expiresAt && !removeExpiry && !expiryDays ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="small">{t('links.expires', { date: formatDate(editing.expiresAt) })}</Text>
            <Button variant="ghost" size="sm" onPress={() => setRemoveExpiry(true)}>{t('create.removeExpiry')}</Button>
          </View>
        ) : null}
        <Segmented
          value={expiryDays ?? 0}
          onChange={(d) => (isPro ? setValue('expiryDays', d || null) : router.push('/upgrade'))}
          options={expiryOptions.map((d) => ({ value: d ?? 0, label: d ? t('create.days', { count: d }) : '∞' }))}
        />
      </View>

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Lock size={18} color={colors.fgSecondary} />
          <Text variant="smallMedium" color={colors.fgSecondary} style={{ flex: 1 }}>{t('create.password')}</Text>
          {proLock ?? (
            <Switch
              value={usePassword}
              onValueChange={setUsePassword}
              trackColor={{ true: colors.brand, false: colors.line }}
              thumbColor={colors.white}
              accessibilityLabel={t('create.password')}
            />
          )}
        </View>
        {editing?.hasPassword && !usePassword ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="small" color={colors.fgSecondary} style={{ flex: 1 }}>{removePassword ? '—' : t('create.keepPassword')}</Text>
            {!removePassword ? <Button variant="ghost" size="sm" onPress={() => setRemovePassword(true)}>{t('create.removePassword')}</Button> : null}
          </View>
        ) : null}
        {usePassword ? <FormInput control={control} name="password" placeholder={t('create.passwordPlaceholder')} password /> : null}
      </View>

      <Button size="lg" full loading={formState.isSubmitting} disabled={!!limitReached} onPress={() => void submit()}>
        {editing ? t('common.save') : t('create.submit')}
      </Button>
    </>
  )
}

function Success({ link, onAnother }: { link: Link; onAnother: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={{ gap: 20, alignItems: 'stretch' }}>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 12 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Check size={36} color={colors.fg} strokeWidth={3} />
        </View>
        <Text variant="h2" style={{ textAlign: 'center' }}>{t('create.successTitle')}</Text>
        <Text variant="body" color={colors.fgSecondary}>{t('create.successDesc')}</Text>
      </View>
      <View style={{ backgroundColor: colors.brandSubtle, borderRadius: radius.lg, padding: 16, gap: 4, alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.monoBold, fontSize: 20 }} color={colors.fgBrand} selectable>{displayUrl(link.shortUrl)}</Text>
        <Text variant="caption" color={colors.fgTertiary} numberOfLines={1}>{link.originalUrl}</Text>
      </View>
      <ShareActions link={link} onNavigate={() => router.back()} />
      <Button variant="secondary" full onPress={() => router.replace({ pathname: '/link/[id]', params: { id: link.id } })}>{t('create.viewStats')}</Button>
      <Button variant="ghost" full onPress={onAnother}>{t('create.createAnother')}</Button>
    </View>
  )
}

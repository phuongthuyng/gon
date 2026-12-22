import Constants from 'expo-constants'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Crown, FileText, Flag, Globe, KeyRound, LogOut, MonitorSmartphone, Pencil, ShieldCheck, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Modal, View } from 'react-native'
import { Avatar } from '@/components/Avatar'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import { Input } from '@/components/Input'
import { ListGroup, ListItem } from '@/components/ListItem'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { setLanguage } from '@/i18n'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { env } from '@/lib/env'
import { errorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import type { User } from '@/lib/types'
import { colors, radius } from '@/theme'

export default function Account() {
  const { t, i18n } = useTranslation()
  const { user, setUser, signOut } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (!user) return null
  const isPro = user.plan === 'pro'

  const changeLanguage = async () => {
    const next = i18n.language === 'vi' ? 'en' : 'vi'
    await setLanguage(next)
    try {
      setUser(await api<User>('/auth/me', { method: 'PATCH', body: { displayName: user.displayName, locale: next } }))
    } catch {
      /* language is still changed locally */
    }
  }

  return (
    <Screen bottomInset={32}>
      <Text variant="h2">{t('account.title')}</Text>

      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 8 }}>
        <Avatar name={user.displayName} url={user.avatarUrl} size={80} />
        <Text variant="h3">{user.displayName}</Text>
        <Text variant="small" color={colors.fgSecondary}>{user.email}</Text>
        <Badge center tone={isPro ? 'accent' : 'neutral'}>{isPro ? (user.planExpiresAt ? t('account.proUntil', { date: formatDate(user.planExpiresAt) }) : 'PRO') : t('account.free')}</Badge>
      </View>

      {!isPro ? (
        <View style={{ backgroundColor: colors.brandStrong, borderRadius: radius.xl, padding: 18, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Crown size={20} color={colors.accent} />
            <Text variant="title" color={colors.white}>{t('common.upgradePro')}</Text>
          </View>
          <Text variant="small" color="#C7C2E8">{t('account.upgradeDesc')}</Text>
          <Button variant="accent" onPress={() => router.push('/upgrade')}>{t('common.upgradePro')}</Button>
        </View>
      ) : null}

      <ListGroup title={t('account.profile')}>
        <ListItem icon={<Pencil size={20} color={colors.fgSecondary} />} label={t('account.displayName')} value={user.displayName} onPress={() => setEditing(true)} />
        <ListItem icon={<Globe size={20} color={colors.fgSecondary} />} label={t('common.language')} value={i18n.language === 'vi' ? t('account.vietnamese') : t('account.english')} onPress={() => void changeLanguage()} />
        {isPro ? <ListItem icon={<Crown size={20} color={colors.fgSecondary} />} label={t('account.plan')} value="Pro" onPress={() => router.push('/upgrade')} /> : null}
      </ListGroup>

      <ListGroup title={t('account.security')}>
        <ListItem icon={<KeyRound size={20} color={colors.fgSecondary} />} label={user.hasPassword ? t('account.changePassword') : t('account.setPassword')} onPress={() => router.push('/password')} />
        <ListItem
          icon={<MonitorSmartphone size={20} color={colors.fgSecondary} />}
          label={t('account.logoutAll')}
          onPress={() =>
            Alert.alert(t('account.logoutAll'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.logout'), style: 'destructive', onPress: () => void signOut(true) },
            ])
          }
        />
      </ListGroup>

      <ListGroup title={t('account.legal')}>
        <ListItem icon={<FileText size={20} color={colors.fgSecondary} />} label={t('account.terms')} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/terms`)} />
        <ListItem icon={<ShieldCheck size={20} color={colors.fgSecondary} />} label={t('account.privacy')} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/privacy`)} />
        <ListItem icon={<Flag size={20} color={colors.fgSecondary} />} label={t('account.report')} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/report`)} />
      </ListGroup>

      <ListGroup>
        <ListItem icon={<LogOut size={20} color={colors.fgDanger} />} label={t('common.logout')} danger onPress={() => void signOut()} />
        <ListItem icon={<Trash2 size={20} color={colors.fgDanger} />} label={t('account.deleteAccount')} danger onPress={() => setDeleting(true)} />
      </ListGroup>

      <Text variant="caption" color={colors.fgTertiary} style={{ textAlign: 'center' }}>{t('account.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}</Text>

      <EditNameModal
        visible={editing}
        initial={user.displayName}
        onClose={() => setEditing(false)}
        onSave={async (displayName) => {
          try {
            setUser(await api<User>('/auth/me', { method: 'PATCH', body: { displayName, locale: user.locale } }))
            toast.success(t('link.saved'))
            setEditing(false)
          } catch (e) {
            toast.error(errorMessage(e))
          }
        }}
      />
      <DeleteAccountModal visible={deleting} needsPassword={user.hasPassword} onClose={() => setDeleting(false)} />
    </Screen>
  )
}

function Dialog({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#0D0D1A66', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.xl, padding: 20, gap: 16 }}>
          <Text variant="h3">{title}</Text>
          {children}
        </View>
      </View>
    </Modal>
  )
}

function EditNameModal({ visible, initial, onClose, onSave }: { visible: boolean; initial: string; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial)
  const [saving, setSaving] = useState(false)
  return (
    <Dialog visible={visible} onClose={onClose} title={t('account.displayName')}>
      <Input value={name} onChangeText={setName} autoFocus maxLength={100} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button variant="secondary" style={{ flex: 1 }} onPress={onClose}>{t('common.cancel')}</Button>
        <Button
          style={{ flex: 1 }}
          loading={saving}
          disabled={!name.trim()}
          onPress={async () => {
            setSaving(true)
            await onSave(name.trim())
            setSaving(false)
          }}
        >
          {t('common.save')}
        </Button>
      </View>
    </Dialog>
  )
}

function DeleteAccountModal({ visible, needsPassword, onClose }: { visible: boolean; needsPassword: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const { signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Dialog visible={visible} onClose={onClose} title={t('account.deleteAccount')}>
      <Text variant="small" color={colors.fgSecondary}>{t('account.deleteAccountDesc')}</Text>
      {needsPassword ? <Input label={t('common.password')} value={password} onChangeText={setPassword} password /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button variant="secondary" style={{ flex: 1 }} onPress={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="danger"
          style={{ flex: 1 }}
          loading={busy}
          disabled={needsPassword && !password}
          onPress={async () => {
            setBusy(true)
            try {
              await api('/auth/me', { method: 'DELETE', body: { password: password || null } })
              onClose()
              await signOut()
            } catch (e) {
              toast.error(errorMessage(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          {t('account.deleteConfirm')}
        </Button>
      </View>
    </Dialog>
  )
}

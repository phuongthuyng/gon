import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/** Refresh token storage: Keychain / Keystore on device, localStorage only for the web preview. */
const KEY = 'gon.refresh'

export const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null
    return SecureStore.getItemAsync(KEY)
  },
  async set(value: string | null) {
    if (Platform.OS === 'web') {
      if (value) globalThis.localStorage?.setItem(KEY, value)
      else globalThis.localStorage?.removeItem(KEY)
      return
    }
    if (value) await SecureStore.setItemAsync(KEY, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK })
    else await SecureStore.deleteItemAsync(KEY)
  },
}

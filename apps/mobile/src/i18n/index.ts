import AsyncStorage from '@react-native-async-storage/async-storage'
import { getLocales } from 'expo-localization'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en'
import vi from './vi'

export type Lang = 'vi' | 'en'
const KEY = 'gon.lang'

const deviceLang = (): Lang => (getLocales()[0]?.languageCode === 'en' ? 'en' : 'vi')

void i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: deviceLang(),
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
  returnNull: false,
})

/** Restores the language the user picked last time (falls back to the device language). */
export async function restoreLanguage() {
  try {
    const saved = (await AsyncStorage.getItem(KEY)) as Lang | null
    if (saved && saved !== i18n.language) await i18n.changeLanguage(saved)
  } catch {
    /* ignore */
  }
}

export async function setLanguage(lang: Lang) {
  await i18n.changeLanguage(lang)
  await AsyncStorage.setItem(KEY, lang)
}

export default i18n

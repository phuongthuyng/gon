import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import vi from './vi'
import en from './en'

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('gon.lang') : null
const browser = typeof navigator !== 'undefined' && navigator.language?.startsWith('en') ? 'en' : 'vi'

void i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: saved ?? browser,
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
  returnNull: false,
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
  localStorage.setItem('gon.lang', lng)
})

export default i18n

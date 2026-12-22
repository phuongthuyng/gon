/** Design tokens from the Gọn Figma file (variables collection "Gọn / Tokens"). Kept in sync with apps/web. */
export const colors = {
  brand: '#6A55FF',
  brandHover: '#5A3FF0',
  brandStrong: '#170F40',
  brandSubtle: '#F1EFFF',
  accent: '#C9F04A',
  accentSubtle: '#ECFCB0',
  canvas: '#F6F6FA',
  surface: '#FFFFFF',
  successSubtle: '#E9FBF1',
  infoSubtle: '#EAF4FF',
  warningSubtle: '#FFF7E6',
  dangerSubtle: '#FEECEC',
  fg: '#0D0D1A',
  fgSecondary: '#55556A',
  fgTertiary: '#9D9DB0',
  fgBrand: '#5A3FF0',
  fgSuccess: '#087443',
  fgInfo: '#175CD3',
  fgWarning: '#B45309',
  fgDanger: '#B42318',
  line: '#E1E1EA',
  lineStrong: '#C9C9D6',
  danger: '#D92D20',
  white: '#FFFFFF',
} as const

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 } as const
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
  extrabold: 'BeVietnamPro_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const

export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 46, letterSpacing: -1.5 },
  h1: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 40, letterSpacing: -1.2 },
  h2: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32, letterSpacing: -0.8 },
  h3: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, letterSpacing: -0.5 },
  title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  smallMedium: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20 },
} as const

export const shadow = {
  sm: { shadowColor: '#171729', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  lg: { shadowColor: '#171729', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  brand: { shadowColor: '#6A55FF', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
} as const

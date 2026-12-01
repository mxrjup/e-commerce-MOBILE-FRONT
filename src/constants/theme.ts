/**
 * The log visual system: « le ticket de caisse » (redesign of 1 December 2026).
 * Cold white paper, one ink-stamp blue for every action and active state, a
 * receipt ground for everything about money. Light theme only, by decision.
 * Full description: DESIGN.md at the root of the repository.
 */

import '@/global.css';

import { Platform } from 'react-native';

const light = {
  text: '#141414',
  background: '#FFFFFF',
  /** The receipt paper: tickets, the search field, quiet fills. */
  backgroundElement: '#F6F5F1',
  /** The selected or active state, a tint of the stamp blue. */
  backgroundSelected: '#E8EAFB',
  textSecondary: '#4A4741',
  textMuted: '#716D65',
  /** The ink-stamp blue: every action and every active state, nothing else. */
  accent: '#2533C9',
  onAccent: '#FFFFFF',
  border: '#E4E1DA',
  borderStrong: '#CFCBC2',
  ok: '#1F7A4A',
  okSoft: '#E3F1E9',
  danger: '#B3261E',
  dangerSoft: '#FBEAE8',
  hero: '#141414',
  onHero: '#FFFFFF',
  onHeroSecondary: '#B9B5AD',
} as const;

/** One appearance: the app is light only (PRODUCT.md, decision of 1 December 2026). */
export const Colors = { light, dark: light } as const;

export type ThemeColor = keyof typeof light;

/** The platform face carries the interface; JetBrains Mono carries amounts, references and dates. */
export const Fonts = {
  sans: Platform.select<string | undefined>({ ios: 'System', default: undefined }),
  mono: 'JetBrainsMono',
  monoStrong: 'JetBrainsMono-SemiBold',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  small: 12,
  three: 16,
  four: 24,
  five: 32,
  large: 48,
  six: 64,
} as const;

/** Horizontal margin of every screen. */
export const Gutter = 20;
/** Height of the bottom tab bar, safe area excluded. */
export const TabBarHeight = 64;
export const BottomTabInset = TabBarHeight;
export const MaxContentWidth = 800;

/**
 * The type scale. The historical name is kept because every screen imports it;
 * the faces are the platform ones (Roboto on Android, SF on iOS).
 */
export const LoginTypography = {
  body: { fontSize: 15, lineHeight: 22 },
  lead: { fontSize: 17, lineHeight: 24, fontWeight: '500' },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '700', letterSpacing: -1.1 },
  label: { fontFamily: Fonts.mono, fontSize: 11, lineHeight: 16, letterSpacing: 0.9, textTransform: 'uppercase' },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
} as const;

export const Type = {
  ...LoginTypography,
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.4 },
  small: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  /** Amounts: tabular monospace figures. */
  money: { fontFamily: Fonts.monoStrong, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
  moneyLarge: { fontFamily: Fonts.monoStrong, fontSize: 21, lineHeight: 26, fontVariant: ['tabular-nums'] },
  mono: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
} as const;

export const Radius = { control: 12, panel: 14, card: 18, pill: 999 } as const;
/** Android asks 48 dp per touch target, iOS 44 pt: 48 serves both. */
export const ControlSize = { input: 50, primary: 54, touch: 48 } as const;

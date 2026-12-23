import { Platform } from 'react-native';

/** Scenaria's art direction: near-black background, gold accent, quiet greys. */
export const colors = {
  background: '#020202',
  surface: '#111111',
  surfaceRaised: '#1A1A1A',
  border: 'rgba(255,255,255,0.08)',
  /** A group of rows, on the page or on a sheet. */
  group: 'rgba(255,255,255,0.06)',
  /** A quiet button, or a row under the finger. */
  control: 'rgba(255,255,255,0.08)',
  text: '#F5F5F5',
  textSecondary: 'rgba(255,255,255,0.65)',
  textTertiary: 'rgba(255,255,255,0.5)',
  /** On a white button. */
  textInverse: '#000000',
  gold: '#D4AF37',
  goldSoft: 'rgba(212,175,55,0.16)',
  userBubble: 'rgba(255,255,255,0.08)',
  danger: '#FF6B6B',
  /** A sentence that reports an error. */
  dangerText: '#FFB4B4',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { md: 14, lg: 20, xl: 26, pill: 999 } as const;

export const type = {
  body: { fontSize: 17, lineHeight: 25 },
  subhead: { fontSize: 15, lineHeight: 21 },
  caption: { fontSize: 13, lineHeight: 18 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const },
  largeTitle: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
} as const;

/** The same top bar on every page. */
export const header = {
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: false,
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '600' as const },
  headerTitleAlign: 'center' as const,
};

/** Text and lists stop growing here: a line stays readable on a tablet. */
export const MAX_WIDTH = 720;

export const monospace = Platform.select({ ios: 'Menlo', default: 'monospace' });

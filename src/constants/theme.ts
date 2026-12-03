/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform, type TextStyle } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, default: 0 });
export const MaxContentWidth = 800;

export const PowerCatracaColors = {
  green: '#009933',
  darkGreen: '#005E1F',
  lightGreen: '#eef7f4',
  blue: '#1E428B',
  red: '#A50101',
  gray: '#757575',
} as const;

export const JourneyColors = {
  light: {
    canvas: '#F2F5F3',
    surface: '#FFFFFF',
    field: PowerCatracaColors.lightGreen,
    ink: '#172922',
    muted: '#466056',
    line: '#DCE6E0',
    accent: '#086047',
    sectionTitle: PowerCatracaColors.blue,
    positive: '#086047',
    error: '#9B2929',
  },
  dark: {
    canvas: '#101916',
    surface: '#18241F',
    field: PowerCatracaColors.lightGreen,
    ink: '#F0F8F4',
    muted: '#B0C8BD',
    line: '#31443A',
    accent: '#8DDBB9',
    sectionTitle: '#B2CAFF',
    positive: '#8DDBB9',
    error: '#FFB4AB',
  },
} as const;

export const JourneyType = {
  title: { fontSize: 22, fontWeight: '600' },
  sectionTitle: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 15, fontWeight: '500' },
  data: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  summary: { fontSize: 42, fontWeight: '700', fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export type JourneyPalette = (typeof JourneyColors)[keyof typeof JourneyColors];

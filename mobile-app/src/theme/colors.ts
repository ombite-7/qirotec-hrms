export const LIGHT_COLORS = {
  primary: '#12637E',
  secondary: '#1A9DC2',
  background: '#F9FAFB',
  surface: '#FFFFFF',
  elevated: '#F3F4F6',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  border: '#E5E7EB',
  tealBadgeBg: '#EAF5F7',
  tealBadgeBorder: '#D9EBF0',
  infoBg: 'rgba(18, 99, 126, 0.06)',
  infoBorder: 'rgba(18, 99, 126, 0.14)',
  dangerBg: '#FEF2F2',
  dangerText: '#EF4444',
  dangerBorder: '#FECACA',
  success: '#22C55E',
  warning: '#F59E0B',
  backdrop: 'rgba(15, 23, 42, 0.32)',
} as const;

export const DARK_COLORS = {
  primary: '#1CA3C8',
  secondary: '#27B1D9',
  background: '#060E1B',
  surface: '#0C192C',
  elevated: '#102138',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  border: '#1B2D45',
  tealBadgeBg: '#0C273A',
  tealBadgeBorder: '#1B425E',
  infoBg: 'rgba(28, 163, 200, 0.12)',
  infoBorder: 'rgba(28, 163, 200, 0.28)',
  dangerBg: 'rgba(239, 68, 68, 0.14)',
  dangerText: '#F87171',
  dangerBorder: 'rgba(239, 68, 68, 0.35)',
  success: '#10B981',
  warning: '#F59E0B',
  backdrop: 'rgba(2, 6, 14, 0.72)',
} as const;

export type ThemeColors = {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  elevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  tealBadgeBg: string;
  tealBadgeBorder: string;
  infoBg: string;
  infoBorder: string;
  dangerBg: string;
  dangerText: string;
  dangerBorder: string;
  success: string;
  warning: string;
  backdrop: string;
};

// Mutable active theme palette (defaults to light/white)
export const colors: ThemeColors = { ...LIGHT_COLORS };

export const applyThemeColors = (mode: 'light' | 'dark'): ThemeColors => {
  Object.assign(colors, mode === 'dark' ? DARK_COLORS : LIGHT_COLORS);
  return colors;
};

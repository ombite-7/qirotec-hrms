import { Platform } from 'react-native';

export const fontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const typography = {
  headingLg: {
    fontSize: 28,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  headingMd: {
    fontSize: 22,
    fontWeight: '800' as const,
    letterSpacing: -0.3,
  },
  headingCaps: {
    fontSize: 20,
    fontWeight: '900' as const,
    letterSpacing: 3.2,
  },
  labelCaps: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 1.6,
  },
  body: {
    fontSize: 14,
    fontWeight: '500' as const,
  },
  input: {
    fontSize: 13.5,
    fontWeight: '600' as const,
  },
  button: {
    fontSize: 12.5,
    fontWeight: '700' as const,
    letterSpacing: 0.8,
  },
} as const;

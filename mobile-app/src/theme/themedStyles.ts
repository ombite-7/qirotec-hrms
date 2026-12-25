import { ImageStyle, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { colors } from './colors';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Caches StyleSheet.create output per active theme palette so toggling
 * light/dark mode updates every screen, drawer, and modal cleanly.
 */
export const createThemedStyles = <
  T extends NamedStyles<T> | NamedStyles<any>,
>(
  factory: () => T & NamedStyles<any>,
): (() => T) => {
  let cached: T | null = null;
  let cachedSig = '';

  return () => {
    const sig = `${colors.background}|${colors.surface}|${colors.primary}`;
    if (!cached || cachedSig !== sig) {
      cached = StyleSheet.create(factory()) as T;
      cachedSig = sig;
    }
    return cached;
  };
};

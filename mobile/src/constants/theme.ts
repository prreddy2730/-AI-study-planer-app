import {StyleSheet} from 'react-native';
import {COLORS} from './colors';
import {FONTS} from './typography';

/** Shared spacing scale */
export const SPACING = {
  XS: 4,
  SM: 8,
  MD: 16,
  LG: 24,
  XL: 32,
  XXL: 48,
} as const;

/** Border radius tokens */
export const RADIUS = {
  SM: 10,
  MD: 14,
  LG: 20,
  XL: 26,
  FULL: 9999,
} as const;

/** Typography scale */
export const TYPOGRAPHY = StyleSheet.create({
  h1: {
    fontFamily: FONTS.BOLD,
    fontSize: 28,
    color: COLORS.TEXT_PRIMARY,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: FONTS.BOLD,
    fontSize: 22,
    color: COLORS.TEXT_PRIMARY,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 18,
    color: COLORS.TEXT_PRIMARY,
  },
  body: {
    fontFamily: FONTS.REGULAR,
    fontSize: 15,
    color: COLORS.TEXT_PRIMARY,
  },
  bodySmall: {
    fontFamily: FONTS.REGULAR,
    fontSize: 13,
    color: COLORS.TEXT_SECONDARY,
  },
  caption: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 11,
    color: COLORS.TEXT_MUTED,
    letterSpacing: 0.2,
  },
  label: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
    color: COLORS.TEXT_SECONDARY,
  },
});

/** Shared shadow presets */
export const SHADOWS = {
  card: {
    shadowColor: '#020B0E',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 3,
  },
  subtle: {
    shadowColor: '#020B0E',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 1,
  },
} as const;

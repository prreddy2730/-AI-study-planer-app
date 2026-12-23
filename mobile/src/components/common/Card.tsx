import React from 'react';
import {View, StyleSheet, ViewStyle, StyleProp} from 'react-native';
import {RADIUS, SPACING, SHADOWS} from '@/constants/theme';
import {useThemeColors} from '@/stores/themeStore';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  noPadding?: boolean;
  variant?: 'tonal' | 'elevated' | 'outlined';
}

export function Card({
  children,
  style,
  elevated = false,
  noPadding = false,
  variant,
}: CardProps) {
  const colors = useThemeColors();
  const mode = variant ?? (elevated ? 'elevated' : 'tonal');
  const isLight = colors.mode === 'light';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor:
            mode === 'elevated' ? colors.BG_ELEVATED : colors.BG_SURFACE,
          borderColor:
            mode === 'outlined'
              ? colors.BG_BORDER
              : isLight
              ? 'rgba(148, 163, 184, 0.28)'
              : 'rgba(255, 255, 255, 0.14)',
          borderTopColor: isLight
            ? 'rgba(255, 255, 255, 0.95)'
            : 'rgba(255, 255, 255, 0.20)',
        },
        mode === 'outlined' ? styles.outlined : styles.tonal,
        isLight && SHADOWS.subtle,
        noPadding && styles.noPadding,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.LG,
    padding: SPACING.MD,
    borderWidth: 1,
  },
  tonal: {
    ...SHADOWS.subtle,
  },
  outlined: {
    borderWidth: 1,
  },
  noPadding: {
    padding: 0,
  },
});

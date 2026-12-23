import React from 'react';
import {View, ActivityIndicator, Text, StyleSheet} from 'react-native';
import {SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useThemeColors} from '@/stores/themeStore';

interface LoadingSpinnerProps {
  message?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({
  message = 'Loading...',
  fullScreen = false,
}: LoadingSpinnerProps) {
  const colors = useThemeColors();
  return (
    <View
      style={[
        styles.container,
        fullScreen && [styles.fullScreen, {backgroundColor: colors.BG_DEEP}],
      ]}>
      <ActivityIndicator size="large" color={colors.PRIMARY} />
      {message ? (
        <Text style={[styles.message, {color: colors.TEXT_SECONDARY}]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.XL,
  },
  fullScreen: {
    flex: 1,
  },
  message: {
    fontFamily: FONTS.MEDIUM,
    marginTop: SPACING.MD,
    fontSize: 14,
  },
});

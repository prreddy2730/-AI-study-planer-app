import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Button} from './Button';
import {SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {getErrorMessage, isTimeoutError} from '@/utils/errorHandler';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon} from './AppIcon';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}

export function ErrorState({error, onRetry, title}: ErrorStateProps) {
  const isTimeout = isTimeoutError(error);
  const message = getErrorMessage(error);
  const colors = useThemeColors();

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconCircle,
          {backgroundColor: colors.DANGER + '16', borderColor: colors.DANGER + '33'},
        ]}>
        <AppIcon
          name={isTimeout ? 'clock' : 'alert-triangle'}
          size={26}
          color={isTimeout ? colors.WARNING : colors.DANGER}
        />
      </View>
      <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>
        {title ?? (isTimeout ? 'Server is waking up…' : 'Something went wrong')}
      </Text>
      <Text style={[styles.message, {color: colors.TEXT_SECONDARY}]}>{message}</Text>
      {isTimeout && (
        <Text style={[styles.hint, {color: colors.TEXT_MUTED}]}>
          The backend may be starting from cold. Please wait a moment.
        </Text>
      )}
      {onRetry && (
        <Button
          label="Try Again"
          onPress={onRetry}
          variant="secondary"
          style={styles.button}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.XXL,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.MD,
  },
  title: {
    fontFamily: FONTS.BOLD,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: SPACING.SM,
  },
  message: {
    fontFamily: FONTS.REGULAR,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.MD,
  },
  hint: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: SPACING.MD,
  },
  button: {marginTop: SPACING.SM, minWidth: 140},
});

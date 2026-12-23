import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Button} from './Button';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon, type AppIconName} from './AppIcon';

interface EmptyStateProps {
  icon?: AppIconName | string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

const VALID_ICONS = new Set<string>([
  'home', 'calendar', 'clock', 'book-open', 'file-text', 'message-square',
  'bar-chart-2', 'settings', 'user', 'users', 'zap', 'target', 'award', 'folder',
  'clipboard', 'archive', 'cpu', 'layers', 'compass', 'bookmark',
]);

export function EmptyState({
  icon = 'folder',
  title,
  subtitle,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const colors = useThemeColors();
  const iconName = (VALID_ICONS.has(icon) ? icon : 'folder') as AppIconName;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconCircle,
          {backgroundColor: colors.PRIMARY + '16', borderColor: colors.PRIMARY + '33'},
        ]}>
        <AppIcon name={iconName} size={28} color={colors.PRIMARY} />
      </View>
      <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>{title}</Text>
      {subtitle && <Text style={[styles.subtitle, {color: colors.TEXT_SECONDARY}]}>{subtitle}</Text>}
      {actionLabel && onAction && (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="primary"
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
    width: 60,
    height: 60,
    borderRadius: 30,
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
  subtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  button: {
    marginTop: SPACING.LG,
    minWidth: 160,
    borderRadius: RADIUS.MD,
  },
});

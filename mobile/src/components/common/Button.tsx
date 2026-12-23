import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon, type AppIconName} from './AppIcon';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: AppIconName;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  textStyle,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const colors = useThemeColors();

  const variantStyle: ViewStyle =
    variant === 'primary'
      ? {
          backgroundColor: colors.PRIMARY,
          shadowColor: colors.PRIMARY,
          shadowOffset: {width: 0, height: 6},
          shadowOpacity: 0.28,
          shadowRadius: 12,
          elevation: 6,
        }
      : variant === 'secondary'
      ? {
          backgroundColor: colors.BG_SURFACE,
          borderWidth: 1,
          borderColor: colors.BG_BORDER,
        }
      : variant === 'danger'
      ? {
          backgroundColor: colors.DANGER + '1A',
          borderWidth: 1,
          borderColor: colors.DANGER + '44',
        }
      : {backgroundColor: 'transparent'};

  const labelColor =
    variant === 'primary'
      ? colors.TEXT_INVERSE
      : variant === 'danger'
      ? colors.DANGER
      : variant === 'secondary'
      ? colors.TEXT_PRIMARY
      : colors.PRIMARY;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
      style={[
        styles.base,
        variantStyle,
        styles[`size_${size}`],
        isDisabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={labelColor} />
      ) : (
        <>
          {icon ? (
            <AppIcon
              name={icon}
              size={size === 'sm' ? 14 : 17}
              color={labelColor}
            />
          ) : null}
          <Text style={[styles.label, {color: labelColor}, textStyle]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.LG,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  disabled: {
    opacity: 0.5,
  },
  size_sm: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.XS + 2,
    minHeight: 38,
    borderRadius: RADIUS.SM,
  },
  size_md: {
    paddingHorizontal: SPACING.LG,
    paddingVertical: SPACING.SM + 4,
    minHeight: 48,
  },
  size_lg: {
    paddingHorizontal: SPACING.XL,
    paddingVertical: SPACING.MD,
    minHeight: 54,
  },
  label: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 15,
  },
});

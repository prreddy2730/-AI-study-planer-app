import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useNavigation} from '@react-navigation/native';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon} from './AppIcon';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  rightElement?: React.ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  rightElement,
}: ScreenHeaderProps) {
  const navigation = useNavigation();
  const colors = useThemeColors();

  const isLight = colors.mode === 'light';

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: isLight
            ? 'rgba(239, 243, 250, 0.80)'
            : 'rgba(11, 16, 32, 0.80)',
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.BG_BORDER,
        },
      ]}>
      <View style={styles.left}>
        {showBack && (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[
              styles.backBtn,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: colors.BG_BORDER,
              },
            ]}
            activeOpacity={0.75}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
            <AppIcon name="arrow-left" size={18} color={colors.TEXT_PRIMARY} />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle && (
            <Text style={[styles.subtitle, {color: colors.TEXT_SECONDARY}]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      {rightElement && <View style={styles.right}>{rightElement}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingTop: 12,
    paddingBottom: 12,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    marginLeft: SPACING.SM,
  },
  title: {
    fontFamily: FONTS.BOLD,
    fontSize: 23,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 13,
    marginTop: 2,
  },
});

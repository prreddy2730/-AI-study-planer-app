import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet, Animated, Easing} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {AppIcon} from '@/components/common/AppIcon';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {OrbitingHalo} from '@/components/common/Motion';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import type {AuthStackParamList} from '@/navigation/AuthStack';

type SplashNav = NativeStackNavigationProp<AuthStackParamList, 'Splash'>;

export function SplashScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<SplashNav>();
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      navigation.replace('Login');
    }, 1700);

    return () => clearTimeout(timer);
  }, [navigation, scaleAnim, fadeAnim]);

  return (
    <View style={[styles.container, {backgroundColor: colors.BG_DEEP}]}>
      <AlpineHorizonArt height={300} variant="auth" style={styles.backdrop} />

      <Animated.View
        style={[
          styles.logoBox,
          {opacity: fadeAnim, transform: [{scale: scaleAnim}]},
        ]}>
        <OrbitingHalo size={108} color={colors.PRIMARY}>
          <View
            style={[
              styles.logoBadge,
              {
                backgroundColor: colors.PRIMARY + '1C',
                borderColor: colors.PRIMARY + '66',
              },
            ]}>
            <AppIcon name="book-open" size={38} color={colors.PRIMARY} />
          </View>
        </OrbitingHalo>
        <Text style={[styles.appName, {color: colors.TEXT_PRIMARY}]}>
          AI Study{' '}
          <Text style={[styles.appNameItalic, {color: colors.PRIMARY}]}>
            Planner
          </Text>
        </Text>
        <Text style={[styles.tagline, {color: colors.TEXT_SECONDARY}]}>
          Focused schedules, calm exam prep.
        </Text>
      </Animated.View>

      <View style={styles.footer}>
        <Text style={[styles.footerCaption, {color: colors.TEXT_MUTED}]}>
          Syncing your workspace
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  logoBox: {alignItems: 'center', gap: 10, paddingHorizontal: SPACING.LG},
  logoBadge: {
    width: 82,
    height: 82,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontFamily: FONTS.BOLD,
    fontSize: 31,
    letterSpacing: -0.7,
  },
  appNameItalic: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 35,
  },
  tagline: {
    fontFamily: FONTS.REGULAR,
    fontSize: 15,
  },
  footer: {position: 'absolute', bottom: SPACING.XXL},
  footerCaption: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
  },
});

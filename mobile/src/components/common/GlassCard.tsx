import React, {useEffect, useRef} from 'react';
import {
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useThemeColors} from '@/stores/themeStore';
import {RADIUS, SHADOWS} from '@/constants/theme';

export type GlassTone = 'teal' | 'sky' | 'amber' | 'aurora' | 'none';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  ambientTone?: GlassTone;
  borderRadius?: number;
  shimmer?: boolean;
  padding?: number;
}

/**
 * Architectural optical glass surface engineered for React Native Android & iOS:
 *  - Recessed ambient light orbs softly diffused inside the card bounds
 *  - Multi-stop diagonal translucent frost gradient
 *  - Asymmetric specular bevel borders (bright top-left light catch, soft shadow edge)
 *  - Optional slow diagonal optical sheen sweep
 */
export function GlassCard({
  children,
  style,
  contentStyle,
  ambientTone = 'teal',
  borderRadius = RADIUS.XL,
  shimmer = false,
  padding = 18,
}: GlassCardProps) {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  const sweepAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shimmer) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(2600),
        Animated.timing(sweepAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sweepAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer, sweepAnim]);

  const frostColors = isLight
    ? [
        'rgba(255, 255, 255, 0.88)',
        'rgba(235, 249, 255, 0.78)',
        'rgba(224, 242, 254, 0.72)',
      ]
    : [
        'rgba(18, 38, 56, 0.78)',
        'rgba(13, 28, 42, 0.84)',
        'rgba(7, 17, 26, 0.90)',
      ];

  const primaryOrbColor = (() => {
    switch (ambientTone) {
      case 'sky':
        return isLight
          ? 'rgba(14, 165, 233, 0.11)'
          : 'rgba(56, 189, 248, 0.18)';
      case 'amber':
        return isLight
          ? 'rgba(217, 119, 6, 0.08)'
          : 'rgba(251, 191, 36, 0.14)';
      case 'aurora':
        return isLight
          ? 'rgba(6, 182, 212, 0.12)'
          : 'rgba(34, 211, 238, 0.18)';
      case 'none':
        return 'transparent';
      case 'teal':
      default:
        return isLight
          ? 'rgba(2, 132, 199, 0.10)'
          : 'rgba(34, 211, 238, 0.16)';
    }
  })();

  const secondaryOrbColor = (() => {
    switch (ambientTone) {
      case 'aurora':
        return isLight
          ? 'rgba(2, 132, 199, 0.08)'
          : 'rgba(56, 189, 248, 0.14)';
      case 'teal':
        return isLight
          ? 'rgba(6, 182, 212, 0.08)'
          : 'rgba(14, 165, 233, 0.12)';
      case 'none':
        return 'transparent';
      default:
        return isLight
          ? 'rgba(2, 132, 199, 0.07)'
          : 'rgba(34, 211, 238, 0.10)';
    }
  })();

  const sheenTranslateX = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-220, 420],
  });
  const sheenOpacity = sweepAnim.interpolate({
    inputRange: [0, 0.25, 0.75, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <View
      style={[
        styles.outer,
        {
          borderRadius,
          borderTopColor: isLight
            ? 'rgba(255, 255, 255, 0.98)'
            : 'rgba(255, 255, 255, 0.18)',
          borderLeftColor: isLight
            ? 'rgba(255, 255, 255, 0.90)'
            : 'rgba(255, 255, 255, 0.11)',
          borderRightColor: isLight
            ? 'rgba(148, 163, 184, 0.24)'
            : 'rgba(255, 255, 255, 0.10)',
          borderBottomColor: isLight
            ? 'rgba(148, 163, 184, 0.30)'
            : 'rgba(255, 255, 255, 0.10)',
        },
        SHADOWS.card,
        style,
      ]}>
      <LinearGradient
        colors={frostColors}
        start={{x: 0.05, y: 0}}
        end={{x: 0.95, y: 1}}
        style={[styles.innerGradient, {borderRadius, padding}]}>
        {/* Ambient light refraction orbs */}
        {ambientTone !== 'none' && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View
              style={[
                styles.orbPrimary,
                {backgroundColor: primaryOrbColor},
              ]}
            />
            <View
              style={[
                styles.orbSecondary,
                {backgroundColor: secondaryOrbColor},
              ]}
            />
          </View>
        )}

        {/* Top hairline optical highlight */}
        <LinearGradient
          colors={
            isLight
              ? ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0)']
              : ['rgba(167, 243, 232, 0.14)', 'rgba(167, 243, 232, 0)']
          }
          start={{x: 0.5, y: 0}}
          end={{x: 0.5, y: 1}}
          style={styles.topSpecular}
          pointerEvents="none"
        />

        {/* Optional slow diagonal glass shimmer sweep */}
        {shimmer && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.shimmerTrack,
              {
                opacity: sheenOpacity,
                transform: [{translateX: sheenTranslateX}, {rotate: '22deg'}],
              },
            ]}>
            <LinearGradient
              colors={[
                'transparent',
                isLight
                  ? 'rgba(255, 255, 255, 0.55)'
                  : 'rgba(167, 243, 232, 0.09)',
                'transparent',
              ]}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        )}

        <View style={[styles.body, contentStyle]}>{children}</View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: 'hidden',
    borderTopWidth: 1.25,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  innerGradient: {
    position: 'relative',
    overflow: 'hidden',
  },
  orbPrimary: {
    position: 'absolute',
    top: -48,
    right: -32,
    width: 156,
    height: 156,
    borderRadius: 78,
  },
  orbSecondary: {
    position: 'absolute',
    bottom: -56,
    left: -36,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 22,
  },
  shimmerTrack: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 90,
  },
  body: {
    position: 'relative',
    zIndex: 1,
  },
});

import React, {useEffect, useRef} from 'react';
import {
  Animated,
  Easing,
  View,
  StyleSheet,
  ViewStyle,
  StyleProp,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useThemeColors} from '@/stores/themeStore';

interface AlpineHorizonArtProps {
  style?: StyleProp<ViewStyle>;
  height?: number;
  variant?: 'hero' | 'auth' | 'analytics';
}

/**
 * Multi-depth pure-RN atmospheric mountain landscape:
 *  - Gently breathing aurora curtain across sky
 *  - Orbiting/glowing celestial halo in auth sky
 *  - 5-plane overlapping alpine silhouettes with subtle specular crest edges
 *  - Subtle topographic horizon rings for rich editorial depth
 */
export function AlpineHorizonArt({
  style,
  height = 180,
  variant = 'hero',
}: AlpineHorizonArtProps) {
  const colors = useThemeColors();
  const isDark = colors.mode === 'dark';
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim]);

  const orbDriftY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });
  const auroraShiftX = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 12],
  });
  const starTwinkle = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.35, 0.92, 0.4],
  });

  const skyColors =
    variant === 'auth'
      ? isDark
        ? ['#0B2239', '#071626', colors.BG_DEEP]
        : ['#CFFAFE', '#E0F2FE', colors.BG_DEEP]
      : variant === 'analytics'
      ? isDark
        ? ['rgba(34, 211, 238, 0.16)', 'rgba(13, 28, 42, 0.28)', 'transparent']
        : ['rgba(6, 182, 212, 0.12)', 'rgba(255, 255, 255, 0.22)', 'transparent']
      : isDark
      ? ['rgba(56, 189, 248, 0.18)', 'rgba(13, 28, 42, 0.30)', 'transparent']
      : ['rgba(2, 132, 199, 0.12)', 'rgba(255, 255, 255, 0.22)', 'transparent'];

  const ridgeFar = isDark
    ? 'rgba(56, 189, 248, 0.10)'
    : 'rgba(6, 182, 212, 0.08)';
  const ridgeBack = isDark
    ? 'rgba(34, 211, 238, 0.14)'
    : 'rgba(2, 132, 199, 0.10)';
  const ridgeMid = isDark
    ? 'rgba(14, 41, 62, 0.72)'
    : 'rgba(2, 132, 199, 0.13)';
  const ridgeFront = isDark
    ? 'rgba(7, 22, 36, 0.88)'
    : 'rgba(3, 105, 161, 0.17)';
  const ridgeCrest = isDark
    ? 'rgba(165, 243, 252, 0.22)'
    : 'rgba(6, 182, 212, 0.18)';
  const contourBorder = isDark
    ? 'rgba(165, 243, 252, 0.12)'
    : 'rgba(2, 132, 199, 0.10)';
  const moonBg = isDark
    ? 'rgba(34, 211, 238, 0.20)'
    : 'rgba(2, 132, 199, 0.14)';
  const starBg = isDark ? '#CFFAFE' : '#0284C7';

  return (
    <View style={[styles.wrap, {height}, style]} pointerEvents="none">
      <LinearGradient
        colors={skyColors}
        start={{x: 0.1, y: 0}}
        end={{x: 0.9, y: 1}}
        style={StyleSheet.absoluteFill}
      />

      {/* Drifting aurora ribbon */}
      <Animated.View
        style={[
          styles.auroraRibbon,
          {
            transform: [
              {translateX: auroraShiftX},
              {translateY: orbDriftY},
              {rotate: '-5deg'},
            ],
          },
        ]}>
        <LinearGradient
          colors={
            isDark
              ? [
                  'transparent',
                  'rgba(46, 230, 197, 0.14)',
                  'rgba(56, 189, 248, 0.14)',
                  'transparent',
                ]
              : [
                  'transparent',
                  'rgba(18, 148, 126, 0.12)',
                  'rgba(2, 132, 199, 0.09)',
                  'transparent',
                ]
          }
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Delicate topographic radar/horizon arcs */}
      <View style={[styles.contourOuter, {borderColor: contourBorder}]} />
      <View style={[styles.contourInner, {borderColor: contourBorder}]} />

      {/* Celestial orb (only in auth backdrop so Hero & Analytics ProgressRing stay uncluttered) */}
      {variant === 'auth' && (
        <Animated.View
          style={[
            styles.orbOuter,
            {
              borderColor: contourBorder,
              right: 22,
              top: 20,
              transform: [{translateY: orbDriftY}],
            },
          ]}>
          <View style={[styles.orb, {backgroundColor: moonBg}]}>
            <View
              style={[
                styles.orbCore,
                {
                  backgroundColor: isDark
                    ? 'rgba(167, 243, 224, 0.72)'
                    : 'rgba(10, 107, 90, 0.40)',
                },
              ]}
            />
          </View>
        </Animated.View>
      )}

      {/* Twinkling quiet stars on auth backdrop */}
      {variant === 'auth' && (
        <Animated.View style={[StyleSheet.absoluteFill, {opacity: starTwinkle}]}>
          <View style={[styles.star, {top: 24, left: '20%', backgroundColor: starBg}]} />
          <View style={[styles.starSmall, {top: 44, left: '44%', backgroundColor: starBg}]} />
          <View style={[styles.star, {top: 18, left: '62%', backgroundColor: starBg}]} />
          <View style={[styles.starSmall, {top: 58, left: '76%', backgroundColor: starBg}]} />
          <View style={[styles.starSmall, {top: 34, left: '34%', backgroundColor: starBg}]} />
        </Animated.View>
      )}

      {/* Far horizon atmospheric peak */}
      <View style={[styles.ridgeFar, {backgroundColor: ridgeFar}]} />

      {/* Distant mountain ridge */}
      <View
        style={[
          styles.ridgeBackLeft,
          {backgroundColor: ridgeBack, borderTopColor: ridgeCrest},
        ]}
      />
      <View
        style={[
          styles.ridgeBackRight,
          {backgroundColor: ridgeBack, borderTopColor: ridgeCrest},
        ]}
      />

      {/* Mid alpine silhouette with specular ridge edge */}
      <View
        style={[
          styles.ridgeMidLeft,
          {backgroundColor: ridgeMid, borderTopColor: ridgeCrest},
        ]}
      />
      <View
        style={[
          styles.ridgeMidRight,
          {backgroundColor: ridgeMid, borderTopColor: ridgeCrest},
        ]}
      />

      {/* Foreground slope */}
      <View
        style={[
          styles.ridgeFront,
          {backgroundColor: ridgeFront, borderTopColor: ridgeCrest},
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    position: 'relative',
  },
  auroraRibbon: {
    position: 'absolute',
    left: '-20%',
    right: '-20%',
    top: '20%',
    height: 62,
    borderRadius: 40,
  },
  contourOuter: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    right: -60,
    bottom: -95,
  },
  contourInner: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1,
    borderStyle: 'dashed',
    right: -25,
    bottom: -65,
  },
  orbOuter: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbCore: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  star: {
    position: 'absolute',
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  starSmall: {
    position: 'absolute',
    width: 2,
    height: 2,
    borderRadius: 1,
  },
  ridgeFar: {
    position: 'absolute',
    bottom: -36,
    left: '16%',
    width: 240,
    height: 120,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 100,
    transform: [{rotate: '-4deg'}],
  },
  ridgeBackLeft: {
    position: 'absolute',
    bottom: -44,
    left: -30,
    width: 215,
    height: 125,
    borderTopRightRadius: 92,
    borderTopWidth: StyleSheet.hairlineWidth,
    transform: [{rotate: '-11deg'}],
  },
  ridgeBackRight: {
    position: 'absolute',
    bottom: -52,
    right: -35,
    width: 255,
    height: 145,
    borderTopLeftRadius: 112,
    borderTopWidth: StyleSheet.hairlineWidth,
    transform: [{rotate: '14deg'}],
  },
  ridgeMidLeft: {
    position: 'absolute',
    bottom: -58,
    left: 25,
    width: 220,
    height: 115,
    borderTopLeftRadius: 72,
    borderTopRightRadius: 96,
    borderTopWidth: 1,
    transform: [{rotate: '8deg'}],
  },
  ridgeMidRight: {
    position: 'absolute',
    bottom: -62,
    right: -20,
    width: 215,
    height: 122,
    borderTopLeftRadius: 95,
    borderTopWidth: 1,
    transform: [{rotate: '-13deg'}],
  },
  ridgeFront: {
    position: 'absolute',
    bottom: -68,
    left: -40,
    right: -40,
    height: 86,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 140,
    borderTopWidth: 1,
  },
});

import {useReducedMotion} from './Motion';
import React, {useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, View, Text, StyleSheet} from 'react-native';
import {useThemeColors} from '@/stores/themeStore';
import {FONTS} from '@/constants/typography';

interface ProgressRingProps {
  progress: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
}

const SEGMENTS = 60;

/**
 * Pure-RN circular progress ring built from tangential overlapping capsules over
 * a uniform background track with smooth entrance animation and leading endpoint cap.
 */
export function ProgressRing({
  progress,
  size = 76,
  strokeWidth = 7,
  color,
  trackColor,
  label,
  sublabel,
}: ProgressRingProps) {
  const colors = useThemeColors();
  const clamped = Math.max(
    0,
    Math.min(100, Number.isFinite(progress) ? progress : 0),
  );
  const activeColor = color || colors.PRIMARY;
  const bgTrack =
    trackColor ||
    (colors.mode === 'dark'
      ? 'rgba(255,255,255,0.11)'
      : 'rgba(14,44,48,0.10)');

  const reveal = useRef(new Animated.Value(0.86)).current;
  const fade = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){reveal.setValue(1);fade.setValue(1);return;}
    const enter=Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(reveal, {
        toValue: 1,
        speed: 14,
        bounciness: 6,
        useNativeDriver: true,
      }),
    ]);
    enter.start();
    return ()=>enter.stop();
  }, [skip, fade, reveal]);

  const half = size / 2;
  const radius = (size - strokeWidth) / 2;
  const filledCount =
    clamped >= 99.5
      ? SEGMENTS
      : clamped <= 0
      ? 0
      : Math.max(1, Math.round((clamped / 100) * SEGMENTS));

  const segThick = Math.max(4, (2 * Math.PI * radius) / SEGMENTS + 1.5);
  const segLen = strokeWidth;

  const segments = useMemo(() => {
    const items: {
      key: number;
      left: number;
      top: number;
      deg: string;
    }[] = [];
    for (let i = 0; i < filledCount; i++) {
      const ratio = i / SEGMENTS;
      const theta = ratio * 2 * Math.PI;
      const cx = half + radius * Math.sin(theta);
      const cy = half - radius * Math.cos(theta);
      items.push({
        key: i,
        left: cx - segThick / 2,
        top: cy - segLen / 2,
        deg: `${ratio * 360}deg`,
      });
    }
    return items;
  }, [filledCount, half, radius, segLen, segThick]);

  const tipSegment = segments.length > 0 ? segments[segments.length - 1] : null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          opacity: fade,
          transform: [{scale: reveal}],
        },
      ]}>
      <View
        style={[
          styles.trackRing,
          {
            width: size,
            height: size,
            borderRadius: half,
            borderWidth: strokeWidth,
            borderColor: bgTrack,
          },
        ]}
      />

      {segments.map(seg => (
        <View
          key={seg.key}
          style={[
            styles.segment,
            {
              left: seg.left,
              top: seg.top,
              width: segThick,
              height: segLen,
              borderRadius: Math.min(segThick, segLen) / 2,
              backgroundColor: activeColor,
              transform: [{rotate: seg.deg}],
            },
          ]}
        />
      ))}

      {tipSegment && clamped < 99.5 && (
        <View
          style={{
            position: 'absolute',
            left: tipSegment.left + (segThick - strokeWidth) / 2,
            top: tipSegment.top,
            width: strokeWidth,
            height: strokeWidth,
            borderRadius: strokeWidth / 2,
            backgroundColor: colors.PRIMARY_LIGHT,
          }}
        />
      )}

      <View style={styles.centerContent}>
        <Text
          style={[
            styles.valueText,
            {
              color: colors.TEXT_PRIMARY,
              fontSize: size >= 90 ? 22 : size >= 70 ? 16 : 13,
            },
          ]}>
          {label ?? `${Math.round(clamped)}%`}
        </Text>
        {sublabel ? (
          <Text
            style={[styles.subText, {color: colors.TEXT_MUTED}]}
            numberOfLines={1}>
            {sublabel}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  trackRing: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  segment: {
    position: 'absolute',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueText: {
    fontFamily: FONTS.BOLD,
    fontVariant: ['tabular-nums'],
  },
  subText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 9,
    marginTop: -1,
  },
});

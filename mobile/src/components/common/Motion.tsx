import React, {useEffect, useRef} from 'react';
import {
  Animated,
  AccessibilityInfo,
  Text,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

// A single subscription keeps the device preference consistent across all cards.
let reduced=false;
const listeners=new Set<()=>void>();
let subscription: ReturnType<typeof AccessibilityInfo.addEventListener> | undefined;
function updateReduced(value:boolean){
  reduced=value;
  listeners.forEach(notify=>notify());
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  if(listeners.size===1){
    AccessibilityInfo.isReduceMotionEnabled?.()?.then(updateReduced).catch(()=>{});
    subscription=AccessibilityInfo.addEventListener?.('reduceMotionChanged',updateReduced);
  }
  return ()=>{
    listeners.delete(listener);
    if(!listeners.size)subscription?.remove();
  };
}
export function useReducedMotion(){
  return React.useSyncExternalStore(subscribe,()=>reduced);
}
export function RollingNumber({value}:{value:number}){
  const skip=useReducedMotion();
  const [shown,setShown]=React.useState(value);
  const last=useRef(value);
  useEffect(()=>{
    const from=last.current;
    last.current=value;
    if(skip||from===value){setShown(value);return;}
    const start=Date.now();
    const id=setInterval(()=>{
      const p=Math.min(1,(Date.now()-start)/420);
      setShown(Math.round(value+(from-value)*Math.pow(1-p,3)));
      if(p>=1)clearInterval(id);
    },32);
    return ()=>clearInterval(id);
  },[skip,value]);
  return <Text style={{fontVariant:['tabular-nums']}}>{shown}</Text>;
}

interface FadeSlideInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth UI-thread entrance animation for cards, headers, and list items.
 */
export function FadeSlideIn({
  children,
  delay = 0,
  duration = 340,
  offset = 14,
  style,
}: FadeSlideInProps) {
  const progress = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){progress.setValue(1);return;}
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [skip, delay, duration, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [offset, 0],
  });

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{translateY}],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

interface PressableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Tactile spring-scale button wrapper for interactive cards, chips, and actions.
 */
export function PressableScale({
  children,
  onPress,
  disabled,
  scaleTo = 0.965,
  style,
  accessibilityLabel,
}: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const skip=useReducedMotion();
  const animateTo = (toValue: number) => {
    if(skip){scale.setValue(1);return;}
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      stiffness: 280,
      damping: 22,
      mass: 1,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => !disabled && animateTo(scaleTo)}
      onPressOut={() => animateTo(1)}
      accessibilityLabel={accessibilityLabel}
      style={style}>
      <Animated.View style={{transform: [{scale}]}}>{children}</Animated.View>
    </Pressable>
  );
}

interface PulsingDotProps {
  color: string;
  size?: number;
}

/**
 * Ambient pulsing live status beacon for active focus windows and AI connection.
 */
export function PulsingDot({color, size = 8}: PulsingDotProps) {
  const pulse = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){pulse.setValue(0);return;}
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1300,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [skip, pulse]);

  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.25],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.6, 0.45, 0],
  });

  return (
    <View style={[styles.dotWrap, {width: size * 2.4, height: size * 2.4}]}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity: haloOpacity,
          transform: [{scale: haloScale}],
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

interface TypingWaveDotsProps {
  color: string;
}

/**
 * 3-dot wave indicator for AI response generation state.
 */
export function TypingWaveDots({color}: TypingWaveDotsProps) {
  const d0 = useRef(new Animated.Value(0)).current;
  const d1 = useRef(new Animated.Value(0)).current;
  const d2 = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){return;}
    const makeDot = (val: Animated.Value, delayMs: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delayMs),
          Animated.timing(val, {
            toValue: 1,
            duration: 320,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 320,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay(320 - delayMs),
        ]),
      );

    const a0 = makeDot(d0, 0);
    const a1 = makeDot(d1, 140);
    const a2 = makeDot(d2, 280);
    a0.start();
    a1.start();
    a2.start();
    return () => {
      a0.stop();
      a1.stop();
      a2.stop();
    };
  }, [skip, d0, d1, d2]);

  return (
    <View style={styles.waveRow}>
      {[d0, d1, d2].map((val, idx) => {
        const translateY = val.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -4],
        });
        const opacity = val.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        });
        return (
          <Animated.View
            key={idx}
            style={[
              styles.waveDot,
              {
                backgroundColor: color,
                opacity,
                transform: [{translateY}],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

interface ShimmerSweepProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  intervalMs?: number;
}

/**
 * Diagonal luminous shimmer sweep for primary CTAs and featured focal capsules.
 */
export function ShimmerSweep({
  children,
  style,
  borderRadius = 14,
  intervalMs = 3400,
}: ShimmerSweepProps) {
  const anim = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){anim.setValue(0);return;}
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(intervalMs),
        Animated.timing(anim, {
          toValue: 1,
          duration: 1150,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [skip, anim, intervalMs]);

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 320],
  });
  const opacity = anim.interpolate({
    inputRange: [0, 0.15, 0.85, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <View style={[styles.shimmerOuter, {borderRadius}, style]}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shimmerBeam,
          {
            opacity,
            transform: [{translateX}, {rotate: '20deg'}],
          },
        ]}>
        <LinearGradient
          colors={[
            'transparent',
            'rgba(255, 255, 255, 0.24)',
            'transparent',
          ]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

interface OrbitingHaloProps {
  size?: number;
  color: string;
  children?: React.ReactNode;
}

/**
 * Breathing luminous double-ring halo around focal emblems (Splash, AI Tutor, Profile).
 */
export function OrbitingHalo({size = 86, color, children}: OrbitingHaloProps) {
  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){return;}
    const s = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 14000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    s.start();
    b.start();
    return () => {
      s.stop();
      b.stop();
    };
  }, [skip, spin, breathe]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const scale = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.07],
  });
  const haloOpacity = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [0.32, 0.68],
  });

  return (
    <View style={[styles.orbitWrap, {width: size, height: size}]}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.5,
          borderColor: color + '35',
          backgroundColor: color + '0D',
          opacity: haloOpacity,
          transform: [{scale}],
        }}
      />
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size - 4,
          height: size - 4,
          borderRadius: (size - 4) / 2,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: color + '55',
          transform: [{rotate}],
        }}
      />
      {children}
    </View>
  );
}

interface AnimatedBarFillProps {
  percent: number;
  color: string;
  trackColor: string;
  height?: number;
  delay?: number;
}

/**
 * Smooth left-anchored animated bar meter using scaleX with native driver.
 */
export function AnimatedBarFill({
  percent,
  color,
  trackColor,
  height = 7,
  delay = 120,
}: AnimatedBarFillProps) {
  const clamped = Math.max(
    0,
    Math.min(100, Number.isFinite(percent) ? percent : 0),
  );
  const progress = useRef(new Animated.Value(0)).current;

  const skip=useReducedMotion();
  useEffect(() => {
    if(skip){progress.setValue(clamped/100);return;}
    const anim = Animated.timing(progress, {
      toValue: clamped / 100,
      duration: 650,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [skip, clamped, delay, progress]);

  const widthPct = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        styles.barTrack,
        {height, borderRadius: height / 2, backgroundColor: trackColor},
      ]}>
      <Animated.View
        style={{
          height: '100%',
          width: widthPct,
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 16,
  },
  waveDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  shimmerOuter: {
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerBeam: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    width: 72,
  },
  orbitWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  barTrack: {
    overflow: 'hidden',
    width: '100%',
  },
});

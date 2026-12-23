import React from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {BlurView} from '@react-native-community/blur';
import LinearGradient from 'react-native-linear-gradient';
import {useThemeColors} from '@/stores/themeStore';
import {RADIUS} from '@/constants/theme';

export type SmokedGlassIntensity = 'dock' | 'popover' | 'sheet' | 'pill';

interface SmokedGlassSurfaceProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  intensity?: SmokedGlassIntensity;
  padding?: number;
  topBevelOnly?: boolean;
  fill?: boolean;
}

/**
 * Rich live-blur smoked glass container powered by Android RenderEffect / Dimezis BlurView
 * and iOS UIBlurEffect. Mirrors high-craft OS media/audio popovers:
 *  - Live hardware backdrop blur of moving content directly behind the surface
 *  - Deep smoked neutral charcoal overlay in Dark mode / crisp porcelain mist in Light mode
 *  - Asymmetric 1px specular rim border (bright zenith light catch, subtle side/bottom edge)
 *  - Elevated floating shadow without milky washed-out haze
 */
export function SmokedGlassSurface({
  children,
  style,
  contentStyle,
  borderRadius = RADIUS.XL,
  intensity = 'popover',
  padding,
  topBevelOnly = false,
  fill = false,
}: SmokedGlassSurfaceProps) {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';

  const blurRadius =
    intensity === 'dock'
      ? 20
      : intensity === 'sheet'
      ? 22
      : intensity === 'pill'
      ? 14
      : 22;

  const overlayColor = isLight
    ? intensity === 'dock'
      ? 'rgba(244, 247, 255, 0.72)'
      : intensity === 'sheet'
      ? 'rgba(248, 250, 255, 0.84)'
      : 'rgba(252, 253, 255, 0.80)'
    : intensity === 'dock'
    ? 'rgba(14, 19, 34, 0.72)'
    : intensity === 'sheet'
    ? 'rgba(17, 23, 40, 0.80)'
    : 'rgba(20, 27, 46, 0.74)';

  const sheenColors = isLight
    ? ['rgba(255, 255, 255, 0.65)', 'rgba(255, 255, 255, 0.12)']
    : ['rgba(255, 255, 255, 0.10)', 'rgba(255, 255, 255, 0.0)'];

  const rimStyles: ViewStyle = topBevelOnly
    ? {
        borderTopLeftRadius: borderRadius,
        borderTopRightRadius: borderRadius,
        borderTopWidth: 1,
        borderLeftWidth: StyleSheet.hairlineWidth,
        borderRightWidth: StyleSheet.hairlineWidth,
        borderTopColor: isLight
          ? 'rgba(255, 255, 255, 0.96)'
          : 'rgba(255, 255, 255, 0.16)',
        borderLeftColor: isLight
          ? 'rgba(148, 163, 184, 0.24)'
          : 'rgba(255, 255, 255, 0.10)',
        borderRightColor: isLight
          ? 'rgba(148, 163, 184, 0.24)'
          : 'rgba(255, 255, 255, 0.10)',
      }
    : {
        borderRadius,
        borderTopWidth: 1,
        borderLeftWidth: StyleSheet.hairlineWidth,
        borderRightWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderTopColor: isLight
          ? 'rgba(255, 255, 255, 0.98)'
          : 'rgba(255, 255, 255, 0.20)',
        borderLeftColor: isLight
          ? 'rgba(255, 255, 255, 0.88)'
          : 'rgba(255, 255, 255, 0.12)',
        borderRightColor: isLight
          ? 'rgba(148, 163, 184, 0.22)'
          : 'rgba(255, 255, 255, 0.10)',
        borderBottomColor: isLight
          ? 'rgba(148, 163, 184, 0.28)'
          : 'rgba(255, 255, 255, 0.10)',
      };

  const shadowStyle: ViewStyle =
    intensity === 'dock'
      ? {
          elevation: 20,
          shadowColor: '#000000',
          shadowOffset: {width: 0, height: 10},
          shadowOpacity: isLight ? 0.15 : 0.48,
          shadowRadius: 22,
        }
      : {
          elevation: 24,
          shadowColor: '#000000',
          shadowOffset: {width: 0, height: 14},
          shadowOpacity: isLight ? 0.18 : 0.56,
          shadowRadius: 28,
        };

  return (
    <View style={[styles.outer, fill && StyleSheet.absoluteFill, rimStyles, shadowStyle, style]}>
      <View
        style={[
          styles.clipWrap,
          fill && StyleSheet.absoluteFill,
          topBevelOnly
            ? {borderTopLeftRadius: borderRadius, borderTopRightRadius: borderRadius}
            : {borderRadius},
        ]}>
        {/* Real live backdrop blur layer — kept sibling-only (pointerEvents="none") for Android compatibility */}
        {Platform.OS === 'android' || Platform.OS === 'ios' ? (
          <BlurView
            style={StyleSheet.absoluteFill}
            blurType={isLight ? 'light' : 'dark'}
            blurAmount={blurRadius}
            blurRadius={Platform.OS === 'android' ? blurRadius : undefined}
            downsampleFactor={Platform.OS === 'android' ? 4 : undefined}
            overlayColor={overlayColor}
          />
        ) : (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, {backgroundColor: overlayColor}]}
          />
        )}

        {/* Delicate zenith reflection band */}
        <LinearGradient
          colors={sheenColors}
          start={{x: 0.5, y: 0}}
          end={{x: 0.5, y: 1}}
          style={styles.topSpecular}
          pointerEvents="none"
        />

        {children != null && (
          <View style={[styles.content, padding !== undefined && {padding}, contentStyle]}>
            {children}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'transparent',
  },
  clipWrap: {
    overflow: 'hidden',
    position: 'relative',
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 28,
  },
  content: {
    position: 'relative',
    zIndex: 1,
  },
});

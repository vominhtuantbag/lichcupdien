import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { WeatherGlyph } from '@/components/weather/WeatherGlyph';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { WeatherIconName } from '@/types';

interface WeatherAnimatedIconProps {
  icon: WeatherIconName;
  weatherCode: number;
  isDay: boolean;
  size?: number;
  color?: string;
}

function RainDrop({ delay, left, reduceMotion }: { delay: number; left: number; reduceMotion: boolean }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.2);

  useEffect(() => {
    if (reduceMotion) {
      translateY.value = 6;
      opacity.value = 0.55;
      return;
    }
    translateY.value = withDelay(
      delay,
      withRepeat(withTiming(12, { duration: 900, easing: Easing.in(Easing.quad) }), -1, false),
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(0.9, { duration: 200 }), withTiming(0.15, { duration: 700 })),
        -1,
        false,
      ),
    );
  }, [delay, opacity, reduceMotion, translateY]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return <Animated.View style={[styles.drop, { left }, style]} />;
}

/** Animation nhẹ theo weather_code: nắng, mây, mưa/dông, đêm. */
export function WeatherAnimatedIcon({
  icon,
  weatherCode,
  isDay,
  size = 26,
  color = '#0F4C81',
}: WeatherAnimatedIconProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const drift = useSharedValue(0);
  const glow = useSharedValue(0.75);
  const flash = useSharedValue(1);

  const kind =
    weatherCode >= 95
      ? 'storm'
      : weatherCode >= 51
        ? 'rain'
        : !isDay && weatherCode <= 2
          ? 'night'
          : weatherCode === 0
            ? 'sun'
            : 'cloud';

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      drift.value = 0;
      glow.value = 1;
      flash.value = 1;
      return;
    }
    if (kind === 'sun') {
      pulse.value = withRepeat(withTiming(1.08, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, true);
    }
    if (kind === 'cloud') {
      drift.value = withRepeat(withTiming(4, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    }
    if (kind === 'night') {
      glow.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true);
    }
    if (kind === 'storm') {
      flash.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1600 }),
          withTiming(0.35, { duration: 80 }),
          withTiming(1, { duration: 90 }),
          withTiming(0.45, { duration: 70 }),
          withTiming(1, { duration: 120 }),
        ),
        -1,
        false,
      );
    }
  }, [drift, flash, glow, kind, pulse, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: kind === 'night' ? glow.value : kind === 'storm' ? flash.value : 1,
    transform: [
      { scale: kind === 'sun' ? pulse.value : 1 },
      { rotate: kind === 'sun' ? `${(pulse.value - 1) * 80}deg` : '0deg' },
      { translateX: kind === 'cloud' ? drift.value : 0 },
    ],
  }));

  return (
    <View style={[styles.wrap, { width: size + 10, height: size + 14 }]}>
      <Animated.View style={animatedStyle}>
        <WeatherGlyph icon={icon} weatherCode={weatherCode} isDay={isDay} size={size} color={color} />
      </Animated.View>
      {kind === 'rain' || kind === 'storm' ? (
        <View style={styles.rainRow}>
          <RainDrop delay={0} left={4} reduceMotion={reduceMotion} />
          <RainDrop delay={220} left={12} reduceMotion={reduceMotion} />
          <RainDrop delay={440} left={20} reduceMotion={reduceMotion} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rainRow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 12,
  },
  drop: {
    position: 'absolute',
    top: 0,
    width: 2,
    height: 6,
    borderRadius: 1,
    backgroundColor: '#4C8DDB',
  },
});

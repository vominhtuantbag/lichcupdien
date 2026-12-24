import { useEffect } from 'react';
import { StyleSheet, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Colors, Radius } from '@/config/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface SkeletonProps {
  width?: DimensionValue;
  height: number;
  radius?: number;
}

export function Skeleton({ width = '100%', height, radius = Radius.sm }: SkeletonProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 0.7;
      return;
    }
    opacity.value = withRepeat(
      withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [opacity, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius: radius }, animatedStyle]}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: Colors.pill,
  },
});

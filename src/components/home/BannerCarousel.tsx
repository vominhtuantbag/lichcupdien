import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Motion, Radius, Shadow, Spacing, Type } from '@/config/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAppStore } from '@/store/appStore';
import type { BannerItem } from '@/types';

const GAP = 12;
const PEEK_INSET = 52;
const MAX_BANNER_WIDTH = 500;
const INACTIVE_SCALE = 0.95;
const INACTIVE_OPACITY = 0.88;
/** Bản sao mỗi đầu, đủ để slide 1 và slide cuối vẫn lộ cả hai mép. */
const LOOP_CLONE_COUNT = 2;

type LoopSlide = {
  banner: BannerItem;
  key: string;
  realIndex: number;
  clone: boolean;
};

async function openBanner(banner: BannerItem) {
  if (banner.linkType === 'external' || banner.link.startsWith('http')) {
    await WebBrowser.openBrowserAsync(banner.link);
    return;
  }
  router.push(banner.link as never);
}

function bannerWidthFor(viewport: number) {
  const safeViewport = Math.max(viewport, 1);
  const fromInset = safeViewport - PEEK_INSET;
  const fromRatio = safeViewport * 0.86;
  return Math.round(Math.min(fromInset, fromRatio, MAX_BANNER_WIDTH, safeViewport - 32));
}

function cloneCountFor(count: number) {
  return count > 1 ? Math.min(LOOP_CLONE_COUNT, count) : 0;
}

function buildLoopSlides(slides: BannerItem[]): LoopSlide[] {
  const cloneCount = cloneCountFor(slides.length);
  if (cloneCount === 0) {
    return slides.map((banner, realIndex) => ({
      banner,
      key: banner.id,
      realIndex,
      clone: false,
    }));
  }
  const head = slides.slice(-cloneCount).map((banner, offset) => {
    const realIndex = slides.length - cloneCount + offset;
    return { banner, key: `head-${realIndex}-${banner.id}`, realIndex, clone: true };
  });
  const body = slides.map((banner, realIndex) => ({
    banner,
    key: `real-${banner.id}`,
    realIndex,
    clone: false,
  }));
  const tail = slides.slice(0, cloneCount).map((banner, realIndex) => ({
    banner,
    key: `tail-${realIndex}-${banner.id}`,
    realIndex,
    clone: true,
  }));
  return [...head, ...body, ...tail];
}

/** Đưa index đang nằm trên bản sao về đúng vị trí thật, cùng nội dung xung quanh. */
function normalizeLoopIndex(loopIndex: number, count: number) {
  const cloneCount = cloneCountFor(count);
  if (cloneCount === 0) return 0;
  const realStart = cloneCount;
  const realEnd = cloneCount + count;
  if (loopIndex >= realEnd) return loopIndex - count;
  if (loopIndex < realStart) return loopIndex + count;
  return loopIndex;
}

function BannerSlide({
  banner,
  width,
  index,
  snapInterval,
  scrollX,
  reduceMotion,
  clone,
}: {
  banner: BannerItem;
  width: number;
  index: number;
  snapInterval: number;
  scrollX: SharedValue<number>;
  reduceMotion: boolean;
  clone: boolean;
}) {
  const accent = banner.accent || Colors.primary;
  const animatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: 1, transform: [{ scale: 1 }] };
    }
    const distance = Math.abs(scrollX.value - index * snapInterval);
    const progress = interpolate(distance, [0, snapInterval], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(progress, [0, 1], [1, INACTIVE_OPACITY]),
      transform: [{ scale: interpolate(progress, [0, 1], [1, INACTIVE_SCALE]) }],
    };
  });

  return (
    <Animated.View
      accessibilityElementsHidden={clone}
      importantForAccessibility={clone ? 'no-hide-descendants' : 'auto'}
      style={[
        styles.slide,
        { width },
        Platform.OS === 'web' ? styles.webSnapCenter : null,
        animatedStyle,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessible={!clone}
        style={[styles.card, { width }]}
        onPress={() => void openBanner(banner)}>
        {banner.imageUrl ? (
          <Image source={{ uri: banner.imageUrl }} style={styles.heroImage} contentFit="cover" />
        ) : (
          <View style={[styles.heroFallback, { backgroundColor: accent }]} />
        )}
        <View style={styles.overlay} />
        <View style={styles.copy}>
          <View style={[styles.kicker, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
            <Ionicons name="flash" size={12} color={Colors.white} />
            <AppText size={Type.micro} weight="700" color={Colors.white}>
              EVNSPC
            </AppText>
          </View>
          <AppText size={Type.title} weight="800" color={Colors.white} numberOfLines={2} style={styles.title}>
            {banner.title}
          </AppText>
          <AppText size={Type.caption} color="rgba(255,255,255,0.88)" numberOfLines={2} style={styles.subtitle}>
            {banner.subtitle}
          </AppText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function BannerCarousel() {
  const banners = useAppStore((s) => s.banners);
  const autoScroll = useAppStore((s) => s.bannerAutoScroll);
  const reduceMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const viewportWidth = measuredWidth || Math.min(windowWidth, Layout.maxContentWidth);
  const itemWidth = bannerWidthFor(viewportWidth);
  const snapInterval = itemWidth + GAP;
  const sidePadding = Math.max((viewportWidth - itemWidth) / 2, 0);
  const slides = useMemo(() => banners.slice(0, 5), [banners]);
  const loopSlides = useMemo(() => buildLoopSlides(slides), [slides]);
  const snapOffsets = useMemo(
    () => loopSlides.map((_, slideIndex) => slideIndex * snapInterval),
    [loopSlides, snapInterval],
  );
  const scrollRef = useRef<Animated.ScrollView>(null);
  const scrollX = useSharedValue(0);
  const [realIndex, setRealIndex] = useState(0);
  const realIndexRef = useRef(0);
  const loopIndexRef = useRef(cloneCountFor(slides.length));
  const draggingRef = useRef(false);
  const offsetRef = useRef(0);
  const jumpTargetRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canAutoScroll = autoScroll && !reduceMotion && slides.length > 1;
  const loopEnabled = slides.length > 1;

  const publishRealIndex = (next: number) => {
    realIndexRef.current = next;
    setRealIndex((current) => (current === next ? current : next));
  };

  const scrollToLoop = (loopIndex: number, animated: boolean) => {
    const x = loopIndex * snapInterval;
    loopIndexRef.current = loopIndex;
    scrollRef.current?.scrollTo({ x, animated });
  };

  const settleToNearest = (offsetX: number) => {
    const interval = Math.max(snapInterval, 1);
    const raw = Math.round(offsetX / interval);
    const bounded = Math.min(Math.max(raw, 0), Math.max(loopSlides.length - 1, 0));
    const normalized = normalizeLoopIndex(bounded, slides.length);
    const slide = loopSlides[normalized];
    if (slide) publishRealIndex(slide.realIndex);
    const target = normalized * interval;
    const silent = normalized !== bounded;
    if (silent) jumpTargetRef.current = target;
    loopIndexRef.current = normalized;
    if (Math.abs(offsetX - target) > 1) {
      scrollRef.current?.scrollTo({ x: target, animated: silent ? false : !reduceMotion });
    } else if (silent) {
      jumpTargetRef.current = null;
    }
  };

  const syncFromOffset = (offsetX: number) => {
    offsetRef.current = offsetX;
    if (jumpTargetRef.current != null) {
      if (Math.abs(offsetX - jumpTargetRef.current) <= 1) jumpTargetRef.current = null;
      return;
    }
    const interval = Math.max(snapInterval, 1);
    const raw = Math.round(offsetX / interval);
    const bounded = Math.min(Math.max(raw, 0), Math.max(loopSlides.length - 1, 0));
    const slide = loopSlides[bounded];
    if (slide) publishRealIndex(slide.realIndex);
    loopIndexRef.current = bounded;
    if (Platform.OS !== 'web' || draggingRef.current) return;
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleToNearest(offsetRef.current);
    }, 80);
  };

  const scrollHandler = useAnimatedScrollHandler(
    {
      onScroll: (event) => {
        scrollX.value = event.contentOffset.x;
        scheduleOnRN(syncFromOffset, event.contentOffset.x);
      },
    },
    [syncFromOffset],
  );

  const stepBy = (delta: number) => {
    if (!slides.length) return;
    if (!loopEnabled) return;
    const next = Math.min(Math.max(loopIndexRef.current + delta, 0), loopSlides.length - 1);
    const slide = loopSlides[next];
    if (slide) publishRealIndex(slide.realIndex);
    scrollToLoop(next, !reduceMotion);
    if (reduceMotion) settleToNearest(next * snapInterval);
  };

  const goToReal = (nextReal: number) => {
    if (!slides.length) return;
    const real = ((nextReal % slides.length) + slides.length) % slides.length;
    if (!loopEnabled) {
      publishRealIndex(0);
      scrollToLoop(0, !reduceMotion);
      return;
    }
    let target = cloneCountFor(slides.length) + real;
    let bestDistance = Math.abs(target - loopIndexRef.current);
    loopSlides.forEach((slide, loopIndex) => {
      if (slide.realIndex !== real) return;
      const distance = Math.abs(loopIndex - loopIndexRef.current);
      if (distance < bestDistance) {
        target = loopIndex;
        bestDistance = distance;
      }
    });
    publishRealIndex(real);
    scrollToLoop(target, !reduceMotion);
    if (reduceMotion) settleToNearest(target * snapInterval);
  };

  useEffect(() => {
    const start = cloneCountFor(slides.length) + realIndexRef.current;
    loopIndexRef.current = start;
    const x = start * snapInterval;
    scrollRef.current?.scrollTo({ x, animated: false });
  }, [slides.length, snapInterval]);

  useEffect(() => {
    if (!canAutoScroll) return;
    const timer = setInterval(() => {
      if (draggingRef.current || jumpTargetRef.current != null) return;
      const next = Math.min(loopIndexRef.current + 1, loopSlides.length - 1);
      const slide = loopSlides[next];
      if (slide) publishRealIndex(slide.realIndex);
      loopIndexRef.current = next;
      scrollRef.current?.scrollTo({ x: next * snapInterval, animated: true });
    }, Motion.carouselMs);
    return () => clearInterval(timer);
  }, [canAutoScroll, loopSlides, snapInterval]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    draggingRef.current = false;
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleToNearest(event.nativeEvent.contentOffset.x);
  };

  const onWrapLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== measuredWidth) {
      setMeasuredWidth(next);
    }
  };

  const showArrows = Platform.OS === 'web' && loopEnabled;
  const initialOffset = cloneCountFor(slides.length) * snapInterval;

  if (!slides.length) return null;

  return (
    <View style={styles.wrap} onLayout={onWrapLayout}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          draggingRef.current = true;
        }}
        onScrollEndDrag={onScrollEnd}
        onMomentumScrollEnd={onScrollEnd}
        decelerationRate="fast"
        snapToInterval={snapInterval}
        snapToAlignment="center"
        snapToOffsets={snapOffsets}
        disableIntervalMomentum
        contentOffset={{ x: initialOffset, y: 0 }}
        contentContainerStyle={[styles.track, { paddingHorizontal: sidePadding, gap: GAP }]}
        style={Platform.OS === 'web' ? styles.webSnapTrack : undefined}>
        {loopSlides.map((slide, slideIndex) => (
          <BannerSlide
            key={slide.key}
            banner={slide.banner}
            width={itemWidth}
            index={slideIndex}
            snapInterval={snapInterval}
            scrollX={scrollX}
            reduceMotion={reduceMotion}
            clone={slide.clone}
          />
        ))}
      </Animated.ScrollView>

      <View style={styles.controls}>
        {showArrows ? (
          <Pressable
            style={styles.arrow}
            onPress={() => stepBy(-1)}
            accessibilityLabel="Banner trước">
            <Ionicons name="chevron-back" size={16} color={Colors.primary} />
          </Pressable>
        ) : null}
        <View style={styles.dots}>
          {slides.map((banner, dotIndex) => (
            <Pressable key={banner.id} onPress={() => goToReal(dotIndex)} hitSlop={8}>
              <View style={[styles.dot, dotIndex === realIndex && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
        {showArrows ? (
          <Pressable
            style={styles.arrow}
            onPress={() => stepBy(1)}
            accessibilityLabel="Banner sau">
            <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  track: {
    alignItems: 'center',
  },
  slide: {
    height: Layout.bannerHeight,
  },
  webSnapTrack: {
    scrollSnapType: 'x mandatory',
  } as never,
  webSnapCenter: {
    scrollSnapAlign: 'center',
  } as never,
  card: {
    height: Layout.bannerHeight,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    ...Shadow.card,
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
  },
  heroFallback: {
    ...StyleSheet.absoluteFill,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 28, 48, 0.38)',
  },
  copy: {
    padding: Spacing.lg,
    gap: 6,
  },
  kicker: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  title: {
    letterSpacing: 0.2,
  },
  subtitle: {
    lineHeight: 17,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Layout.screenPadding,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },
  dotActive: {
    backgroundColor: Colors.primary,
    width: 18,
  },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
});

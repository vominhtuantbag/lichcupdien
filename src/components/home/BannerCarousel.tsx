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
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Motion, Radius, Shadow, Spacing, Type } from '@/config/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAppStore } from '@/store/appStore';
import type { BannerItem } from '@/types';

async function openBanner(banner: BannerItem) {
  if (banner.linkType === 'external' || banner.link.startsWith('http')) {
    await WebBrowser.openBrowserAsync(banner.link);
    return;
  }
  router.push(banner.link as never);
}

function BannerSlide({ banner, width }: { banner: BannerItem; width: number }) {
  const accent = banner.accent || Colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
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
  );
}

export function BannerCarousel() {
  const banners = useAppStore((s) => s.banners);
  const autoScroll = useAppStore((s) => s.bannerAutoScroll);
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, Layout.maxContentWidth) - Layout.screenPadding * 2;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const canAutoScroll = autoScroll && !reduceMotion && banners.length > 1;

  const goTo = (next: number) => {
    const clamped = (next + banners.length) % banners.length;
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * cardWidth, animated: !reduceMotion });
  };

  useEffect(() => {
    if (!canAutoScroll) return;
    const timer = setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % banners.length;
        scrollRef.current?.scrollTo({ x: next * cardWidth, animated: true });
        return next;
      });
    }, Motion.carouselMs);
    return () => clearInterval(timer);
  }, [canAutoScroll, banners.length, cardWidth]);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(cardWidth, 1));
    setIndex(Math.min(Math.max(next, 0), Math.max(banners.length - 1, 0)));
  };

  const showArrows = Platform.OS === 'web' && banners.length > 1;
  const slides = useMemo(() => banners.slice(0, 5), [banners]);

  if (!slides.length) return null;

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        decelerationRate="fast"
        snapToInterval={cardWidth}
        disableIntervalMomentum>
        {slides.map((banner) => (
          <BannerSlide key={banner.id} banner={banner} width={cardWidth} />
        ))}
      </ScrollView>

      <View style={styles.controls}>
        {showArrows ? (
          <Pressable
            style={styles.arrow}
            onPress={() => goTo(index - 1)}
            accessibilityLabel="Banner trước">
            <Ionicons name="chevron-back" size={16} color={Colors.primary} />
          </Pressable>
        ) : null}
        <View style={styles.dots}>
          {slides.map((banner, dotIndex) => (
            <Pressable key={banner.id} onPress={() => goTo(dotIndex)} hitSlop={8}>
              <View style={[styles.dot, dotIndex === index && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
        {showArrows ? (
          <Pressable
            style={styles.arrow}
            onPress={() => goTo(index + 1)}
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
    marginHorizontal: Layout.screenPadding,
  },
  card: {
    height: Layout.bannerHeight,
    borderRadius: Radius.xl,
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

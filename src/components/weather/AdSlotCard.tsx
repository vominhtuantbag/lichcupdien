import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing, Type } from '@/config/theme';
import type { WeatherAdItem } from '@/config/weatherAds';

export async function openWeatherAd(ad: WeatherAdItem) {
  if (ad.linkType === 'external' || ad.link.startsWith('http')) {
    await WebBrowser.openBrowserAsync(ad.link);
    return;
  }
  router.push(ad.link as never);
}

interface AdSlotCardProps {
  ad: WeatherAdItem;
  variant?: 'inline' | 'sticky';
}

/** Thẻ quảng cáo/promo tái sử dụng — đổi nội dung trong weatherAds.ts. */
export function AdSlotCard({ ad, variant = 'inline' }: AdSlotCardProps) {
  const sticky = variant === 'sticky';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ad.title}. ${ad.cta}`}
      onPress={() => void openWeatherAd(ad)}
      style={[styles.card, sticky && styles.sticky]}>
      <View style={[styles.logo, { backgroundColor: ad.accent }]}>
        <AppText size={11} weight="800" color={Colors.white}>
          {ad.logoText}
        </AppText>
      </View>
      <View style={styles.copy}>
        <AppText size={sticky ? Type.body : Type.caption} weight="800" numberOfLines={1}>
          {ad.title}
        </AppText>
        <AppText size={Type.micro} color={Colors.textSecondary} numberOfLines={sticky ? 1 : 2}>
          {ad.subtitle}
        </AppText>
        <AppText size={10} color={Colors.textMuted}>
          {ad.source}
        </AppText>
      </View>
      <View style={[styles.cta, { backgroundColor: sticky ? '#1A73E8' : ad.accent }]}>
        <AppText size={Type.micro} weight="700" color={Colors.white}>
          {ad.cta}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  sticky: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  cta: {
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});

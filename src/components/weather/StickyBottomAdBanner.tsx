import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdSlotCard } from '@/components/weather/AdSlotCard';
import { Colors, Shadow } from '@/config/theme';
import type { WeatherAdItem } from '@/config/weatherAds';

export const STICKY_AD_HEIGHT = 72;

interface StickyBottomAdBannerProps {
  ad: WeatherAdItem;
  bottomOffset?: number;
}

export function StickyBottomAdBanner({ ad, bottomOffset = 0 }: StickyBottomAdBannerProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: bottomOffset, paddingBottom: Math.max(insets.bottom, 8) }]}>
      <AdSlotCard ad={ad} variant="sticky" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    ...Shadow.floating,
  },
});

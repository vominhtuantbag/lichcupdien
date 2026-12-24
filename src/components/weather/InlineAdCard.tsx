import { StyleSheet, View } from 'react-native';

import { AdSlotCard } from '@/components/weather/AdSlotCard';
import { Colors, Spacing } from '@/config/theme';
import type { WeatherAdItem } from '@/config/weatherAds';

interface InlineAdCardProps {
  ad: WeatherAdItem;
}

export function InlineAdCard({ ad }: InlineAdCardProps) {
  return (
    <View style={styles.wrap}>
      <AdSlotCard ad={ad} variant="inline" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surfaceMuted,
  },
});

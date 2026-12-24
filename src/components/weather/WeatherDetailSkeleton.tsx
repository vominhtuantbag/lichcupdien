import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { Layout, Radius, Spacing } from '@/config/theme';

export function WeatherDetailSkeleton() {
  return (
    <View style={styles.wrap}>
      <Skeleton height={148} radius={Radius.lg} />
      <Skeleton height={168} radius={Radius.lg} />
      <View style={styles.list}>
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} height={52} radius={Radius.sm} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: Layout.screenPadding,
    gap: Spacing.md,
  },
  list: {
    gap: Spacing.sm,
  },
});

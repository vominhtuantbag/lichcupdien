import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { Layout, Radius, Spacing } from '@/config/theme';

export function HomeSkeleton() {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Skeleton width={140} height={36} radius={Radius.pill} />
        <Skeleton width={120} height={36} radius={Radius.pill} />
        <Skeleton width={40} height={40} radius={20} />
      </View>
      <Skeleton height={Layout.bannerHeight} radius={Radius.xl} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Skeleton height={78} radius={Radius.lg} />
        </View>
        <View style={styles.flex}>
          <Skeleton height={78} radius={Radius.lg} />
        </View>
      </View>
      <Skeleton height={40} radius={Radius.pill} />
      <Skeleton height={168} radius={Radius.lg} />
      <Skeleton height={240} radius={Radius.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
});

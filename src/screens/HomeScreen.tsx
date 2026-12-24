import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BannerCarousel } from '@/components/home/BannerCarousel';
import { DateHolidayStrip } from '@/components/home/DateHolidayStrip';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeSkeleton } from '@/components/home/HomeSkeleton';
import { TrackedSitesCard } from '@/components/home/TrackedSitesCard';
import { WeeklyOutageCard } from '@/components/home/WeeklyOutageCard';
import { Colors, Layout } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { useAppStore } from '@/store/appStore';

/** Xanh dương dải status bar giống ảnh demo. */
const STATUS_BAR_BLUE = '#1A73E8';
/** Web thường không có safe-area top — giữ một dải mỏng sát mép trên. */
const WEB_STATUS_BAR_HEIGHT = 44;

export function HomeScreen() {
  const loading = useAppStore((s) => s.loading);
  const hydrated = useAppStore((s) => s.hydrated);
  const refreshOutages = useAppStore((s) => s.refreshOutages);
  const tabInset = useTabBarInset();
  const insets = useSafeAreaInsets();
  const showSkeleton = loading && !hydrated;
  const statusBarHeight =
    insets.top > 0 ? insets.top : Platform.OS === 'web' ? WEB_STATUS_BAR_HEIGHT : 0;

  useFocusEffect(
    useCallback(() => {
      if (!hydrated) return;
      void refreshOutages(false);
    }, [hydrated, refreshOutages]),
  );

  return (
    <View style={styles.safe}>
      <StatusBar style="light" />
      <View style={[styles.statusBarFill, { height: statusBarHeight }]} />
      <View style={styles.phone}>
        {showSkeleton ? (
          <HomeSkeleton />
        ) : (
          <>
            <HomeHeader />
            <ScrollView
              contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
              showsVerticalScrollIndicator={false}>
              <BannerCarousel />
              <DateHolidayStrip />
              <TrackedSitesCard />
              <WeeklyOutageCard />
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  statusBarFill: {
    width: '100%',
    backgroundColor: STATUS_BAR_BLUE,
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    backgroundColor: Colors.background,
  },
  content: {
    gap: Layout.cardGap,
  },
});

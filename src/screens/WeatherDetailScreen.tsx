import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyForecastRow } from '@/components/weather/DailyForecastRow';
import { HourlyForecastStrip } from '@/components/weather/HourlyForecastStrip';
import { InlineAdCard } from '@/components/weather/InlineAdCard';
import {
  STICKY_AD_HEIGHT,
  StickyBottomAdBanner,
} from '@/components/weather/StickyBottomAdBanner';
import { WeatherDetailSkeleton } from '@/components/weather/WeatherDetailSkeleton';
import { WeatherHeroCard } from '@/components/weather/WeatherHeroCard';
import { AppText } from '@/components/ui/AppText';
import { resolveWeatherAds } from '@/config/weatherAds';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { getFallbackLocation } from '@/services/locationService';
import { forecastToWeatherInfo, getWeatherForecast } from '@/services/weatherService';
import { useAppStore } from '@/store/appStore';
import type { WeatherForecast } from '@/types';
import { getMoonPhase } from '@/utils/moonPhase';

export function WeatherDetailScreen({ asTab = false }: { asTab?: boolean }) {
  const location = useAppStore((s) => s.location);
  const banners = useAppStore((s) => s.banners);
  const refreshLocationAndWeather = useAppStore((s) => s.refreshLocationAndWeather);
  const locationLoading = useAppStore((s) => s.locationLoading);
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();

  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staleMessage, setStaleMessage] = useState<string | null>(null);

  const ads = useMemo(() => resolveWeatherAds(banners), [banners]);
  const moon = getMoonPhase();
  const bottomPad = STICKY_AD_HEIGHT + Math.max(insets.bottom, 8) + Spacing.lg + (asTab ? tabInset : 0);
  const latitude = location.coords?.latitude;
  const longitude = location.coords?.longitude;
  const ward = location.ward;

  const applyResult = useCallback((result: Awaited<ReturnType<typeof getWeatherForecast>>) => {
    if (result.forecast) {
      setForecast(result.forecast);
      setError(null);
      setStaleMessage(result.stale ? result.message ?? 'Đang dùng dữ liệu đã lưu' : null);
      useAppStore.setState({ weather: forecastToWeatherInfo(result.forecast) });
    } else {
      setError(result.message ?? 'Không lấy được thời tiết Open-Meteo');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  const load = useCallback(
    async (force = false) => {
      const coords =
        latitude != null && longitude != null
          ? { latitude, longitude }
          : getFallbackLocation().coords!;
      const result = await getWeatherForecast(coords, force, ward);
      applyResult(result);
    },
    [applyResult, latitude, longitude, ward],
  );

  useEffect(() => {
    let cancelled = false;
    const coords =
      latitude != null && longitude != null
        ? { latitude, longitude }
        : getFallbackLocation().coords!;
    void getWeatherForecast(coords, false, ward).then((result) => {
      if (cancelled) return;
      applyResult(result);
    });
    return () => {
      cancelled = true;
    };
  }, [applyResult, latitude, longitude, ward]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(true);
  };

  const onRefreshGps = async () => {
    setRefreshing(true);
    await refreshLocationAndWeather();
    await load(true);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.header}>
          {asTab ? (
            <View style={styles.iconBtn} />
          ) : (
            <Pressable
              style={styles.iconBtn}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Quay lại Trang chủ">
              <Ionicons name="chevron-back" size={22} color={Colors.primary} />
            </Pressable>
          )}
          <AppText size={Type.title} weight="800" numberOfLines={1} style={styles.ward}>
            {location.displayName}
          </AppText>
          <Pressable
            style={styles.iconBtn}
            onPress={() => void onRefreshGps()}
            accessibilityRole="button"
            accessibilityLabel="Làm mới GPS và thời tiết">
            <Ionicons
              name={locationLoading || refreshing ? 'sync' : 'locate'}
              size={20}
              color={Colors.primary}
            />
          </Pressable>
        </View>

        {loading && !forecast ? (
          <WeatherDetailSkeleton />
        ) : error && !forecast ? (
          <View style={styles.errorBox}>
            <AppText weight="700">{error}</AppText>
            <AppText color={Colors.textSecondary}>
              Kiểm tra kết nối mạng rồi kéo xuống hoặc bấm làm mới để thử lại.
            </AppText>
            <Pressable style={styles.retry} onPress={() => void onRefresh()}>
              <AppText color={Colors.white} weight="700">
                Thử lại
              </AppText>
            </Pressable>
          </View>
        ) : forecast ? (
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={Colors.primary} />
            }>
            {staleMessage ? (
              <View style={styles.stale}>
                <AppText size={Type.caption} color={Colors.accent}>
                  {staleMessage}
                </AppText>
              </View>
            ) : null}

            <WeatherHeroCard forecast={forecast} moon={moon} />
            <HourlyForecastStrip items={forecast.hourly} summary={forecast.hourlySummary} />

            <View style={styles.dailyCard}>
              {forecast.daily.map((item, index) => (
                <View key={item.date}>
                  <DailyForecastRow item={item} last={index === forecast.daily.length - 1} />
                  {index === 4 && ads.inline[0] ? <InlineAdCard ad={ads.inline[0]} /> : null}
                  {index === 9 && ads.inline[1] ? <InlineAdCard ad={ads.inline[1]} /> : null}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : null}

        <StickyBottomAdBanner ad={ads.sticky} bottomOffset={asTab ? tabInset : 0} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.screenPadding,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  iconBtn: {
    width: Layout.iconButton,
    height: Layout.iconButton,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ward: {
    flex: 1,
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  dailyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  stale: {
    backgroundColor: Colors.accentSoft,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  errorBox: {
    margin: Layout.screenPadding,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  retry: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: Spacing.sm,
  },
});

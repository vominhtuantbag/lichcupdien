import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Skeleton } from '@/components/ui/Skeleton';
import { WeatherGlyph } from '@/components/weather/WeatherGlyph';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { weatherLabel } from '@/services/weatherService';
import { useAppStore, useUnreadCount } from '@/store/appStore';

export function HomeHeader() {
  const location = useAppStore((s) => s.location);
  const locationLoading = useAppStore((s) => s.locationLoading);
  const weather = useAppStore((s) => s.weather);
  const weatherLoading = useAppStore((s) => s.weatherLoading);
  const refreshLocationAndWeather = useAppStore((s) => s.refreshLocationAndWeather);
  const unread = useUnreadCount();
  const weatherText = weatherLabel(weather);
  const weatherMuted = weather.source === 'unavailable';

  return (
    <View style={styles.wrap}>
      <Pressable
        style={styles.locationPill}
        accessibilityRole="button"
        accessibilityLabel="Vị trí hiện tại"
        onPress={() => void refreshLocationAndWeather()}>
        <Ionicons name="location" size={14} color={Colors.primary} />
        {locationLoading ? (
          <Skeleton width={92} height={14} radius={7} />
        ) : (
          <AppText size={Type.caption} weight="700" numberOfLines={1} style={styles.locationText}>
            {location.displayName}
          </AppText>
        )}
      </Pressable>

      <Pressable
        style={styles.weatherChip}
        accessibilityRole="button"
        accessibilityLabel="Thời tiết hiện tại"
        onPress={() => router.push('/weather-detail')}>
        <WeatherGlyph
          icon={weather.icon}
          weatherCode={weather.weatherCode}
          isDay={weather.isDay ?? true}
          size={14}
          color={weatherMuted ? Colors.accent : Colors.primary}
        />
        {weatherLoading ? (
          <Skeleton width={96} height={14} radius={7} />
        ) : (
          <AppText
            size={weatherMuted ? Type.micro : Type.caption}
            weight="600"
            color={weatherMuted ? Colors.accent : Colors.textSecondary}
            numberOfLines={1}
            tabular={!weatherMuted}>
            {weatherText}
          </AppText>
        )}
      </Pressable>

      <Pressable
        style={styles.bell}
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel="Thông báo">
        <Ionicons name="notifications-outline" size={20} color={Colors.primary} />
        {Platform.OS !== 'web' && unread > 0 ? (
          <View style={styles.badge}>
            <AppText size={10} color={Colors.white} weight="700" tabular>
              {unread > 9 ? '9+' : String(unread)}
            </AppText>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '42%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  locationText: {
    flexShrink: 1,
  },
  weatherChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 0,
  },
  bell: {
    width: Layout.iconButton,
    height: Layout.iconButton,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
});

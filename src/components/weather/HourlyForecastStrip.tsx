import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View } from 'react-native';

import { WeatherAnimatedIcon } from '@/components/weather/WeatherAnimatedIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Shadow, Spacing, Type } from '@/config/theme';
import type { WeatherHourlyPoint } from '@/types';

interface HourlyForecastStripProps {
  items: WeatherHourlyPoint[];
  summary: string;
}

export function HourlyForecastStrip({ items, summary }: HourlyForecastStripProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <AppText size={Type.title} weight="800" color={Colors.primary}>
          Hàng giờ
        </AppText>
        <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
      </View>
      <AppText size={Type.caption} color={Colors.textSecondary}>
        {summary}
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.strip}>
        {items.map((item) => (
          <View key={item.time} style={styles.col}>
            <AppText size={Type.caption} color={Colors.textSecondary} tabular>
              {item.hourLabel}
            </AppText>
            <WeatherAnimatedIcon
              icon={item.icon}
              weatherCode={item.weatherCode}
              isDay={item.isDay}
              size={24}
              color={item.isDay ? Colors.primary : '#3D5A80'}
            />
            <AppText size={Type.body} weight="700" tabular>
              {Math.round(item.temperatureC)}°
            </AppText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: 6,
    ...Shadow.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  strip: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: 4,
  },
  col: {
    width: 58,
    alignItems: 'center',
    gap: 6,
  },
});

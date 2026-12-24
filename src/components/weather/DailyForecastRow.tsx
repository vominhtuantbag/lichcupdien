import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { WeatherGlyph } from '@/components/weather/WeatherGlyph';
import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing, Type } from '@/config/theme';
import type { WeatherDailyPoint } from '@/types';
import { formatMm, windRangeLabel } from '@/utils/weatherFormat';

interface DailyForecastRowProps {
  item: WeatherDailyPoint;
  last?: boolean;
}

export function DailyForecastRow({ item, last = false }: DailyForecastRowProps) {
  const showRain = item.precipProb > 0 || item.precipMm > 0;
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.dayCol}>
        <AppText size={Type.body} weight="700">
          {item.weekdayLabel}
        </AppText>
        <AppText size={Type.micro} color={Colors.textMuted}>
          {item.dateLabel}
        </AppText>
      </View>

      <View style={styles.iconCol}>
        <WeatherGlyph icon={item.icon} weatherCode={item.weatherCode} isDay size={26} color={Colors.primary} />
      </View>

      <View style={styles.rainCol}>
        {showRain ? (
          <>
            {item.precipProb > 0 ? (
              <AppText size={Type.caption} weight="700" color="#2F80C3" tabular>
                {Math.round(item.precipProb)}%
              </AppText>
            ) : null}
            {item.precipMm > 0 ? (
              <AppText size={Type.micro} color={Colors.textSecondary} tabular>
                {formatMm(item.precipMm)} mm
              </AppText>
            ) : null}
          </>
        ) : null}
      </View>

      <AppText size={Type.body} weight="700" color="#D9483B" tabular style={styles.temp}>
        {Math.round(item.tempMax)}° / {Math.round(item.tempMin)}°
      </AppText>

      <View style={styles.windCol}>
        <Ionicons
          name="arrow-up"
          size={16}
          color="#2F80C3"
          style={{ transform: [{ rotate: `${item.windDirection}deg` }] }}
        />
        <AppText size={Type.micro} color={Colors.textSecondary} tabular numberOfLines={2} style={styles.windText}>
          {windRangeLabel(item.windMinKmh, item.windMaxKmh)}
        </AppText>
      </View>

      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 6,
    backgroundColor: Colors.surface,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  dayCol: {
    width: 72,
    gap: 2,
  },
  iconCol: {
    width: 32,
    alignItems: 'center',
  },
  rainCol: {
    width: 48,
    alignItems: 'flex-start',
  },
  temp: {
    flex: 1,
    textAlign: 'right',
  },
  windCol: {
    width: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  windText: {
    flexShrink: 1,
  },
});

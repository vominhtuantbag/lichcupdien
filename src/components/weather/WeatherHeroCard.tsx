import { StyleSheet, View } from 'react-native';

import { MoonPhaseIcon } from '@/components/weather/MoonPhaseIcon';
import { WeatherGlyph } from '@/components/weather/WeatherGlyph';
import { AppText } from '@/components/ui/AppText';
import { Radius, Spacing } from '@/config/theme';
import type { WeatherForecast } from '@/types';
import type { MoonPhaseInfo } from '@/utils/moonPhase';

const HERO_BG = '#0C4A6E';

interface WeatherHeroCardProps {
  forecast: WeatherForecast;
  moon: MoonPhaseInfo;
}

export function WeatherHeroCard({ forecast, moon }: WeatherHeroCardProps) {
  const { current } = forecast;
  return (
    <View style={styles.card}>
      <View style={styles.left}>
        <AppText size={15} weight="700" color="#FFFFFF">
          {current.condition}
        </AppText>
        <View style={styles.tempRow}>
          <WeatherGlyph
            icon={current.icon}
            weatherCode={current.weatherCode}
            isDay={current.isDay}
            size={42}
            color="#FFFFFF"
          />
          <AppText size={52} weight="300" color="#FFFFFF" tabular style={styles.temp}>
            {Math.round(current.temperatureC)}°
          </AppText>
        </View>
        <AppText size={13} color="rgba(255,255,255,0.86)">
          Cảm giác như {Math.round(current.apparentC)}°
        </AppText>
      </View>

      <View style={styles.right}>
        <MoonPhaseIcon phaseId={moon.id} size={40} />
        <AppText size={14} weight="700" color="#FFFFFF" style={styles.moonName}>
          {moon.name}
        </AppText>
        <AppText size={12} color="rgba(255,255,255,0.86)">
          Chiếu sáng {moon.illumination}%
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: HERO_BG,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 148,
  },
  left: {
    flex: 1,
    gap: 6,
    justifyContent: 'center',
  },
  tempRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  temp: {
    letterSpacing: -1,
  },
  right: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingLeft: Spacing.md,
    minWidth: 108,
  },
  moonName: {
    marginTop: 2,
  },
});

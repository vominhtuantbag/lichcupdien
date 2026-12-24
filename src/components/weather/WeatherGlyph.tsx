import { Ionicons } from '@expo/vector-icons';

import type { WeatherIconName } from '@/types';

const ICON_MAP: Record<WeatherIconName, keyof typeof Ionicons.glyphMap> = {
  sunny: 'sunny',
  cloudy: 'partly-sunny',
  rain: 'rainy',
  storm: 'thunderstorm',
  night: 'moon',
  unknown: 'cloud-outline',
};

interface WeatherGlyphProps {
  icon: WeatherIconName;
  size?: number;
  color?: string;
  weatherCode?: number;
  isDay?: boolean;
}

export function weatherIonicon(
  icon: WeatherIconName,
  weatherCode?: number,
  isDay = true,
): keyof typeof Ionicons.glyphMap {
  if (weatherCode === 3) return isDay ? 'cloudy' : 'cloudy-night';
  if (weatherCode === 1 || weatherCode === 2) return isDay ? 'partly-sunny' : 'cloudy-night';
  if (weatherCode === 0) return isDay ? 'sunny' : 'moon';
  if (icon === 'night') return 'moon';
  return ICON_MAP[icon];
}

export function WeatherGlyph({
  icon,
  size = 22,
  color = '#0F4C81',
  weatherCode,
  isDay = true,
}: WeatherGlyphProps) {
  return <Ionicons name={weatherIonicon(icon, weatherCode, isDay)} size={size} color={color} />;
}

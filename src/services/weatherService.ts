/**
 * Thời tiết:
 * - Trang chủ (`getWeather`): proxy Windy qua EXPO_PUBLIC_WEATHER_PROXY_URL
 * - Chi tiết (`getWeatherForecast`): Open-Meteo trực tiếp, 15 ngày
 *
 * Cache AsyncStorage theo tọa độ + xã/phường, TTL 30 phút.
 * Lỗi mạng/timeout: trả cache gần nhất nếu có, không dùng số liệu giả.
 */
import { Env } from '@/config/env';
import { fetchJson, readCache, readCacheAllowStale, writeCache } from '@/services/cache';
import type {
  Coordinates,
  WeatherDailyPoint,
  WeatherForecast,
  WeatherForecastResult,
  WeatherHourlyPoint,
  WeatherInfo,
} from '@/types';
import { normalizeUnitKey } from '@/utils/normalize';
import {
  addIsoDays,
  bangkokHourStamp,
  bangkokIsoDate,
  dailyDateLabel,
  dailyWeekdayLabel,
  hourLabelFromStamp,
} from '@/utils/weatherFormat';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    relative_humidity_2m?: number;
    is_day?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability?: (number | null)[];
    precipitation?: (number | null)[];
    is_day?: (number | null)[];
  };
  daily?: {
    time?: string[];
    weather_code?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    wind_speed_10m_max?: (number | null)[];
    wind_gusts_10m_max?: (number | null)[];
    wind_direction_10m_dominant?: (number | null)[];
  };
  reason?: string;
  error?: boolean;
}

const UNAVAILABLE_MESSAGE = 'Chưa có dữ liệu mới';
const OPEN_METEO_TIMEOUT_MS = 12000;
const FORECAST_DAYS = 15;
const HOURLY_COUNT = 24;

function cacheKey(coords: Coordinates, ward?: string): string {
  const place = normalizeUnitKey(ward) || 'unknown';
  return `weather:openmeteo:v2:${place}:${coords.latitude.toFixed(3)}:${coords.longitude.toFixed(3)}`;
}

function windyCacheKey(coords: Coordinates, ward?: string): string {
  const place = normalizeUnitKey(ward) || 'unknown';
  return `weather:windy:v1:${place}:${coords.latitude.toFixed(3)}:${coords.longitude.toFixed(3)}`;
}

interface WindyProxyResponse {
  ok?: boolean;
  error?: string;
  temperatureC?: number;
  condition?: string;
  icon?: WeatherInfo['icon'];
  humidity?: number;
  windKmh?: number;
  source?: string;
  updatedAt?: string;
  label?: string;
}

function isWeatherInfoCache(value: unknown): value is WeatherInfo {
  if (!value || typeof value !== 'object') return false;
  const weather = value as WeatherInfo;
  return weather.temperatureC != null && Number.isFinite(weather.temperatureC);
}

function windyProxyUrl(coords: Coordinates): string {
  const base = Env.weatherProxyUrl.replace(/\/$/, '');
  const params = new URLSearchParams({
    lat: String(coords.latitude),
    lon: String(coords.longitude),
  });
  return `${base}${base.includes('?') ? '&' : '?'}${params.toString()}`;
}

function isNightHour(now = new Date()): boolean {
  const hour = now.getHours();
  return hour < 6 || hour >= 18;
}

function finite(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value);
}

/** Map mã WMO Open-Meteo sang nhãn tiếng Việt ngắn + icon. */
export function mapWeatherCode(
  code: number,
  options: { isDay?: boolean; now?: Date } = {},
): { condition: string; icon: WeatherInfo['icon'] } {
  const night = options.isDay == null ? isNightHour(options.now) : !options.isDay;
  if (code === 0) {
    return { condition: 'Trời quang', icon: night ? 'night' : 'sunny' };
  }
  if (code === 1 || code === 2) {
    return { condition: 'Ít mây', icon: night ? 'night' : 'cloudy' };
  }
  if (code === 3) return { condition: 'Nhiều mây', icon: 'cloudy' };
  if (code === 45 || code === 48) return { condition: 'Sương mù', icon: 'cloudy' };
  if (code >= 51 && code <= 57) return { condition: 'Mưa phùn', icon: 'rain' };
  if (code >= 61 && code <= 67) return { condition: 'Có mưa', icon: 'rain' };
  if (code >= 71 && code <= 77) return { condition: 'Có tuyết', icon: 'cloudy' };
  if (code >= 80 && code <= 82) return { condition: 'Mưa rào', icon: 'rain' };
  if (code === 85 || code === 86) return { condition: 'Mưa tuyết', icon: 'rain' };
  if (code >= 95 && code <= 99) return { condition: 'Dông', icon: 'storm' };
  return { condition: 'Nhiều mây', icon: 'cloudy' };
}

export function getUnavailableWeather(message = UNAVAILABLE_MESSAGE): WeatherInfo {
  return {
    temperatureC: null,
    condition: message,
    icon: 'unknown',
    source: 'unavailable',
    updatedAt: new Date().toISOString(),
    message,
  };
}

export function weatherLabel(weather: WeatherInfo): string {
  if (weather.source === 'unavailable' || weather.temperatureC == null) {
    return weather.message || UNAVAILABLE_MESSAGE;
  }
  return `${Math.round(weather.temperatureC)}°C · ${weather.condition}`;
}

export function forecastToWeatherInfo(forecast: WeatherForecast): WeatherInfo {
  return {
    temperatureC: Math.round(forecast.current.temperatureC),
    condition: forecast.current.condition,
    icon: forecast.current.icon,
    humidity: forecast.current.humidity,
    windKmh: forecast.current.windKmh,
    source: forecast.source,
    updatedAt: forecast.updatedAt,
  };
}

export function buildHourlySummary(hourly: WeatherHourlyPoint[]): string {
  const next = hourly.slice(0, 6);
  if (!next.length) return 'Đang cập nhật xu hướng vài giờ tới';
  if (next.some((item) => item.weatherCode >= 95)) return 'Có khả năng dông trong vài giờ tới';
  if (next.some((item) => item.precipitationMm >= 1 || (item.weatherCode >= 61 && item.weatherCode <= 82))) {
    return 'Có khả năng mưa trong vài giờ tới';
  }
  if (next.some((item) => item.weatherCode >= 51 && item.weatherCode <= 57) || next.some((item) => item.precipitationProbability >= 40)) {
    return 'Có khả năng mưa nhẹ';
  }
  if (next.filter((item) => item.weatherCode === 3).length >= 3) return 'Trời âm u trong vài giờ tới';
  if (next.some((item) => item.weatherCode >= 2)) return 'Trời nhiều mây trong vài giờ tới';
  if (next.some((item) => item.weatherCode === 1)) return 'Trời ít mây trong vài giờ tới';
  return 'Trời quang trong vài giờ tới';
}

function openMeteoUrl(coords: Coordinates): string {
  const params = new URLSearchParams({
    latitude: String(coords.latitude),
    longitude: String(coords.longitude),
    current:
      'temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,precipitation,is_day',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant',
    forecast_days: String(FORECAST_DAYS),
    timezone: 'Asia/Bangkok',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function parseHourly(payload: OpenMeteoResponse, now = new Date()): WeatherHourlyPoint[] {
  const hourly = payload.hourly;
  const times = hourly?.time ?? [];
  const startStamp = bangkokHourStamp(now);
  let startIndex = times.findIndex((stamp) => stamp >= startStamp);
  if (startIndex < 0) startIndex = 0;

  const points: WeatherHourlyPoint[] = [];
  for (let index = startIndex; index < times.length && points.length < HOURLY_COUNT; index += 1) {
    const temperature = hourly?.temperature_2m?.[index];
    const weatherCode = hourly?.weather_code?.[index];
    if (!finite(temperature) || !finite(weatherCode)) continue;
    const isDay = (hourly?.is_day?.[index] ?? 1) === 1;
    const mapped = mapWeatherCode(weatherCode, { isDay });
    points.push({
      time: times[index],
      hourLabel: hourLabelFromStamp(times[index]),
      temperatureC: temperature,
      weatherCode,
      precipitationProbability: finite(hourly?.precipitation_probability?.[index])
        ? hourly!.precipitation_probability![index]!
        : 0,
      precipitationMm: finite(hourly?.precipitation?.[index]) ? hourly!.precipitation![index]! : 0,
      isDay,
      condition: mapped.condition,
      icon: mapped.icon,
    });
  }
  return points;
}

function parseDaily(payload: OpenMeteoResponse, now = new Date()): WeatherDailyPoint[] {
  const daily = payload.daily;
  const times = daily?.time ?? [];
  const todayIso = bangkokIsoDate(now);
  const tomorrowIso = addIsoDays(todayIso, 1);
  const points: WeatherDailyPoint[] = [];

  for (let index = 0; index < times.length && points.length < FORECAST_DAYS; index += 1) {
    const weatherCode = daily?.weather_code?.[index];
    const tempMax = daily?.temperature_2m_max?.[index];
    const tempMin = daily?.temperature_2m_min?.[index];
    if (!finite(weatherCode) || !finite(tempMax) || !finite(tempMin)) continue;
    const mapped = mapWeatherCode(weatherCode, { isDay: true });
    const windMax = finite(daily?.wind_speed_10m_max?.[index]) ? daily!.wind_speed_10m_max![index]! : 0;
    const gustMax = finite(daily?.wind_gusts_10m_max?.[index]) ? daily!.wind_gusts_10m_max![index]! : windMax;
    points.push({
      date: times[index],
      weekdayLabel: dailyWeekdayLabel(times[index], todayIso, tomorrowIso),
      dateLabel: dailyDateLabel(times[index]),
      weatherCode,
      tempMax,
      tempMin,
      precipProb: finite(daily?.precipitation_probability_max?.[index])
        ? daily!.precipitation_probability_max![index]!
        : 0,
      precipMm: finite(daily?.precipitation_sum?.[index]) ? daily!.precipitation_sum![index]! : 0,
      windMinKmh: Math.round(Math.min(windMax, gustMax)),
      windMaxKmh: Math.round(Math.max(windMax, gustMax)),
      windDirection: finite(daily?.wind_direction_10m_dominant?.[index])
        ? daily!.wind_direction_10m_dominant![index]!
        : 0,
      condition: mapped.condition,
      icon: mapped.icon,
    });
  }
  return points;
}

function parseForecast(payload: OpenMeteoResponse, now = new Date()): WeatherForecast | null {
  const current = payload.current;
  const temperature = current?.temperature_2m;
  const weatherCode = current?.weather_code;
  if (!current || !finite(temperature) || !finite(weatherCode)) return null;

  const isDay = current.is_day == null ? !isNightHour(now) : current.is_day === 1;
  const mapped = mapWeatherCode(weatherCode, { isDay, now });
  const hourly = parseHourly(payload, now);
  const daily = parseDaily(payload, now);
  if (!hourly.length || !daily.length) return null;

  return {
    current: {
      temperatureC: temperature,
      apparentC: finite(current.apparent_temperature) ? current.apparent_temperature : temperature,
      weatherCode,
      condition: mapped.condition,
      icon: mapped.icon,
      humidity: finite(current.relative_humidity_2m) ? Math.round(current.relative_humidity_2m) : undefined,
      windKmh: finite(current.wind_speed_10m) ? Math.round(current.wind_speed_10m) : undefined,
      windDirection: finite(current.wind_direction_10m) ? current.wind_direction_10m : undefined,
      isDay,
    },
    hourly,
    daily,
    hourlySummary: buildHourlySummary(hourly),
    source: 'open-meteo',
    updatedAt: now.toISOString(),
  };
}

function isForecastCache(value: unknown): value is WeatherForecast {
  if (!value || typeof value !== 'object') return false;
  const forecast = value as WeatherForecast;
  return (
    !!forecast.current &&
    finite(forecast.current.temperatureC) &&
    Array.isArray(forecast.hourly) &&
    Array.isArray(forecast.daily) &&
    forecast.daily.length > 0
  );
}

async function readForecastCache(
  key: string,
  allowStale: boolean,
): Promise<{ forecast: WeatherForecast; stale: boolean } | null> {
  if (!allowStale) {
    const cached = await readCache<WeatherForecast>(key);
    if (cached && isForecastCache(cached)) return { forecast: cached, stale: false };
    return null;
  }
  const cached = await readCacheAllowStale<WeatherForecast>(key);
  if (cached && isForecastCache(cached.data)) {
    return { forecast: cached.data, stale: cached.expired };
  }
  return null;
}

/** Lấy dự báo đầy đủ (hiện tại + 24 giờ + 15 ngày) từ Open-Meteo. */
export async function getWeatherForecast(
  coords: Coordinates,
  force = false,
  ward?: string,
): Promise<WeatherForecastResult> {
  const key = cacheKey(coords, ward);
  if (!force) {
    const cached = await readForecastCache(key, false);
    if (cached) {
      return {
        forecast: { ...cached.forecast, source: 'cache' },
        source: 'cache',
      };
    }
  }

  try {
    const payload = await fetchJson<OpenMeteoResponse>(openMeteoUrl(coords), OPEN_METEO_TIMEOUT_MS);
    const forecast = parseForecast(payload);
    if (!forecast) {
      const stale = await readForecastCache(key, true);
      if (stale) {
        return {
          forecast: { ...stale.forecast, source: 'cache' },
          source: 'cache',
          stale: true,
          message: 'Open-Meteo không trả đủ dữ liệu, đang dùng bản lưu gần nhất',
        };
      }
      return {
        forecast: null,
        source: 'unavailable',
        message: 'Open-Meteo không trả đủ dữ liệu hiện tại',
      };
    }
    await writeCache(key, forecast, Env.weatherCacheTtlMs);
    return { forecast, source: 'open-meteo' };
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    const stale = await readForecastCache(key, true);
    if (stale) {
      return {
        forecast: { ...stale.forecast, source: 'cache' },
        source: 'cache',
        stale: true,
        message: aborted
          ? 'Hết thời gian chờ Open-Meteo, đang dùng bản lưu gần nhất'
          : 'Mất mạng, đang dùng dữ liệu thời tiết đã lưu',
      };
    }
    return {
      forecast: null,
      source: 'unavailable',
      message: aborted ? 'Hết thời gian chờ Open-Meteo' : 'Không lấy được thời tiết Open-Meteo',
    };
  }
}

/** Thanh thời tiết Trang chủ: proxy Windy, cache TTL, fallback cache/unavailable rõ ràng. */
export async function getWeather(
  coords: Coordinates,
  force = false,
  ward?: string,
): Promise<WeatherInfo> {
  const key = windyCacheKey(coords, ward);

  if (!force) {
    const cached = await readCache<WeatherInfo>(key);
    if (cached && isWeatherInfoCache(cached)) {
      return { ...cached, source: 'cache' };
    }
  }

  if (!Env.weatherProxyUrl) {
    const stale = await readCacheAllowStale<WeatherInfo>(key);
    if (stale?.data && isWeatherInfoCache(stale.data)) {
      return {
        ...stale.data,
        source: 'cache',
        message: 'Chưa cấu hình proxy thời tiết, đang dùng bản lưu gần nhất',
      };
    }
    return getUnavailableWeather('Chưa cấu hình proxy thời tiết Windy');
  }

  try {
    const payload = await fetchJson<WindyProxyResponse>(windyProxyUrl(coords), OPEN_METEO_TIMEOUT_MS);
    if (payload.ok === false || payload.temperatureC == null || !Number.isFinite(payload.temperatureC)) {
      throw new Error(payload.error || 'Proxy Windy không trả nhiệt độ');
    }
    const weather: WeatherInfo = {
      temperatureC: Math.round(payload.temperatureC),
      condition: payload.condition?.trim() || 'Đang cập nhật',
      icon: payload.icon || 'unknown',
      humidity: payload.humidity,
      windKmh: payload.windKmh,
      source: 'windy',
      updatedAt: payload.updatedAt || new Date().toISOString(),
    };
    await writeCache(key, weather, Env.weatherCacheTtlMs);
    return weather;
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    const stale = await readCacheAllowStale<WeatherInfo>(key);
    if (stale?.data && isWeatherInfoCache(stale.data)) {
      return {
        ...stale.data,
        source: 'cache',
        message: aborted
          ? 'Hết thời gian chờ proxy Windy, đang dùng bản lưu gần nhất'
          : 'Không kết nối được proxy Windy, đang dùng bản lưu gần nhất',
      };
    }
    return getUnavailableWeather(
      aborted ? 'Hết thời gian chờ proxy thời tiết Windy' : 'Không kết nối được proxy thời tiết Windy',
    );
  }
}

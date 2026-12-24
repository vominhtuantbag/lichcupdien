/**
 * Đọc biến môi trường Expo (EXPO_PUBLIC_*).
 * Truy cập tĩnh từng biến để Metro/Expo inline được lúc bundle.
 * EVNSPC: khi có proxy thì lấy lịch thật; khi trống thì fallback mẫu và UI ghi rõ.
 */

function trim(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(trim(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function toBool(value: string | undefined, fallback: boolean): boolean {
  const raw = trim(value).toLowerCase();
  if (!raw) return fallback;
  return raw === '1' || raw === 'true' || raw === 'yes';
}

export const Env = {
  bannerJsonUrl: trim(process.env.EXPO_PUBLIC_BANNER_JSON_URL),
  bannerAutoScroll: toBool(process.env.EXPO_PUBLIC_BANNER_AUTO_SCROLL, true),
  bannerCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_BANNER_CACHE_TTL_MS, 6 * 60 * 60 * 1000),

  /** @deprecated Windy proxy không còn dùng; thời tiết lấy trực tiếp từ Open-Meteo. */
  weatherProxyUrl: trim(process.env.EXPO_PUBLIC_WEATHER_PROXY_URL),
  weatherCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_WEATHER_CACHE_TTL_MS, 30 * 60 * 1000),

  calendarProxyUrl: trim(process.env.EXPO_PUBLIC_CALENDAR_PROXY_URL),
  calendarCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_CALENDAR_CACHE_TTL_MS, 12 * 60 * 60 * 1000),

  holidaysProxyUrl: trim(process.env.EXPO_PUBLIC_HOLIDAYS_PROXY_URL),
  googleCalendarApiKey: trim(process.env.EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY),
  holidaysCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_HOLIDAYS_CACHE_TTL_MS, 24 * 60 * 60 * 1000),

  evnspcProxyUrl: trim(process.env.EXPO_PUBLIC_EVNSPC_PROXY_URL),
  evnspcCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_EVNSPC_CACHE_TTL_MS, 30 * 60 * 1000),
  /** Chỉ dùng khi dev local và chưa chạy backend proxy. */
  useMockOutages: toBool(process.env.EXPO_PUBLIC_USE_MOCK_OUTAGES, false),

  notificationsApiUrl: trim(process.env.EXPO_PUBLIC_NOTIFICATIONS_API_URL),
  easProjectId: trim(process.env.EXPO_PUBLIC_EAS_PROJECT_ID),
} as const;

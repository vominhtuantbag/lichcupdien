/**
 * Đọc biến môi trường Expo (EXPO_PUBLIC_*).
 * Truy cập tĩnh từng biến để Metro/Expo inline được lúc bundle.
 * Production (Vercel / APK release): bỏ URL localhost/http để client không gọi máy local.
 */
import { Platform } from 'react-native';

/** Snapshot lịch cúp công khai trên GitHub nhánh data. Dùng khi URL snapshot để trống. */
export const DEFAULT_OUTAGES_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/outages-latest.json';

/** Snapshot thông báo công khai trên GitHub nhánh data. Dùng khi production chưa set URL. */
export const DEFAULT_NOTIFICATIONS_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/notifications-latest.json';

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

function isProductionBundle(): boolean {
  return process.env.NODE_ENV === 'production';
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]' || host.endsWith('.local');
}

/**
 * URL công khai nhúng vào bundle.
 * Dev: giữ nguyên (kể cả proxy local).
 * Production: chỉ nhận HTTPS, loại localhost / 127.0.0.1.
 */
function publicUrl(value: string | undefined): string {
  const raw = trim(value);
  if (!raw) return '';
  if (!isProductionBundle()) return raw.replace(/\/$/, '') || raw;

  try {
    const parsed = new URL(raw);
    if (isLoopbackHost(parsed.hostname)) return '';
    if (parsed.protocol !== 'https:') return '';
    return raw.replace(/\/$/, '');
  } catch {
    return '';
  }
}

function snapshotUrl(resolved: string, fallback: string): string {
  return resolved || fallback;
}

const resolvedEvnspcProxyUrl = publicUrl(process.env.EXPO_PUBLIC_EVNSPC_PROXY_URL);
const resolvedOutagesSnapshotUrl = snapshotUrl(
  publicUrl(process.env.EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL),
  DEFAULT_OUTAGES_SNAPSHOT_URL,
);
const resolvedNotificationsSnapshotUrl = snapshotUrl(
  publicUrl(process.env.EXPO_PUBLIC_NOTIFICATIONS_SNAPSHOT_URL),
  DEFAULT_NOTIFICATIONS_SNAPSHOT_URL,
);

export const Env = {
  bannerJsonUrl: publicUrl(process.env.EXPO_PUBLIC_BANNER_JSON_URL),
  bannerAutoScroll: toBool(process.env.EXPO_PUBLIC_BANNER_AUTO_SCROLL, true),
  bannerCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_BANNER_CACHE_TTL_MS, 6 * 60 * 60 * 1000),

  weatherCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_WEATHER_CACHE_TTL_MS, 30 * 60 * 1000),

  calendarProxyUrl: publicUrl(process.env.EXPO_PUBLIC_CALENDAR_PROXY_URL),
  calendarCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_CALENDAR_CACHE_TTL_MS, 12 * 60 * 60 * 1000),

  holidaysProxyUrl: publicUrl(process.env.EXPO_PUBLIC_HOLIDAYS_PROXY_URL),
  googleCalendarApiKey: trim(process.env.EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY),
  holidaysCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_HOLIDAYS_CACHE_TTL_MS, 24 * 60 * 60 * 1000),

  evnspcProxyUrl: resolvedEvnspcProxyUrl,
  /** JSON snapshot lịch cúp trên GitHub (nhánh data hoặc Release). Cập nhật file không cần redeploy Vercel. */
  outagesSnapshotUrl: resolvedOutagesSnapshotUrl,
  evnspcCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_EVNSPC_CACHE_TTL_MS, 24 * 60 * 60 * 1000),
  /** Chỉ dùng khi dev local và chưa chạy backend proxy. Production luôn false nếu không set. */
  useMockOutages: toBool(process.env.EXPO_PUBLIC_USE_MOCK_OUTAGES, false),

  notificationsApiUrl: publicUrl(process.env.EXPO_PUBLIC_NOTIFICATIONS_API_URL),
  /** JSON thông báo đã gửi trên GitHub (nhánh data). Cập nhật file không cần redeploy Vercel. */
  notificationsSnapshotUrl: resolvedNotificationsSnapshotUrl,
  notificationsCacheTtlMs: toNumber(process.env.EXPO_PUBLIC_NOTIFICATIONS_CACHE_TTL_MS, 5 * 60 * 1000),
  easProjectId: trim(process.env.EXPO_PUBLIC_EAS_PROJECT_ID),

  /** Supabase public — chỉ anon key. Service role chỉ dùng trên GitHub Actions. */
  supabaseUrl: publicUrl(process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: trim(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  /** Email duy nhất được vào `/admin`. So khớp sau khi đăng nhập Supabase Auth. */
  adminEmail: trim(process.env.EXPO_PUBLIC_ADMIN_EMAIL).toLowerCase(),
} as const;

console.info('[env] resolved', {
  platform: Platform.OS,
  production: isProductionBundle(),
  evnspcProxyUrl: Env.evnspcProxyUrl || '(trống)',
  outagesSnapshotUrl: Env.outagesSnapshotUrl || '(trống)',
  useMockOutages: Env.useMockOutages,
});

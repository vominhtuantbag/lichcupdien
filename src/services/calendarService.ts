/**
 * Adapter lịch vạn niên + ngày lễ trong tháng.
 *
 * Lịch vạn niên:
 * Nguồn tham chiếu: https://www.24h.com.vn/lich-van-nien-c936.html
 * App không scrape trực tiếp 24h (CORS + HTML). Backend proxy nên trả JSON:
 *   GET {EXPO_PUBLIC_CALENDAR_PROXY_URL}?date=YYYY-MM-DD
 *   { "solarDate": "23/12/2026", "lunarDate": "15/11/2026", "canChiDay": "..." }
 * Nếu proxy thiếu/lỗi: tính âm lịch offline (Hồ Ngọc Đức, UTC+7).
 *
 * Ngày lễ:
 * 1. Proxy EXPO_PUBLIC_HOLIDAYS_PROXY_URL?year=&month=
 * 2. Google Calendar Holidays API nếu có EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY
 *    calendarId = vi.vietnamese#holiday@group.v.calendar.google.com
 *    timeMin/timeMax = đầu tháng → đầu tháng sau (UTC+7)
 * 3. Fallback danh sách ngày lễ VN theo tháng
 * Cache AsyncStorage theo tháng; mất mạng thì dùng cache cũ rồi mới fallback.
 */
import { Env } from '@/config/env';
import { filterHolidaysInMonth, getFallbackHolidays } from '@/config/holidays';
import { fetchJson, readCache, readCacheAllowStale, writeCache } from '@/services/cache';
import { convertSolar2Lunar, getCanChiYear } from '@/services/lunarCalendar';
import type { CalendarInfo, HolidayItem } from '@/types';
import { formatLunar, formatSolar, pad2, toIsoDate } from '@/utils/date';

interface CalendarProxyResponse {
  solarDate?: string;
  lunarDate?: string;
  lunarDay?: number;
  lunarMonth?: number;
  lunarYear?: number;
  leap?: boolean;
  canChiDay?: string;
}

export function getOfflineCalendar(date = new Date()): CalendarInfo {
  const lunar = convertSolar2Lunar(date.getDate(), date.getMonth() + 1, date.getFullYear());
  return {
    solarDate: formatSolar(date),
    lunarDate: formatLunar(lunar.day, lunar.month, lunar.year),
    lunar,
    canChiDay: getCanChiYear(lunar.year),
    source: 'offline',
  };
}

export async function getCalendarInfo(date = new Date()): Promise<CalendarInfo> {
  const iso = toIsoDate(date);
  const cacheKey = `calendar:${iso}`;
  const cached = await readCache<CalendarInfo>(cacheKey);
  if (cached) return { ...cached, source: 'cache' };

  if (Env.calendarProxyUrl) {
    try {
      const url = `${Env.calendarProxyUrl}${Env.calendarProxyUrl.includes('?') ? '&' : '?'}date=${iso}`;
      const payload = await fetchJson<CalendarProxyResponse>(url);
      const offline = getOfflineCalendar(date);
      const lunar = {
        day: payload.lunarDay ?? offline.lunar.day,
        month: payload.lunarMonth ?? offline.lunar.month,
        year: payload.lunarYear ?? offline.lunar.year,
        leap: payload.leap ?? offline.lunar.leap,
      };
      const info: CalendarInfo = {
        solarDate: payload.solarDate || offline.solarDate,
        lunarDate: payload.lunarDate || formatLunar(lunar.day, lunar.month, lunar.year),
        lunar,
        canChiDay: payload.canChiDay || offline.canChiDay,
        source: '24h',
      };
      await writeCache(cacheKey, info, Env.calendarCacheTtlMs);
      return info;
    } catch {
      // rơi xuống offline
    }
  }

  const offline = getOfflineCalendar(date);
  await writeCache(cacheKey, offline, Env.calendarCacheTtlMs);
  return offline;
}

const GOOGLE_VN_HOLIDAY_CALENDARS = [
  'vi.vietnamese#holiday@group.v.calendar.google.com',
  'en.vietnamese#holiday@group.v.calendar.google.com',
];

interface GoogleEventsResponse {
  items?: {
    summary?: string;
    start?: { date?: string; dateTime?: string };
  }[];
}

interface HolidaysProxyResponse {
  holidays?: HolidayItem[];
}

function holidaysCacheKey(year: number, month: number): string {
  return `holidays:v2:${year}-${pad2(month)}`;
}

function monthRange(year: number, month: number): { timeMin: string; timeMax: string } {
  const timeMin = `${year}-${pad2(month)}-01T00:00:00+07:00`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const timeMax = `${nextYear}-${pad2(nextMonth)}-01T00:00:00+07:00`;
  return { timeMin, timeMax };
}

/** Sắp xếp tăng dần theo ngày và khử trùng date+tên. */
export function normalizeHolidays(items: HolidayItem[]): HolidayItem[] {
  const seen = new Set<string>();
  const list: HolidayItem[] = [];
  for (const item of items) {
    const date = item.date?.slice(0, 10) ?? '';
    const name = item.name?.trim() ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name) continue;
    const key = `${date}|${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ date, name, source: item.source });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'vi'));
}

async function fetchGoogleHolidays(year: number, month: number): Promise<HolidayItem[]> {
  const { timeMin, timeMax } = monthRange(year, month);
  for (const calendarId of GOOGLE_VN_HOLIDAY_CALENDARS) {
    const url =
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events` +
      `?key=${encodeURIComponent(Env.googleCalendarApiKey)}` +
      `&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}` +
      `&singleEvents=true&orderBy=startTime`;
    try {
      const payload = await fetchJson<GoogleEventsResponse>(url);
      const holidays: HolidayItem[] = [];
      for (const item of payload.items ?? []) {
        const date = item.start?.date || item.start?.dateTime?.slice(0, 10);
        if (!date || !item.summary) continue;
        holidays.push({ date, name: item.summary, source: 'google' });
      }
      const normalized = normalizeHolidays(holidays);
      if (normalized.length) return normalized;
    } catch {
      // thử calendar ID còn lại
    }
  }
  return [];
}

async function fetchProxyHolidays(year: number, month: number): Promise<HolidayItem[]> {
  const base = Env.holidaysProxyUrl;
  const url = `${base}${base.includes('?') ? '&' : '?'}year=${year}&month=${month}`;
  const payload = await fetchJson<HolidayItem[] | HolidaysProxyResponse>(url);
  const list = Array.isArray(payload) ? payload : payload.holidays;
  return normalizeHolidays((list ?? []).map((item) => ({ ...item, source: item.source ?? 'google' })));
}

function fallbackHolidays(year: number, month: number): HolidayItem[] {
  return normalizeHolidays(filterHolidaysInMonth(getFallbackHolidays(year), year, month));
}

/** Ngày lễ trong một tháng dương lịch, dùng chung cho Trang chủ và /holidays. */
export async function getHolidaysForMonth(year: number, month: number): Promise<HolidayItem[]> {
  const cacheKey = holidaysCacheKey(year, month);
  const cached = await readCache<HolidayItem[]>(cacheKey);
  const cachedIsFallback = Boolean(cached?.length) && cached!.every((item) => item.source === 'fallback');
  const canFetchRemote = Boolean(Env.holidaysProxyUrl || Env.googleCalendarApiKey);
  if (cached?.length && !(cachedIsFallback && canFetchRemote)) {
    return normalizeHolidays(cached.map((item) => ({ ...item, source: 'cache' })));
  }

  if (Env.holidaysProxyUrl) {
    try {
      const list = await fetchProxyHolidays(year, month);
      if (list.length) {
        await writeCache(cacheKey, list, Env.holidaysCacheTtlMs);
        return list;
      }
    } catch {
      // tiếp tục thử Google / cache cũ / fallback
    }
  }

  if (Env.googleCalendarApiKey) {
    try {
      const list = await fetchGoogleHolidays(year, month);
      if (list.length) {
        await writeCache(cacheKey, list, Env.holidaysCacheTtlMs);
        return list;
      }
    } catch {
      // CORS hoặc key sai → cache cũ / fallback
    }
  }

  const stale = await readCacheAllowStale<HolidayItem[]>(cacheKey);
  if (stale?.data?.length) {
    return normalizeHolidays(stale.data.map((item) => ({ ...item, source: 'cache' })));
  }

  const fallback = fallbackHolidays(year, month);
  await writeCache(cacheKey, fallback, Math.min(Env.holidaysCacheTtlMs, 30 * 60 * 1000));
  return fallback;
}

/** Tương thích lời gọi cũ: lấy ngày lễ của tháng chứa `now`. */
export async function getHolidaysInMonth(now = new Date()): Promise<HolidayItem[]> {
  return getHolidaysForMonth(now.getFullYear(), now.getMonth() + 1);
}

export function formatHolidayItem(item: HolidayItem): string {
  const parts = item.date?.split('-') ?? [];
  const day = parts[2] ?? '--';
  const month = parts[1] ?? '--';
  const name = item.name?.trim() || 'Ngày lễ';
  return `${day}/${month} · ${name}`;
}

export function formatHolidayLine(holidays: HolidayItem[] | null | undefined): string {
  if (!holidays?.length) return 'Không có ngày lễ trong tháng này';
  return holidays.map(formatHolidayItem).join('   ');
}

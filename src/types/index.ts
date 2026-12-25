/** Kiểu dữ liệu dùng chung cho toàn bộ ứng dụng Lịch Cúp Điện. */

import type { NotificationPriority } from '@/types/notification';

export type FacilityStatus = 'normal' | 'outage' | 'upcoming' | 'unknown';

export type FacilityIcon = 'home' | 'people' | 'business' | 'store' | 'factory' | 'warehouse';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface UserLocation {
  ward: string;
  district?: string;
  city?: string;
  displayName: string;
  coords?: Coordinates;
  source: 'gps' | 'manual' | 'fallback';
}

export type WeatherIconName = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'night' | 'unknown';

export interface WeatherInfo {
  temperatureC: number | null;
  condition: string;
  icon: WeatherIconName;
  weatherCode?: number;
  isDay?: boolean;
  humidity?: number;
  windKmh?: number;
  source: 'open-meteo' | 'cache' | 'unavailable';
  updatedAt: string;
  message?: string;
}

export interface WeatherHourlyPoint {
  time: string;
  hourLabel: string;
  temperatureC: number;
  weatherCode: number;
  precipitationProbability: number;
  precipitationMm: number;
  isDay: boolean;
  condition: string;
  icon: WeatherIconName;
}

export interface WeatherDailyPoint {
  date: string;
  weekdayLabel: string;
  dateLabel: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipProb: number;
  precipMm: number;
  windMinKmh: number;
  windMaxKmh: number;
  windDirection: number;
  condition: string;
  icon: WeatherIconName;
}

export interface WeatherForecast {
  current: {
    temperatureC: number;
    apparentC: number;
    weatherCode: number;
    condition: string;
    icon: WeatherIconName;
    humidity?: number;
    windKmh?: number;
    windDirection?: number;
    isDay: boolean;
  };
  hourly: WeatherHourlyPoint[];
  daily: WeatherDailyPoint[];
  hourlySummary: string;
  source: 'open-meteo' | 'cache';
  updatedAt: string;
}

export interface WeatherForecastResult {
  forecast: WeatherForecast | null;
  source: 'open-meteo' | 'cache' | 'unavailable';
  message?: string;
  stale?: boolean;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  accent?: string;
  /** Link nội bộ (bắt đầu bằng /) hoặc URL ngoài (http/https). */
  link: string;
  linkType: 'internal' | 'external';
  /** `false` thì ẩn trên Trang chủ. Mặc định bật. */
  enabled?: boolean;
  /** Thứ tự hiển thị, số nhỏ hơn đứng trước. */
  order?: number;
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  leap: boolean;
}

export interface CalendarInfo {
  solarDate: string;
  lunarDate: string;
  lunar: LunarDate;
  canChiDay?: string;
  source: '24h' | 'offline' | 'cache';
}

export interface HolidayItem {
  date: string;
  name: string;
  source: 'google' | 'fallback' | 'cache';
}

export type FacilityLookupMode = 'unit' | 'customer';

export type CustomerLookupStatus = 'SUPPORTED_VIA_PORTAL' | 'CACHED' | 'NEED_CONTACT_UTILITY';

export interface PowerCompany {
  id: string;
  name: string;
  city: string;
  /** Mã EVNSPC, ví dụ PB12. */
  code?: string;
}

export interface PowerUnit {
  id: string;
  companyId: string;
  name: string;
  /** Nhãn khu vực dùng để khớp lịch cúp / hiển thị Trang chủ. */
  ward: string;
  district?: string;
  city?: string;
  coords?: Coordinates;
  /** Mã EVNSPC, ví dụ PB1210. */
  code?: string;
}

export interface WeekRange {
  from: string;
  to: string;
}

export interface Facility {
  id: string;
  name: string;
  ward: string;
  district?: string;
  city?: string;
  icon: FacilityIcon;
  isDefault: boolean;
  coords?: Coordinates;
  companyId?: string;
  companyName?: string;
  unitId?: string;
  unitName?: string;
  customerCode?: string;
  lookupMode?: FacilityLookupMode;
}

export interface OutageSlot {
  id: string;
  ward: string;
  area: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string;
  facilityId?: string;
  companyId?: string;
  companyName?: string;
  unitId?: string;
  unitName?: string;
  startDate?: string;
  endDate?: string;
  timeRange?: string;
  evnspcCompanyCode?: string;
  evnspcUnitCode?: string;
}

export type OutageSyncStatus = 'idle' | 'syncing' | 'live' | 'mock' | 'error';

export interface OutageSyncState {
  status: OutageSyncStatus;
  updatedAt?: string;
  message: string;
  recordCount?: number;
}

export interface CustomerLookupResult {
  status: CustomerLookupStatus;
  customerCode: string;
  portalUrl: string;
  message: string;
  companyId?: string;
  unitId?: string;
  ward?: string;
  outages?: OutageSlot[];
}

export interface FacilityOverview extends Facility {
  status: FacilityStatus;
  statusLabel: string;
}

export type {
  NotificationAudience,
  NotificationPriority,
  NotificationQueueFile,
  NotificationQueueStatus,
  NotificationSnapshotFile,
  ScheduledNotification,
  UserPlan,
} from '@/types/notification';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  type: 'outage' | 'weather' | 'system' | 'holiday';
  deepLink?: string;
  priority?: NotificationPriority;
}

export interface WeekDay {
  key: string;
  label: string;
  date: Date;
  isoDate: string;
  isToday: boolean;
}

export interface CacheEnvelope<T> {
  savedAt: number;
  ttlMs: number;
  data: T;
}

import { create } from 'zustand';

import { DEFAULT_FACILITIES } from '@/config/defaultFacilities';
import { Env } from '@/config/env';
import { MAX_FAVORITE_LOCATIONS, visibleFavoriteLocations } from '@/config/favorites';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from '@/config/notificationSettings';
import { getBanners } from '@/services/bannerService';
import { getCalendarInfo, getHolidaysInMonth, getOfflineCalendar } from '@/services/calendarService';
import {
  buildFacilityOverview,
  getWeeklyOutagesForFacilities,
  hydrateFacilityUnit,
  invalidateEvnspcCache,
  outageMatchesFacility,
} from '@/services/evnspcService';
import {
  getCurrentUserLocation,
  getFallbackLocation,
  getPermissionState,
  isGpsEnabled,
  locationFromWard,
  requestLocationPermission,
} from '@/services/locationService';
import {
  filterNotificationsBySettings,
  loadNotificationSettings,
  saveNotificationSettings,
} from '@/services/notificationPrefs';
import { getOrCreateDeviceId } from '@/services/deviceId';
import { ensureAppInstalledAt, loadLocalReadIds } from '@/services/deviceStateService';
import {
  commitNotificationBadge,
  computeBadgeCount,
  loadNotificationHistory,
  markAllNotificationsRead,
  markNotificationsReadByIds,
  notePushReceived,
  registerForPushNotifications,
} from '@/services/notificationService';
import { setupNotificationChannels, syncPushTokenToSupabase } from '@/services/pushRegistration';
import { StorageKeys, storageGetJson, storageSetJson } from '@/services/storage';
import { getUnavailableWeather, getWeather } from '@/services/weatherService';
import type {
  AppNotification,
  BannerItem,
  CalendarInfo,
  Facility,
  FacilityOverview,
  HolidayItem,
  OutageSlot,
  OutageSyncState,
  UserLocation,
  WeatherInfo,
} from '@/types';
import { getCurrentWeekDays, hoChiMinhIsoDate, toIsoDate } from '@/utils/date';
import { extractWardName } from '@/utils/locationParser';

interface AppState {
  hydrated: boolean;
  loading: boolean;
  gpsModalVisible: boolean;
  locationPickerVisible: boolean;
  location: UserLocation;
  locationLoading: boolean;
  weather: WeatherInfo;
  weatherLoading: boolean;
  banners: BannerItem[];
  bannerAutoScroll: boolean;
  calendar: CalendarInfo;
  holidays: HolidayItem[];
  facilities: Facility[];
  selectedFacilityId: string;
  selectedDayIso: string;
  weekOutages: OutageSlot[];
  outageSync: OutageSyncState;
  notifications: AppNotification[];
  readIds: string[];
  badgeCount: number;
  notificationSettings: NotificationSettings;
  pushToken: string | null;
  bootstrap: () => Promise<void>;
  requestGps: () => Promise<void>;
  skipGps: () => Promise<void>;
  chooseManualLocation: (ward: string) => Promise<void>;
  setLocationPickerVisible: (visible: boolean) => void;
  setSelectedFacilityId: (id: string) => void;
  setSelectedDayIso: (iso: string) => void;
  saveFacilities: (facilities: Facility[]) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  refreshNotifications: (force?: boolean) => Promise<void>;
  noteIncomingPush: () => Promise<void>;
  updateNotificationSettings: (settings: NotificationSettings) => Promise<void>;
  refreshOutages: (force?: boolean) => Promise<void>;
  refreshLocationAndWeather: () => Promise<void>;
}

function defaultFacilityId(facilities: Facility[]): string {
  return facilities.find((item) => item.isDefault)?.id ?? facilities[0]?.id ?? 'facility-home';
}

function withWardLabel(location: UserLocation): UserLocation {
  const ward = extractWardName({
    displayName: location.displayName,
    ward: location.ward,
    district: location.district,
    city: location.city,
  });
  return { ...location, ward, displayName: ward };
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  loading: true,
  gpsModalVisible: false,
  locationPickerVisible: false,
  location: withWardLabel(getFallbackLocation()),
  locationLoading: false,
  weather: getUnavailableWeather('Đang tải thời tiết'),
  weatherLoading: true,
  banners: [],
  bannerAutoScroll: Env.bannerAutoScroll,
  calendar: getOfflineCalendar(),
  holidays: [],
  facilities: DEFAULT_FACILITIES,
  selectedFacilityId: defaultFacilityId(DEFAULT_FACILITIES),
  selectedDayIso: toIsoDate(new Date()),
  weekOutages: [],
  outageSync: { status: 'idle', message: '' },
  notifications: [],
  readIds: [],
  badgeCount: 0,
  notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
  pushToken: null,

  bootstrap: async () => {
    set({ loading: true });
    await getOrCreateDeviceId();
    await ensureAppInstalledAt();
    const storedFacilities = await storageGetJson<Facility[]>(StorageKeys.facilities);
    const storedLocation = await storageGetJson<UserLocation>(StorageKeys.location);
    const storedAutoScroll = await storageGetJson<boolean>(StorageKeys.bannerAutoScroll);
    const notificationSettings = await loadNotificationSettings();
    const facilities = (storedFacilities?.length ? storedFacilities : DEFAULT_FACILITIES).map(
      hydrateFacilityUnit,
    );
    if (storedFacilities?.length) {
      await storageSetJson(StorageKeys.facilities, facilities);
    }
    const selectedFacilityId = defaultFacilityId(facilities);
    const todayIso = toIsoDate(new Date());

    set({
      facilities,
      selectedFacilityId,
      selectedDayIso: todayIso,
      location: withWardLabel(storedLocation ?? getFallbackLocation()),
      bannerAutoScroll: storedAutoScroll ?? Env.bannerAutoScroll,
      notificationSettings,
    });

    const permission = await getPermissionState();
    const gpsOn = await isGpsEnabled();
    const prompted = await storageGetJson<boolean>(StorageKeys.gpsPrompted);
    if (permission !== 'granted' || !gpsOn) {
      if (!prompted) {
        set({ gpsModalVisible: true });
      }
    } else {
      try {
        const location = withWardLabel(await getCurrentUserLocation());
        await storageSetJson(StorageKeys.location, location);
        set({ location });
      } catch {
        // giữ vị trí đã lưu / fallback
      }
    }

    const location = get().location;
    const coords = location.coords ?? getFallbackLocation().coords!;

    const [banners, calendar, holidays, weather, notifications] = await Promise.all([
      getBanners(),
      getCalendarInfo(),
      getHolidaysInMonth(),
      getWeather(coords, false, location.ward),
      loadNotificationHistory(facilities),
    ]);

    await setupNotificationChannels();
    const pushToken = await registerForPushNotifications();
    await syncPushTokenToSupabase(pushToken, facilities, notificationSettings);
    await get().refreshNotifications(true);
    await get().refreshOutages(true);

    set({
      banners,
      calendar,
      holidays,
      weather,
      pushToken,
      notifications: get().notifications.length
        ? get().notifications
        : filterNotificationsBySettings(notifications, notificationSettings),
      readIds: get().readIds.length ? get().readIds : await loadLocalReadIds(),
      badgeCount: get().badgeCount,
      hydrated: true,
      loading: false,
      locationLoading: false,
      weatherLoading: false,
    });
  },

  requestGps: async () => {
    const permission = await requestLocationPermission();
    await storageSetJson(StorageKeys.gpsPrompted, true);
    if (permission !== 'granted') {
      set({ gpsModalVisible: false, locationPickerVisible: true });
      return;
    }
    try {
      const location = withWardLabel(await getCurrentUserLocation());
      await storageSetJson(StorageKeys.location, location);
      const weather = await getWeather(
        location.coords ?? getFallbackLocation().coords!,
        true,
        location.ward,
      );
      set({ location, weather, gpsModalVisible: false });
    } catch {
      set({ gpsModalVisible: false, locationPickerVisible: true });
    }
  },

  skipGps: async () => {
    await storageSetJson(StorageKeys.gpsPrompted, true);
    set({ gpsModalVisible: false, locationPickerVisible: true });
  },

  chooseManualLocation: async (ward: string) => {
    const location = withWardLabel(locationFromWard(ward, 'manual'));
    await storageSetJson(StorageKeys.location, location);
    const weather = location.coords
      ? await getWeather(location.coords, true, location.ward)
      : getUnavailableWeather();
    set({ location, weather, locationPickerVisible: false, gpsModalVisible: false });
  },

  setLocationPickerVisible: (visible) => set({ locationPickerVisible: visible }),

  setSelectedFacilityId: (id) => set({ selectedFacilityId: id }),

  setSelectedDayIso: (iso) => set({ selectedDayIso: iso }),

  saveFacilities: async (facilities) => {
    const hydrated = facilities.map(hydrateFacilityUnit);
    if (hydrated.length > get().facilities.length && hydrated.length > MAX_FAVORITE_LOCATIONS) {
      return;
    }
    const normalized = hydrated.map((item, index) => ({
      ...item,
      isDefault: item.isDefault || (index === 0 && !hydrated.some((f) => f.isDefault)),
    }));
    await storageSetJson(StorageKeys.facilities, normalized);
    await invalidateEvnspcCache();
    set({
      facilities: normalized,
      selectedFacilityId: defaultFacilityId(normalized),
    });
    await get().refreshNotifications(true);
    await get().refreshOutages(true);
    await syncPushTokenToSupabase(get().pushToken, normalized, get().notificationSettings);
  },

  markNotificationsRead: async () => {
    const next = await markAllNotificationsRead(get().notifications);
    set({ notifications: next.items, readIds: next.readIds, badgeCount: 0 });
  },

  markNotificationRead: async (id) => {
    const next = await markNotificationsReadByIds(get().notifications, [id]);
    const badgeCount = await computeBadgeCount(next.items, next.readIds);
    set({ notifications: next.items, readIds: next.readIds, badgeCount });
  },

  refreshNotifications: async (force = false) => {
    const notifications = await loadNotificationHistory(get().facilities, force);
    const readIds = await loadLocalReadIds();
    const visible = filterNotificationsBySettings(notifications, get().notificationSettings);
    const badgeCount = await commitNotificationBadge(notifications, visible, readIds);
    set({
      notifications: visible,
      readIds,
      badgeCount,
    });
  },

  noteIncomingPush: async () => {
    const badgeCount = await notePushReceived();
    set({ badgeCount });
    await get().refreshNotifications(true);
  },

  updateNotificationSettings: async (settings) => {
    const notificationSettings = await saveNotificationSettings(settings);
    set({ notificationSettings });
    await syncPushTokenToSupabase(get().pushToken, get().facilities, notificationSettings);
    await get().refreshNotifications(true);
  },

  refreshOutages: async (force = false) => {
    const previousItems = get().weekOutages;
    const previousSync = get().outageSync;
    set({ outageSync: { ...previousSync, status: 'syncing' } });
    const week = getCurrentWeekDays();
    const result = await getWeeklyOutagesForFacilities(get().facilities, new Date(), force);
    const filtered = result.items.filter((item) => {
      const start = item.startDate ?? item.date;
      const end = item.endDate ?? item.date;
      return start <= week[6].isoDate && end >= week[0].isoDate;
    });
    if (!filtered.length && previousItems.length && !result.sync.updatedAt) {
      set({
        weekOutages: previousItems,
        outageSync: previousSync.updatedAt
          ? { ...previousSync, status: 'live' }
          : { status: 'idle', message: '' },
      });
      return;
    }
    set({ weekOutages: filtered, outageSync: result.sync });
  },

  refreshLocationAndWeather: async () => {
    if (get().locationLoading || get().weatherLoading) return;
    const permission = await getPermissionState();
    const gpsOn = await isGpsEnabled();
    if (permission !== 'granted' || !gpsOn) {
      set({ gpsModalVisible: true });
      return;
    }

    set({ locationLoading: true, weatherLoading: true });
    try {
      const location = withWardLabel(await getCurrentUserLocation());
      await storageSetJson(StorageKeys.location, location);
      const weather = await getWeather(
        location.coords ?? getFallbackLocation().coords!,
        true,
        location.ward,
      );
      set({ location, weather });
    } catch {
      set({ weather: getUnavailableWeather() });
    } finally {
      set({ locationLoading: false, weatherLoading: false });
    }
  },
}));

export function useUnreadCount(): number {
  return useAppStore((state) => state.badgeCount);
}

export function useFacilityOverviews(): FacilityOverview[] {
  const facilities = useAppStore((state) => state.facilities);
  const weekOutages = useAppStore((state) => state.weekOutages);
  const outageSync = useAppStore((state) => state.outageSync);
  return buildFacilityOverview(
    visibleFavoriteLocations(facilities),
    weekOutages,
    hoChiMinhIsoDate(),
    outageSync,
  );
}

export function useSelectedFacility(): Facility | undefined {
  const facilities = visibleFavoriteLocations(useAppStore((state) => state.facilities));
  const selectedFacilityId = useAppStore((state) => state.selectedFacilityId);
  return facilities.find((item) => item.id === selectedFacilityId) ?? facilities[0];
}

export function useDayOutages(): OutageSlot[] {
  const weekOutages = useAppStore((state) => state.weekOutages);
  const selectedDayIso = useAppStore((state) => state.selectedDayIso);
  const facility = useSelectedFacility();
  return weekOutages.filter((item) => {
    const start = item.startDate ?? item.date;
    const end = item.endDate ?? item.date;
    const inDay = selectedDayIso >= start && selectedDayIso <= end;
    return inDay && (!facility || outageMatchesFacility(item, facility));
  });
}

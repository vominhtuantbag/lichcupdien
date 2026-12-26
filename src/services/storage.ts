import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Lớp lưu trữ cục bộ an toàn đa nền tảng.
 * AsyncStorage hoạt động trên iOS/Android/Web; nếu lỗi sẽ fallback bộ nhớ tạm.
 */
const memory = new Map<string, string>();

export async function storageGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export async function storageSet(key: string, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}

export async function storageRemove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    memory.delete(key);
  }
}

export async function storageGetAllKeys(): Promise<string[]> {
  try {
    return [...(await AsyncStorage.getAllKeys())];
  } catch {
    return [...memory.keys()];
  }
}

export async function storageGetJson<T>(key: string): Promise<T | null> {
  const raw = await storageGet(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function storageSetJson<T>(key: string, value: T): Promise<void> {
  await storageSet(key, JSON.stringify(value));
}

export const StorageKeys = {
  facilities: 'lcd.facilities',
  location: 'lcd.location',
  notifications: 'lcd.notifications',
  notificationReadIds: 'lcd.notificationReadIds',
  notificationSyncedIds: 'lcd.notificationSyncedIds',
  notificationUnseenIds: 'lcd.notificationUnseenIds',
  appInstalledAt: 'lcd.appInstalledAt',
  badgeClearedAt: 'lcd.badgeClearedAt',
  lastSeenAt: 'lcd.lastSeenAt',
  lastNotificationSyncAt: 'lcd.lastNotificationSyncAt',
  pushBadgePending: 'lcd.pushBadgePending',
  userPlan: 'lcd.userPlan',
  notificationSettings: 'lcd.notificationSettings',
  gpsPrompted: 'lcd.gpsPrompted',
  bannerAutoScroll: 'lcd.bannerAutoScroll',
  cachePrefix: 'lcd.cache.',
} as const;

export function isBrowserStorageAvailable(): boolean {
  if (Platform.OS !== 'web') return true;
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

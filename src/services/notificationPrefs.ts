import {
  DEFAULT_NOTIFICATION_SETTINGS,
  channelFromNotificationId,
  normalizeNotificationSettings,
  type NotificationSettings,
} from '@/config/notificationSettings';
import { StorageKeys, storageGetJson, storageSetJson } from '@/services/storage';
import type { AppNotification } from '@/types';

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  const stored = await storageGetJson<NotificationSettings>(StorageKeys.notificationSettings);
  return stored ? normalizeNotificationSettings(stored) : { ...DEFAULT_NOTIFICATION_SETTINGS, channels: { ...DEFAULT_NOTIFICATION_SETTINGS.channels } };
}

export async function saveNotificationSettings(settings: NotificationSettings): Promise<NotificationSettings> {
  const next = normalizeNotificationSettings(settings);
  await storageSetJson(StorageKeys.notificationSettings, next);
  return next;
}

function weatherTemps(item: AppNotification): { tempMax?: number; tempMin?: number } {
  const matches = [...item.body.matchAll(/(-?\d+(?:\.\d+)?)°C/g)].map((match) => Number(match[1]));
  if (!matches.length) return {};
  return {
    tempMax: Math.max(...matches),
    tempMin: Math.min(...matches),
  };
}

export function filterNotificationsBySettings(
  items: AppNotification[],
  settings: NotificationSettings,
): AppNotification[] {
  return items.filter((item) => {
    const channel = channelFromNotificationId(item.id);
    if (!settings.channels[channel]) return false;
    if (channel !== 'weather') return true;
    const temps = weatherTemps(item);
    if (temps.tempMax == null && temps.tempMin == null) return true;
    const hot = temps.tempMax != null && temps.tempMax >= settings.hotThresholdC;
    const cold = temps.tempMin != null && temps.tempMin <= settings.coldThresholdC;
    return hot || cold;
  });
}

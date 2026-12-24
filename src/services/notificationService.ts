/**
 * Thông báo đẩy + lịch sử cục bộ.
 * - Native: expo-notifications (xin quyền, nhận push, badge)
 * - Web: Notification API nếu trình duyệt hỗ trợ; không thì chỉ lưu in-app
 * Lịch sử luôn lưu AsyncStorage; nếu có EXPO_PUBLIC_NOTIFICATIONS_API_URL thì đồng bộ thêm.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { Env } from '@/config/env';
import { fetchJson } from '@/services/cache';
import { StorageKeys, storageGetJson, storageSetJson } from '@/services/storage';
import type { AppNotification } from '@/types';

const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'seed-1',
    title: 'Lịch cúp điện tuần này',
    body: 'Phường Thới Sơn có lịch ngừng cung cấp điện. Mở tab Tra cứu để xem chi tiết.',
    createdAt: new Date().toISOString(),
    read: false,
    type: 'outage',
  },
  {
    id: 'seed-2',
    title: 'Nhắc ngày lễ',
    body: 'Sắp đến Lễ Noel 24/12. Kiểm tra lịch cúp điện khu vực của bạn.',
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
    read: false,
    type: 'holiday',
  },
];

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function loadNotificationHistory(): Promise<AppNotification[]> {
  const local = (await storageGetJson<AppNotification[]>(StorageKeys.notifications)) ?? [];

  if (Env.notificationsApiUrl) {
    try {
      const remote = await fetchJson<AppNotification[] | { items: AppNotification[] }>(
        Env.notificationsApiUrl,
      );
      const items = Array.isArray(remote) ? remote : remote.items ?? [];
      if (items.length) {
        await storageSetJson(StorageKeys.notifications, items);
        return items;
      }
    } catch {
      // giữ local
    }
  }

  if (!local.length) {
    await storageSetJson(StorageKeys.notifications, SEED_NOTIFICATIONS);
    return SEED_NOTIFICATIONS;
  }
  return local;
}

export async function saveNotificationHistory(items: AppNotification[]): Promise<void> {
  await storageSetJson(StorageKeys.notifications, items);
}

export async function markAllNotificationsRead(items: AppNotification[]): Promise<AppNotification[]> {
  const next = items.map((item) => ({ ...item, read: true }));
  await saveNotificationHistory(next);
  if (Platform.OS !== 'web') {
    try {
      await Notifications.setBadgeCountAsync(0);
    } catch {
      // badge không hỗ trợ
    }
  }
  return next;
}

export async function registerForPushNotifications(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const permission = await window.Notification.requestPermission();
        return permission === 'granted' ? 'web-notification' : null;
      }
      return null;
    }

    if (!Device.isDevice && Platform.OS !== 'android') {
      // Simulator iOS thường không nhận push thật
    }

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('outage', {
        name: 'Lịch cúp điện',
        importance: 5,
      });
    }

    const projectId =
      Env.easProjectId ||
      Constants.easConfig?.projectId ||
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

    if (!projectId) {
      return 'local-only';
    }

    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    if (Env.notificationsApiUrl) {
      try {
        await fetch(`${Env.notificationsApiUrl.replace(/\/$/, '')}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: token.data, platform: Platform.OS }),
        });
      } catch {
        // đăng ký token thất bại không chặn app
      }
    }
    return token.data;
  } catch {
    return null;
  }
}

export function unreadCount(items: AppNotification[]): number {
  return items.filter((item) => !item.read).length;
}

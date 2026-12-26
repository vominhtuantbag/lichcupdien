/**
 * Thông báo đẩy + lịch sử cục bộ.
 * - Mobile: badge chỉ khi nhận push thật, hoặc có mục mới sau lần đồng bộ trước
 *   (bỏ qua tin cũ hơn `app_installed_at` và tin đã có ở lần đồng bộ đầu).
 * - Web: giữ lịch sử trong chuông để xem nhanh, không bật chấm đỏ dồn từ tin đã gửi.
 * Ưu tiên snapshot GitHub `EXPO_PUBLIC_NOTIFICATIONS_SNAPSHOT_URL`, cache theo `updatedAt`.
 * Lọc `targetUnits` theo Địa điểm yêu thích và `audience` theo gói (mặc định free).
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { Env } from '@/config/env';
import { visibleFavoriteLocations } from '@/config/favorites';
import { fetchJson, readCacheAllowStale, writeCache } from '@/services/cache';
import {
  clearNotificationBadge,
  isWebBadgeDisabled,
  loadBadgeState,
  markReadIds,
  mutateBadgeState,
  setPushBadgePending,
  syncReadIdsFromDeviceState,
} from '@/services/deviceStateService';
import { StorageKeys, storageGetJson, storageSetJson } from '@/services/storage';
import type { AppNotification, Facility } from '@/types';
import type {
  NotificationSnapshotFile,
  ScheduledNotification,
  UserPlan,
} from '@/types/notification';
import { unitKeysMatch } from '@/utils/normalize';

const SNAPSHOT_CACHE_KEY = 'notifications:snapshot:v1';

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

export async function loadUserPlan(): Promise<UserPlan> {
  const stored = await storageGetJson<UserPlan>(StorageKeys.userPlan);
  return stored === 'vip' ? 'vip' : 'free';
}

function isScheduledNotification(value: unknown): value is ScheduledNotification {
  if (!value || typeof value !== 'object') return false;
  const item = value as ScheduledNotification;
  return (
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    typeof item.body === 'string' &&
    Array.isArray(item.targetUnits) &&
    (item.audience === 'all' || item.audience === 'free' || item.audience === 'vip') &&
    (item.priority === 'low' || item.priority === 'normal' || item.priority === 'urgent') &&
    typeof item.scheduledAt === 'string' &&
    typeof item.deepLink === 'string' &&
    (item.status === 'draft' || item.status === 'scheduled' || item.status === 'sent')
  );
}

function parseSnapshotPayload(payload: unknown): NotificationSnapshotFile | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as NotificationSnapshotFile;
  if (raw.ok === false) return null;
  if (typeof raw.updatedAt !== 'string' || !Array.isArray(raw.items)) return null;
  return {
    ok: raw.ok,
    source: raw.source,
    updatedAt: raw.updatedAt,
    count: raw.items.length,
    items: raw.items.filter(isScheduledNotification),
  };
}

function isDue(item: ScheduledNotification, now = Date.now()): boolean {
  const at = Date.parse(item.scheduledAt);
  return Number.isFinite(at) && at <= now;
}

function matchesAudience(item: ScheduledNotification, plan: UserPlan): boolean {
  if (item.audience === 'all') return true;
  return item.audience === plan;
}

function facilityMatchesTarget(facility: Facility, target: string): boolean {
  return (
    unitKeysMatch(target, facility.unitName) ||
    unitKeysMatch(target, facility.companyName) ||
    unitKeysMatch(target, facility.ward) ||
    unitKeysMatch(target, facility.district) ||
    unitKeysMatch(target, facility.city)
  );
}

function matchesTargetUnits(item: ScheduledNotification, facilities: Facility[]): boolean {
  if (!item.targetUnits.length) return true;
  const visible = visibleFavoriteLocations(facilities);
  if (!visible.length) return false;
  return item.targetUnits.some((target) => visible.some((facility) => facilityMatchesTarget(facility, target)));
}

function toAppNotification(item: ScheduledNotification, readIds: Set<string>): AppNotification {
  return {
    id: item.id,
    title: item.title,
    body: item.body,
    createdAt: item.sentAt || item.scheduledAt,
    read: readIds.has(item.id),
    type: 'system',
    deepLink: item.deepLink || undefined,
    priority: item.priority,
  };
}

function dedupeById(items: AppNotification[]): AppNotification[] {
  const seen = new Set<string>();
  const next: AppNotification[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    next.push(item);
  }
  return next;
}

async function loadNotificationSnapshot(force = false): Promise<NotificationSnapshotFile | null> {
  const cached = await readCacheAllowStale<NotificationSnapshotFile>(SNAPSHOT_CACHE_KEY);
  const cachedOk = cached?.data && typeof cached.data.updatedAt === 'string' ? cached.data : null;

  if (!force && cachedOk && cached && !cached.expired) {
    return cachedOk;
  }

  try {
    const url = Env.notificationsSnapshotUrl;
    const bust = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const payload = await fetchJson<unknown>(bust);
    const parsed = parseSnapshotPayload(payload);
    if (!parsed) {
      return cachedOk;
    }
    if (cachedOk && cachedOk.updatedAt === parsed.updatedAt) {
      await writeCache(SNAPSHOT_CACHE_KEY, cachedOk, Env.notificationsCacheTtlMs);
      return cachedOk;
    }
    await writeCache(SNAPSHOT_CACHE_KEY, parsed, Env.notificationsCacheTtlMs);
    return parsed;
  } catch {
    return cachedOk;
  }
}

async function syncNativeBadge(count: number): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.setBadgeCountAsync(count);
  } catch {
    // badge không hỗ trợ
  }
}

function filterSnapshotItems(
  snapshot: NotificationSnapshotFile,
  facilities: Facility[],
  plan: UserPlan,
  readIds: Set<string>,
): AppNotification[] {
  const mapped = snapshot.items
    .filter((item) => item.status === 'sent' || item.status === 'scheduled')
    .filter((item) => isDue(item))
    .filter((item) => matchesAudience(item, plan))
    .filter((item) => matchesTargetUnits(item, facilities))
    .map((item) => toAppNotification(item, readIds))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return dedupeById(mapped);
}

/**
 * Ghi nhận snapshot hiện tại.
 * Lần đầu (chưa có id đã đồng bộ): chỉ lưu mốc, không bật badge cho tin đã gửi từ trước.
 * Các lần sau: id mới, sau `app_installed_at` và sau lúc xóa badge, mới vào unseen.
 */
async function absorbNotificationSync(
  allItems: AppNotification[],
  readIds: string[],
  visibleIds: Set<string>,
): Promise<void> {
  const read = new Set(readIds);
  await mutateBadgeState((state) => {
    const installedAt = Date.parse(state.appInstalledAt);
    const clearedAt = Math.max(
      state.badgeClearedAt ? Date.parse(state.badgeClearedAt) : 0,
      state.lastSeenAt ? Date.parse(state.lastSeenAt) : 0,
    );
    const synced = new Set(state.syncedIds);
    const baseline = synced.size === 0;
    const unseen = new Set(state.unseenIds.filter((id) => !read.has(id)));

    for (const item of allItems) {
      const createdAt = Date.parse(item.createdAt);
      const beforeInstall =
        Number.isFinite(installedAt) && Number.isFinite(createdAt) && createdAt < installedAt;
      const alreadyCleared = clearedAt > 0 && Number.isFinite(createdAt) && createdAt <= clearedAt;
      const isNew = !synced.has(item.id);
      synced.add(item.id);
      if (!Number.isFinite(createdAt) || read.has(item.id) || beforeInstall || alreadyCleared) {
        unseen.delete(item.id);
        continue;
      }
      if (!baseline && isNew && visibleIds.has(item.id)) unseen.add(item.id);
    }

    return {
      ...state,
      syncedIds: [...synced],
      unseenIds: [...unseen],
      lastSyncAt: new Date().toISOString(),
    };
  });
}

/** Mobile: cập nhật unseen + badge hệ thống. Web: không chấm đỏ. */
export async function commitNotificationBadge(
  allItems: AppNotification[],
  visibleItems: AppNotification[],
  readIds: string[],
): Promise<number> {
  if (isWebBadgeDisabled()) return 0;
  await absorbNotificationSync(allItems, readIds, new Set(visibleItems.map((item) => item.id)));
  const count = await computeBadgeCount(visibleItems, readIds);
  await syncNativeBadge(count);
  return count;
}

export async function loadNotificationHistory(
  facilities: Facility[] = [],
  force = false,
): Promise<AppNotification[]> {
  const readIds = new Set(await syncReadIdsFromDeviceState());
  const plan = await loadUserPlan();

  if (Env.notificationsSnapshotUrl) {
    const snapshot = await loadNotificationSnapshot(force);
    const items = snapshot ? filterSnapshotItems(snapshot, facilities, plan, readIds) : [];
    await saveNotificationHistory(items);
    return items;
  }

  const local = (await storageGetJson<AppNotification[]>(StorageKeys.notifications)) ?? [];

  if (Env.notificationsApiUrl) {
    try {
      const remote = await fetchJson<AppNotification[] | { items: AppNotification[] }>(
        Env.notificationsApiUrl,
      );
      const items = Array.isArray(remote) ? remote : remote.items ?? [];
      if (items.length) {
        const merged = dedupeById(
          items.map((item) => ({ ...item, read: readIds.has(item.id) })),
        );
        await storageSetJson(StorageKeys.notifications, merged);
        return merged;
      }
    } catch {
      // giữ local
    }
  }

  if (!local.length) {
    const seeded = SEED_NOTIFICATIONS.map((item) => ({ ...item, read: readIds.has(item.id) }));
    await storageSetJson(StorageKeys.notifications, seeded);
    return seeded;
  }
  const restored = local.map((item) => ({ ...item, read: readIds.has(item.id) }));
  return restored;
}

export async function saveNotificationHistory(items: AppNotification[]): Promise<void> {
  await storageSetJson(StorageKeys.notifications, items);
}

export async function markNotificationsReadByIds(
  items: AppNotification[],
  ids: string[],
): Promise<{ items: AppNotification[]; readIds: string[] }> {
  const idSet = new Set(ids);
  const next = items.map((item) => (idSet.has(item.id) ? { ...item, read: true } : item));
  const readIds = await markReadIds(ids);
  await saveNotificationHistory(next);
  const remaining = await computeBadgeCount(next, readIds);
  if (remaining === 0) {
    await clearNotificationBadge(readIds);
  }
  await syncNativeBadge(remaining);
  return { items: next, readIds };
}

export async function markAllNotificationsRead(
  items: AppNotification[],
): Promise<{ items: AppNotification[]; readIds: string[] }> {
  const next = items.map((item) => ({ ...item, read: true }));
  const readIds = await clearNotificationBadge([
    ...(await syncReadIdsFromDeviceState()),
    ...items.map((item) => item.id),
  ]);
  await saveNotificationHistory(next);
  await syncNativeBadge(0);
  return { items: next, readIds };
}

export async function notePushReceived(): Promise<number> {
  if (isWebBadgeDisabled()) return 0;
  await setPushBadgePending(true);
  const local = (await storageGetJson<AppNotification[]>(StorageKeys.notifications)) ?? [];
  const readIds = await syncReadIdsFromDeviceState();
  const count = Math.max(1, await computeBadgeCount(local, readIds));
  await syncNativeBadge(count);
  return count;
}

export async function registerForPushNotifications(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return null;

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

export function unreadCount(items: AppNotification[], readIds: string[] = []): number {
  const read = new Set(readIds);
  return items.filter((item) => !read.has(item.id)).length;
}

/**
 * Badge chuông.
 * Web luôn 0. Mobile = số unseen còn lại, hoặc ít nhất 1 nếu listener push vừa nhận.
 * Unseen chỉ gồm tin mới sau lần đồng bộ trước và không cũ hơn `app_installed_at`.
 */
export async function computeBadgeCount(items: AppNotification[], readIds: string[] = []): Promise<number> {
  if (isWebBadgeDisabled()) return 0;
  const state = await loadBadgeState();
  const read = new Set(readIds);
  const installedAt = Date.parse(state.appInstalledAt);
  const clearedAt = Math.max(
    state.badgeClearedAt ? Date.parse(state.badgeClearedAt) : 0,
    state.lastSeenAt ? Date.parse(state.lastSeenAt) : 0,
  );
  const byId = new Map(items.map((item) => [item.id, item]));
  const unseen = state.unseenIds.filter((id) => {
    if (read.has(id)) return false;
    const item = byId.get(id);
    if (!item) return false;
    const createdAt = Date.parse(item.createdAt);
    if (!Number.isFinite(createdAt)) return false;
    if (Number.isFinite(installedAt) && createdAt < installedAt) return false;
    if (clearedAt && createdAt <= clearedAt) return false;
    return true;
  });
  if (state.pushPending) return Math.max(unseen.length, 1);
  return unseen.length;
}

export function notificationDeepLink(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const url = (data as { url?: unknown }).url;
  return typeof url === 'string' && url.startsWith('/') ? url : null;
}

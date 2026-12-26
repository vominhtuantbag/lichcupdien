import { Platform } from 'react-native';

import { Env } from '@/config/env';
import { getOrCreateDeviceId } from '@/services/deviceId';
import { StorageKeys, storageGet, storageGetJson, storageSet, storageSetJson } from '@/services/storage';

export interface DeviceBadgeState {
  appInstalledAt: string;
  badgeClearedAt: string | null;
  lastSeenAt: string | null;
  lastSyncAt: string | null;
  pushPending: boolean;
  /** Id đã thấy ở các lần đồng bộ trước. Lần đầu chỉ ghi nhận, không bật badge. */
  syncedIds: string[];
  /** Id mới sau lần đồng bộ trước, đủ điều kiện hiện chấm đỏ. */
  unseenIds: string[];
}

interface DeviceStateRow {
  device_id?: string;
  read_ids?: unknown;
  app_installed_at?: string | null;
  badge_cleared_at?: string | null;
  last_seen_at?: string | null;
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids.filter((id) => typeof id === 'string' && id.trim()))];
}

function parseReadIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return uniqueIds(value.map((item) => String(item)));
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      return parseReadIds(JSON.parse(value));
    } catch {
      return uniqueIds(value.split(',').map((item) => item.trim()));
    }
  }
  return [];
}

function laterIso(a?: string | null, b?: string | null): string | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}

function asIdList(value: unknown): string[] {
  return Array.isArray(value) ? uniqueIds(value.map((item) => String(item))) : [];
}

let badgeQueue: Promise<void> = Promise.resolve();

/** Tuần tự hóa ghi mốc badge để listener push và lần đồng bộ không ghi đè nhau. */
export function enqueueBadgeTask<T>(task: () => Promise<T>): Promise<T> {
  const run = badgeQueue.then(task, task);
  badgeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function loadLocalReadIds(): Promise<string[]> {
  const stored = await storageGetJson<string[]>(StorageKeys.notificationReadIds);
  return Array.isArray(stored) ? uniqueIds(stored) : [];
}

export async function saveLocalReadIds(ids: string[]): Promise<string[]> {
  const next = uniqueIds(ids);
  await storageSetJson(StorageKeys.notificationReadIds, next);
  return next;
}

async function loadLocalBadgeState(): Promise<DeviceBadgeState> {
  const [appInstalledAt, badgeClearedAt, lastSeenAt, lastSyncAt, pushPending, syncedIds, unseenIds] =
    await Promise.all([
      storageGet(StorageKeys.appInstalledAt),
      storageGet(StorageKeys.badgeClearedAt),
      storageGet(StorageKeys.lastSeenAt),
      storageGet(StorageKeys.lastNotificationSyncAt),
      storageGetJson<boolean>(StorageKeys.pushBadgePending),
      storageGetJson<string[]>(StorageKeys.notificationSyncedIds),
      storageGetJson<string[]>(StorageKeys.notificationUnseenIds),
    ]);
  return {
    appInstalledAt: appInstalledAt || '',
    badgeClearedAt: badgeClearedAt || null,
    lastSeenAt: lastSeenAt || null,
    lastSyncAt: lastSyncAt || null,
    pushPending: pushPending === true,
    syncedIds: asIdList(syncedIds),
    unseenIds: asIdList(unseenIds),
  };
}

async function saveLocalBadgeState(state: DeviceBadgeState): Promise<DeviceBadgeState> {
  const next: DeviceBadgeState = {
    ...state,
    syncedIds: uniqueIds(state.syncedIds),
    unseenIds: uniqueIds(state.unseenIds),
  };
  await storageSet(StorageKeys.appInstalledAt, next.appInstalledAt);
  if (next.badgeClearedAt) await storageSet(StorageKeys.badgeClearedAt, next.badgeClearedAt);
  if (next.lastSeenAt) await storageSet(StorageKeys.lastSeenAt, next.lastSeenAt);
  if (next.lastSyncAt) await storageSet(StorageKeys.lastNotificationSyncAt, next.lastSyncAt);
  await storageSetJson(StorageKeys.pushBadgePending, next.pushPending);
  await storageSetJson(StorageKeys.notificationSyncedIds, next.syncedIds);
  await storageSetJson(StorageKeys.notificationUnseenIds, next.unseenIds);
  return next;
}

function supabaseHeaders(): Record<string, string> {
  return {
    apikey: Env.supabaseAnonKey,
    Authorization: `Bearer ${Env.supabaseAnonKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

async function fetchRemoteDeviceState(deviceId: string): Promise<DeviceStateRow | null> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return null;
  const url =
    `${Env.supabaseUrl}/rest/v1/device_states` +
    `?device_id=eq.${encodeURIComponent(deviceId)}` +
    `&select=device_id,read_ids,app_installed_at,badge_cleared_at,last_seen_at`;
  const response = await fetch(url, { headers: supabaseHeaders() });
  if (!response.ok) {
    const fallback = await fetch(
      `${Env.supabaseUrl}/rest/v1/device_states?device_id=eq.${encodeURIComponent(deviceId)}&select=device_id,read_ids`,
      { headers: supabaseHeaders() },
    );
    if (!fallback.ok) return null;
    const rows = (await fallback.json()) as DeviceStateRow[];
    return Array.isArray(rows) && rows.length ? rows[0] : {};
  }
  const rows = (await response.json()) as DeviceStateRow[];
  if (!Array.isArray(rows) || !rows.length) return {};
  return rows[0];
}

async function upsertDeviceState(payload: Record<string, unknown>): Promise<void> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return;
  const deviceId = await getOrCreateDeviceId();
  const response = await fetch(`${Env.supabaseUrl}/rest/v1/device_states?on_conflict=device_id`, {
    method: 'POST',
    headers: {
      ...supabaseHeaders(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      device_id: deviceId,
      updated_at: new Date().toISOString(),
      ...payload,
    }),
  });
  if (!response.ok && ('app_installed_at' in payload || 'badge_cleared_at' in payload || 'last_seen_at' in payload)) {
    await fetch(`${Env.supabaseUrl}/rest/v1/device_states?on_conflict=device_id`, {
      method: 'POST',
      headers: {
        ...supabaseHeaders(),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        device_id: deviceId,
        read_ids: payload.read_ids,
        updated_at: new Date().toISOString(),
      }),
    });
  }
}

export async function upsertDeviceReadIds(readIds: string[]): Promise<void> {
  await upsertDeviceState({ read_ids: uniqueIds(readIds) });
}

/** Lần đầu mở app: lưu `app_installed_at`. Các lần sau giữ mốc cũ. */
export async function ensureAppInstalledAt(): Promise<DeviceBadgeState> {
  const local = await loadLocalBadgeState();
  if (local.appInstalledAt) return local;
  const next = { ...local, appInstalledAt: new Date().toISOString() };
  await saveLocalBadgeState(next);
  void upsertDeviceState({ app_installed_at: next.appInstalledAt }).catch(() => undefined);
  return next;
}

export async function loadBadgeState(): Promise<DeviceBadgeState> {
  return ensureAppInstalledAt();
}

export async function mutateBadgeState(
  updater: (state: DeviceBadgeState) => DeviceBadgeState | Promise<DeviceBadgeState>,
): Promise<DeviceBadgeState> {
  return enqueueBadgeTask(async () => {
    const current = await ensureAppInstalledAt();
    const next = await updater(current);
    return saveLocalBadgeState(next);
  });
}

export async function setPushBadgePending(pending: boolean): Promise<void> {
  await mutateBadgeState((current) => ({ ...current, pushPending: pending }));
}

/**
 * Đồng bộ `read_ids` và mốc badge theo `device_id`.
 * Có mạng + Supabase: hợp nhất remote với local.
 * Mất mạng / lỗi: dùng storage cục bộ.
 */
export async function syncReadIdsFromDeviceState(): Promise<string[]> {
  const localIds = await loadLocalReadIds();
  try {
    const deviceId = await getOrCreateDeviceId();
    const remote = await fetchRemoteDeviceState(deviceId);
    if (!remote) return localIds;

    const remoteIds = parseReadIds(remote.read_ids);
    const mergedIds = uniqueIds([...localIds, ...remoteIds]);
    await saveLocalReadIds(mergedIds);

    const mergedBadge = await mutateBadgeState((latest) => {
      const badgeClearedAt = laterIso(latest.badgeClearedAt, remote.badge_cleared_at);
      const remoteClearedLater =
        !!remote.badge_cleared_at &&
        badgeClearedAt === remote.badge_cleared_at &&
        remote.badge_cleared_at !== latest.badgeClearedAt;
      return {
        ...latest,
        appInstalledAt: latest.appInstalledAt || remote.app_installed_at || latest.appInstalledAt,
        badgeClearedAt,
        lastSeenAt: laterIso(latest.lastSeenAt, remote.last_seen_at),
        unseenIds: remoteClearedLater ? [] : latest.unseenIds,
        pushPending: remoteClearedLater ? false : latest.pushPending,
      };
    });

    const shouldUpsert =
      mergedIds.length !== remoteIds.length ||
      mergedIds.some((id) => !remoteIds.includes(id)) ||
      mergedBadge.appInstalledAt !== remote.app_installed_at ||
      mergedBadge.badgeClearedAt !== (remote.badge_cleared_at ?? null) ||
      mergedBadge.lastSeenAt !== (remote.last_seen_at ?? null);
    if (shouldUpsert) {
      try {
        await upsertDeviceState({
          read_ids: mergedIds,
          app_installed_at: mergedBadge.appInstalledAt,
          badge_cleared_at: mergedBadge.badgeClearedAt,
          last_seen_at: mergedBadge.lastSeenAt,
        });
      } catch {
        // giữ local nếu upsert thất bại
      }
    }
    return mergedIds;
  } catch {
    return localIds;
  }
}

export async function markReadIds(ids: string[]): Promise<string[]> {
  const current = await loadLocalReadIds();
  const next = await saveLocalReadIds([...current, ...ids]);
  void upsertDeviceReadIds(next).catch(() => {
    // đã lưu local, upsert lại lần sau
  });
  return next;
}

/** Mở chuông / đọc hết: xóa badge, ghi `read_ids` + `badge_cleared_at` + `last_seen_at`. */
export async function clearNotificationBadge(readIds: string[]): Promise<string[]> {
  const now = new Date().toISOString();
  let nextIds: string[] = [];
  const saved = await mutateBadgeState(async (current) => {
    nextIds = await saveLocalReadIds(readIds);
    return {
      ...current,
      badgeClearedAt: now,
      lastSeenAt: now,
      pushPending: false,
      unseenIds: [],
    };
  });
  try {
    await upsertDeviceState({
      read_ids: nextIds,
      app_installed_at: saved.appInstalledAt,
      badge_cleared_at: now,
      last_seen_at: now,
    });
  } catch {
    // local đã xóa badge
  }
  return nextIds;
}

export function isWebBadgeDisabled(): boolean {
  return Platform.OS === 'web';
}

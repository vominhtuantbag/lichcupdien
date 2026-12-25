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

function earlierIso(a?: string | null, b?: string | null): string | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return Date.parse(a) <= Date.parse(b) ? a : b;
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
  const [appInstalledAt, badgeClearedAt, lastSeenAt, lastSyncAt, pushPending] = await Promise.all([
    storageGet(StorageKeys.appInstalledAt),
    storageGet(StorageKeys.badgeClearedAt),
    storageGet(StorageKeys.lastSeenAt),
    storageGet(StorageKeys.lastNotificationSyncAt),
    storageGetJson<boolean>(StorageKeys.pushBadgePending),
  ]);
  return {
    appInstalledAt: appInstalledAt || '',
    badgeClearedAt: badgeClearedAt || null,
    lastSeenAt: lastSeenAt || null,
    lastSyncAt: lastSyncAt || null,
    pushPending: pushPending === true,
  };
}

async function saveLocalBadgeState(state: DeviceBadgeState): Promise<DeviceBadgeState> {
  await storageSet(StorageKeys.appInstalledAt, state.appInstalledAt);
  if (state.badgeClearedAt) await storageSet(StorageKeys.badgeClearedAt, state.badgeClearedAt);
  if (state.lastSeenAt) await storageSet(StorageKeys.lastSeenAt, state.lastSeenAt);
  if (state.lastSyncAt) await storageSet(StorageKeys.lastNotificationSyncAt, state.lastSyncAt);
  await storageSetJson(StorageKeys.pushBadgePending, state.pushPending);
  return state;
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

export async function setPushBadgePending(pending: boolean): Promise<void> {
  const current = await ensureAppInstalledAt();
  await saveLocalBadgeState({ ...current, pushPending: pending });
}

export async function markLastNotificationSync(at = new Date().toISOString()): Promise<void> {
  const current = await ensureAppInstalledAt();
  await saveLocalBadgeState({ ...current, lastSyncAt: at });
}

/**
 * Đồng bộ `read_ids` và mốc badge theo `device_id`.
 * Có mạng + Supabase: hợp nhất remote với local.
 * Mất mạng / lỗi: dùng storage cục bộ.
 */
export async function syncReadIdsFromDeviceState(): Promise<string[]> {
  const localIds = await loadLocalReadIds();
  const localBadge = await ensureAppInstalledAt();
  try {
    const deviceId = await getOrCreateDeviceId();
    const remote = await fetchRemoteDeviceState(deviceId);
    if (!remote) return localIds;

    const remoteIds = parseReadIds(remote.read_ids);
    const mergedIds = uniqueIds([...localIds, ...remoteIds]);
    await saveLocalReadIds(mergedIds);

    const mergedBadge: DeviceBadgeState = {
      appInstalledAt: earlierIso(localBadge.appInstalledAt, remote.app_installed_at) || localBadge.appInstalledAt,
      badgeClearedAt: laterIso(localBadge.badgeClearedAt, remote.badge_cleared_at),
      lastSeenAt: laterIso(localBadge.lastSeenAt, remote.last_seen_at),
      lastSyncAt: localBadge.lastSyncAt,
      pushPending: localBadge.pushPending,
    };
    await saveLocalBadgeState(mergedBadge);

    const shouldUpsert =
      mergedIds.length !== remoteIds.length ||
      mergedIds.some((id) => !remoteIds.includes(id)) ||
      mergedBadge.appInstalledAt !== remote.app_installed_at ||
      mergedBadge.badgeClearedAt !== (remote.badge_cleared_at ?? null);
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

/** Mở chuông / đọc hết: xóa badge, ghi `badge_cleared_at` + `last_seen_at`. */
export async function clearNotificationBadge(readIds: string[]): Promise<string[]> {
  const now = new Date().toISOString();
  const current = await ensureAppInstalledAt();
  const nextIds = await saveLocalReadIds(readIds);
  await saveLocalBadgeState({
    ...current,
    badgeClearedAt: now,
    lastSeenAt: now,
    pushPending: false,
  });
  try {
    await upsertDeviceState({
      read_ids: nextIds,
      app_installed_at: current.appInstalledAt,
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

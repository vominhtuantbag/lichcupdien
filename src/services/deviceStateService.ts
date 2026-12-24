import { Env } from '@/config/env';
import { getOrCreateDeviceId } from '@/services/deviceId';
import { StorageKeys, storageGetJson, storageSetJson } from '@/services/storage';

interface DeviceStateRow {
  device_id?: string;
  read_ids?: unknown;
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

export async function loadLocalReadIds(): Promise<string[]> {
  const stored = await storageGetJson<string[]>(StorageKeys.notificationReadIds);
  return Array.isArray(stored) ? uniqueIds(stored) : [];
}

export async function saveLocalReadIds(ids: string[]): Promise<string[]> {
  const next = uniqueIds(ids);
  await storageSetJson(StorageKeys.notificationReadIds, next);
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

async function fetchRemoteReadIds(deviceId: string): Promise<string[] | null> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return null;
  const url =
    `${Env.supabaseUrl}/rest/v1/device_states` +
    `?device_id=eq.${encodeURIComponent(deviceId)}&select=device_id,read_ids`;
  const response = await fetch(url, { headers: supabaseHeaders() });
  if (!response.ok) return null;
  const rows = (await response.json()) as DeviceStateRow[];
  if (!Array.isArray(rows) || !rows.length) return [];
  return parseReadIds(rows[0]?.read_ids);
}

export async function upsertDeviceReadIds(readIds: string[]): Promise<void> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return;
  const deviceId = await getOrCreateDeviceId();
  await fetch(`${Env.supabaseUrl}/rest/v1/device_states?on_conflict=device_id`, {
    method: 'POST',
    headers: {
      ...supabaseHeaders(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      device_id: deviceId,
      read_ids: uniqueIds(readIds),
      updated_at: new Date().toISOString(),
    }),
  });
}

/**
 * Đồng bộ `read_ids` theo `device_id`.
 * Có mạng + Supabase: hợp nhất remote với local.
 * Mất mạng / lỗi: dùng storage cục bộ.
 */
export async function syncReadIdsFromDeviceState(): Promise<string[]> {
  const local = await loadLocalReadIds();
  try {
    const deviceId = await getOrCreateDeviceId();
    const remote = await fetchRemoteReadIds(deviceId);
    if (!remote) return local;
    const merged = uniqueIds([...local, ...remote]);
    await saveLocalReadIds(merged);
    if (merged.length !== remote.length || merged.some((id) => !remote.includes(id))) {
      try {
        await upsertDeviceReadIds(merged);
      } catch {
        // giữ local nếu upsert thất bại
      }
    }
    return merged;
  } catch {
    return local;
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

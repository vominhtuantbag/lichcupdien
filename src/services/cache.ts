import type { CacheEnvelope } from '@/types';
import { StorageKeys, storageGetAllKeys, storageGetJson, storageRemove, storageSetJson } from '@/services/storage';

/** Cache TTL dùng AsyncStorage — hết hạn thì trả null để service gọi lại nguồn. */
export async function readCache<T>(key: string): Promise<T | null> {
  const envelope = await storageGetJson<CacheEnvelope<T>>(`${StorageKeys.cachePrefix}${key}`);
  if (!envelope) return null;
  if (Date.now() - envelope.savedAt > envelope.ttlMs) return null;
  return envelope.data;
}

/** Đọc cache kể cả khi hết TTL — dùng khi mất mạng để hiện dữ liệu gần nhất. */
export async function readCacheAllowStale<T>(
  key: string,
): Promise<{ data: T; expired: boolean } | null> {
  const envelope = await storageGetJson<CacheEnvelope<T>>(`${StorageKeys.cachePrefix}${key}`);
  if (!envelope) return null;
  return {
    data: envelope.data,
    expired: Date.now() - envelope.savedAt > envelope.ttlMs,
  };
}

export async function writeCache<T>(key: string, data: T, ttlMs: number): Promise<void> {
  const envelope: CacheEnvelope<T> = {
    savedAt: Date.now(),
    ttlMs,
    data,
  };
  await storageSetJson(`${StorageKeys.cachePrefix}${key}`, envelope);
}

/** Xóa cache theo tiền tố khóa (không gồm `lcd.cache.`). */
export async function clearCacheByPrefix(prefix: string): Promise<void> {
  const keys = await storageGetAllKeys();
  const fullPrefix = `${StorageKeys.cachePrefix}${prefix}`;
  await Promise.all(keys.filter((key) => key.startsWith(fullPrefix)).map((key) => storageRemove(key)));
}

export async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message =
        payload && typeof payload === 'object' && 'error' in payload
          ? String((payload as { error?: string }).error)
          : `HTTP ${response.status}`;
      throw new Error(message);
    }
    return payload as T;
  } finally {
    clearTimeout(timer);
  }
}

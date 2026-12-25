/**
 * Tải snapshot GitHub và đọc Supabase bằng anon / phiên admin.
 * Không dùng service role.
 */
import { DEFAULT_BANNERS } from '@/config/defaultBanners';
import { Env } from '@/config/env';
import type { AdminSession } from '@/services/adminAuth';
import type { BannerItem, OutageSlot } from '@/types';
import type { NotificationQueueFile, NotificationSnapshotFile, ScheduledNotification } from '@/types/notification';

export const GITHUB_REPO_URL = 'https://github.com/vominhtuantbag/lichcupdien';
export const SYNC_OUTAGES_ACTIONS_URL =
  'https://github.com/vominhtuantbag/lichcupdien/actions/workflows/sync-outages.yml';
export const NOTIFICATIONS_QUEUE_URL =
  'https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/notifications-queue.json';
export const DEFAULT_BANNER_JSON_URL =
  'https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/banners.json';

export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export interface OutageSnapshotPayload {
  updatedAt: string;
  items: OutageSlot[];
  source?: string;
}

export interface TableReadResult {
  ok: boolean;
  count: number | null;
  rows: Record<string, unknown>[];
  message: string;
}

function restHeaders(session?: AdminSession | null): Record<string, string> {
  return {
    apikey: Env.supabaseAnonKey,
    Authorization: `Bearer ${session?.accessToken || Env.supabaseAnonKey}`,
    Accept: 'application/json',
  };
}

export function isSnapshotStale(updatedAt: string | undefined, now = Date.now()): boolean {
  if (!updatedAt) return true;
  const parsed = Date.parse(updatedAt);
  if (!Number.isFinite(parsed)) return true;
  return now - parsed > STALE_AFTER_MS;
}

export function formatSnapshotTime(updatedAt: string | undefined): string {
  if (!updatedAt) return '—';
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return updatedAt;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function loadOutageSnapshot(): Promise<OutageSnapshotPayload> {
  const payload = await fetchJson<OutageSnapshotPayload | OutageSlot[]>(Env.outagesSnapshotUrl);
  if (Array.isArray(payload)) {
    return { updatedAt: '', items: payload, source: 'array' };
  }
  return {
    updatedAt: payload.updatedAt || '',
    items: Array.isArray(payload.items) ? payload.items : [],
    source: payload.source,
  };
}

export async function loadNotificationsSnapshot(): Promise<NotificationSnapshotFile> {
  const payload = await fetchJson<NotificationSnapshotFile>(Env.notificationsSnapshotUrl);
  return {
    ...payload,
    updatedAt: payload.updatedAt || '',
    items: Array.isArray(payload.items) ? payload.items : [],
  };
}

export async function loadNotificationsQueue(): Promise<NotificationQueueFile> {
  try {
    const payload = await fetchJson<NotificationQueueFile>(NOTIFICATIONS_QUEUE_URL);
    return {
      updatedAt: payload.updatedAt || '',
      items: Array.isArray(payload.items) ? payload.items : [],
    };
  } catch {
    return { updatedAt: '', items: [] };
  }
}

function normalizeAdminBanner(raw: Partial<BannerItem>, index: number): BannerItem {
  const link = raw.link || '/';
  return {
    id: raw.id || `banner-${index + 1}`,
    title: raw.title || '',
    subtitle: raw.subtitle || '',
    imageUrl: raw.imageUrl || '',
    accent: raw.accent || '#31b4ac',
    link,
    linkType: raw.linkType ?? (link.startsWith('http') ? 'external' : 'internal'),
    enabled: raw.enabled !== false,
    order: typeof raw.order === 'number' ? raw.order : index,
  };
}

export async function loadAdminBanners(): Promise<BannerItem[]> {
  const url = Env.bannerJsonUrl || DEFAULT_BANNER_JSON_URL;
  try {
    const payload = await fetchJson<BannerItem[] | { banners: BannerItem[] }>(url);
    const list = Array.isArray(payload) ? payload : payload.banners;
    if (Array.isArray(list) && list.length) {
      return list.slice(0, 5).map((item, index) => normalizeAdminBanner(item, index));
    }
  } catch {
    // Remote chưa có file banners.json → dùng mặc định.
  }
  return DEFAULT_BANNERS.map((item, index) => normalizeAdminBanner(item, index));
}

export function bannerExportFile(banners: BannerItem[]): { banners: BannerItem[] } {
  return {
    banners: banners.map((item, index) => ({
      ...item,
      order: index,
      enabled: item.enabled !== false,
      linkType: item.link.startsWith('http') ? 'external' : 'internal',
    })),
  };
}

function parseCount(contentRange: string | null): number | null {
  if (!contentRange) return null;
  const total = contentRange.split('/')[1];
  if (!total || total === '*') return null;
  const parsed = Number(total);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function readSupabaseTable(
  table: 'device_states' | 'push_tokens',
  session: AdminSession | null,
  query = 'select=*&limit=20',
): Promise<TableReadResult> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) {
    return { ok: false, count: null, rows: [], message: 'Chưa cấu hình Supabase.' };
  }
  try {
    const response = await fetch(`${Env.supabaseUrl}/rest/v1/${table}?${query}`, {
      headers: {
        ...restHeaders(session),
        Prefer: 'count=exact',
        Range: '0-19',
      },
    });
    if (!response.ok) {
      return {
        ok: false,
        count: null,
        rows: [],
        message: `RLS/HTTP ${response.status} khi đọc ${table}. Anon key chỉ dùng được nếu policy cho phép SELECT.`,
      };
    }
    const rows = (await response.json()) as Record<string, unknown>[];
    return {
      ok: true,
      count: parseCount(response.headers.get('content-range')) ?? (Array.isArray(rows) ? rows.length : 0),
      rows: Array.isArray(rows) ? rows : [],
      message: 'Đọc được bằng anon/phiên đăng nhập.',
    };
  } catch (error) {
    return {
      ok: false,
      count: null,
      rows: [],
      message: error instanceof Error ? error.message : `Không đọc được ${table}.`,
    };
  }
}

export async function lookupDeviceRecords(
  deviceId: string,
  session: AdminSession | null,
): Promise<{ device: TableReadResult; tokens: TableReadResult }> {
  const encoded = encodeURIComponent(deviceId.trim());
  const [device, tokens] = await Promise.all([
    readSupabaseTable('device_states', session, `device_id=eq.${encoded}&select=*`),
    readSupabaseTable('push_tokens', session, `device_id=eq.${encoded}&select=*`),
  ]);
  return { device, tokens };
}

export function nowPlus7(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+07:00`;
}

export function toPlus7(localValue: string): string {
  if (!localValue) return '';
  const [date, time] = localValue.split('T');
  const hhmm = (time || '00:00').slice(0, 5);
  return `${date}T${hhmm}:00+07:00`;
}

export function queueExportFile(items: ScheduledNotification[]): NotificationQueueFile {
  return {
    updatedAt: nowPlus7(),
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      targetUnits: Array.isArray(item.targetUnits) ? item.targetUnits : [],
      audience: item.audience,
      priority: item.priority,
      scheduledAt: item.scheduledAt,
      deepLink: item.deepLink || '/',
      status: item.status,
      ...(item.sentAt ? { sentAt: item.sentAt } : {}),
    })),
  };
}

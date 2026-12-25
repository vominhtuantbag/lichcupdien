/**
 * Adapter lịch ngừng/giảm cung cấp điện EVNSPC.
 *
 * Nguồn tham chiếu: https://cskh.evnspc.vn/TraCuu/LichNgungGiamCungCapDien
 * App/trình duyệt không scrape trực tiếp (CORS, HTML động).
 * Ưu tiên `EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL` (JSON trên GitHub, lọc company/unit trên client).
 * Nếu không có snapshot thì dùng `EXPO_PUBLIC_EVNSPC_PROXY_URL`.
 * Lỗi mạng → cache cũ nếu có; không im lặng thay bằng mock khi `EXPO_PUBLIC_USE_MOCK_OUTAGES=false`.
 *
 *   GET {base}/companies
 *   GET {base}/units?companyId=&company=
 *   GET {base}/outages?companyId=&unitId=&company=&unit=&from=&to=
 *   GET {base}/customer?code=
 */
import { Platform } from 'react-native';

import { Env } from '@/config/env';
import {
  EVNSPC_PORTAL_URL,
  SEED_POWER_COMPANIES,
  findSeedCompany,
  findSeedUnit,
  seedUnitsByCompany,
} from '@/config/powerCompanies';
import { clearCacheByPrefix, readCache, readCacheAllowStale, writeCache } from '@/services/cache';
import type {
  CustomerLookupResult,
  Facility,
  FacilityOverview,
  OutageSlot,
  OutageSyncState,
  PowerCompany,
  PowerUnit,
  WeekRange,
} from '@/types';
import { getCurrentWeekDays, toIsoDate } from '@/utils/date';
import { normalizeUnitKey, unitKeysMatch } from '@/utils/normalize';

interface EvnspcProxyResponse {
  ok?: boolean;
  error?: string;
  items?: OutageSlot[];
  companies?: PowerCompany[];
  units?: PowerUnit[];
  count?: number;
  fetchedAt?: string;
  source?: string;
}

interface CustomerProxyResponse {
  status?: CustomerLookupResult['status'];
  companyId?: string;
  unitId?: string;
  ward?: string;
  items?: OutageSlot[];
  message?: string;
}

export interface WeeklyOutageResult {
  items: OutageSlot[];
  sync: OutageSyncState;
}

const PROXY_TIMEOUT_MS = 25000;

type EvnspcErrorKind = 'unconfigured' | 'network' | 'cors' | 'parse' | 'http';

class EvnspcRequestError extends Error {
  kind: EvnspcErrorKind;
  url?: string;
  status?: number;

  constructor(kind: EvnspcErrorKind, message: string, extras?: { url?: string; status?: number }) {
    super(message);
    this.name = 'EvnspcRequestError';
    this.kind = kind;
    this.url = extras?.url;
    this.status = extras?.status;
  }
}

function proxyBase(): string {
  return Env.evnspcProxyUrl.replace(/\/$/, '');
}

function cacheMode(): 'live' | 'seed' | 'mock' {
  if (Env.outagesSnapshotUrl || Env.evnspcProxyUrl) return 'live';
  return Env.useMockOutages ? 'mock' : 'seed';
}

function hasLiveOutageSource(): boolean {
  return Boolean(Env.outagesSnapshotUrl || Env.evnspcProxyUrl);
}

function allowMockOutages(): boolean {
  return Env.useMockOutages;
}

function logEvnspc(level: 'info' | 'warn', message: string, extra?: Record<string, unknown>) {
  const payload = {
    platform: Platform.OS,
    evnspcProxyUrl: Env.evnspcProxyUrl || '(trống)',
    outagesSnapshotUrl: Env.outagesSnapshotUrl || '(trống)',
    useMockOutages: Env.useMockOutages,
    ...extra,
  };
  if (level === 'warn') console.warn(`[evnspc] ${message}`, payload);
  else console.info(`[evnspc] ${message}`, payload);
}

function classifyFetchFailure(error: unknown, url: string): EvnspcRequestError {
  const raw = error instanceof Error ? error.message : String(error);
  const name = error instanceof Error ? error.name : '';
  const lower = raw.toLowerCase();

  if (name === 'AbortError' || lower.includes('aborted')) {
    return new EvnspcRequestError('network', 'Chưa kết nối máy chủ EVNSPC', { url });
  }
  if (lower.includes('cors') || lower.includes('access-control')) {
    return new EvnspcRequestError('cors', 'Trình duyệt chặn kết nối máy chủ EVNSPC', { url });
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed')
  ) {
    // Trên Web, mất proxy và lỗi CORS đều hiện "Failed to fetch".
    return new EvnspcRequestError('network', 'Chưa kết nối máy chủ EVNSPC', { url });
  }
  if (lower.includes('json') || lower.includes('parse')) {
    return new EvnspcRequestError('parse', 'Máy chủ EVNSPC trả dữ liệu không đọc được', { url });
  }
  return new EvnspcRequestError('network', 'Chưa kết nối máy chủ EVNSPC', { url });
}

export function evnspcUserMessage(error: unknown): string {
  if (error instanceof EvnspcRequestError) return error.message;
  if (!hasLiveOutageSource()) return 'Chưa cấu hình máy chủ EVNSPC';
  return classifyFetchFailure(error, Env.outagesSnapshotUrl || proxyBase()).message;
}

interface OutageSnapshot {
  updatedAt: string;
  items: OutageSlot[];
  source?: string;
}

interface SnapshotLoadResult {
  snapshot: OutageSnapshot;
  stale: boolean;
  message?: string;
}

const SNAPSHOT_CACHE_KEY = 'evnspc:snapshot:v1';

function isOutageSnapshot(value: unknown): value is OutageSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as OutageSnapshot;
  return typeof snapshot.updatedAt === 'string' && Array.isArray(snapshot.items) && snapshot.items.length > 0;
}

function snapshotMatchesCompanyUnit(
  item: OutageSlot,
  company?: string,
  unit?: string,
): boolean {
  if (company) {
    const companyHit =
      item.companyId === company ||
      item.evnspcCompanyCode === company ||
      unitKeysMatch(item.companyName, company);
    if (!companyHit) return false;
  }
  if (unit) {
    const unitHit =
      item.unitId === unit ||
      item.evnspcUnitCode === unit ||
      unitKeysMatch(item.unitName, unit) ||
      unitKeysMatch(item.ward, unit);
    if (!unitHit) return false;
  }
  return true;
}

function filterSnapshotItems(
  items: OutageSlot[],
  range: WeekRange,
  company?: string,
  unit?: string,
): OutageSlot[] {
  return items.filter((item) => inRange(item, range) && snapshotMatchesCompanyUnit(item, company, unit));
}

function filterSnapshotForFacilities(
  items: OutageSlot[],
  range: WeekRange,
  facilities: Facility[],
): OutageSlot[] {
  const rangeItems = items.filter((item) => inRange(item, range));
  if (!facilities.length) return rangeItems;
  return dedupeOutages(
    facilities.flatMap((facility) => {
      const keys = resolveFacilityKeys(facility);
      return rangeItems.filter(
        (item) =>
          snapshotMatchesCompanyUnit(
            item,
            keys.companyName || keys.companyId,
            keys.unitName || keys.unitId || facility.ward,
          ) || outageMatchesFacility(item, facility),
      );
    }),
  );
}

function silentEmptyResult(): WeeklyOutageResult {
  return { items: [], sync: { status: 'idle', message: '' } };
}

async function readStaleOutageItems(cacheKey: string): Promise<OutageSlot[] | null> {
  const cached = await readCacheAllowStale<OutageSlot[]>(cacheKey);
  if (!cached?.data || !Array.isArray(cached.data) || !cached.data.length) return null;
  return cached.data;
}

async function staleSnapshotResult(
  facilities: Facility[],
  range: WeekRange,
): Promise<WeeklyOutageResult | null> {
  const cached = await readCacheAllowStale<OutageSnapshot>(SNAPSHOT_CACHE_KEY);
  if (!cached?.data || !isOutageSnapshot(cached.data)) return null;
  const items = filterSnapshotForFacilities(cached.data.items, range, facilities);
  return {
    items,
    sync: liveSyncState(cached.data.updatedAt, items.length),
  };
}

async function fetchSnapshotJson(url: string): Promise<unknown> {
  if (/cskh\.evnspc\.vn/i.test(url)) {
    throw new EvnspcRequestError('cors', 'Không gọi trực tiếp cổng EVNSPC từ client', { url });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      throw new EvnspcRequestError('parse', 'Snapshot lịch cúp không đọc được', {
        url,
        status: response.status,
      });
    }
    if (!response.ok) {
      throw new EvnspcRequestError('http', `Không tải được snapshot lịch cúp (HTTP ${response.status})`, {
        url,
        status: response.status,
      });
    }
    return payload;
  } catch (error) {
    throw error instanceof EvnspcRequestError ? error : classifyFetchFailure(error, url);
  } finally {
    clearTimeout(timer);
  }
}

function parseSnapshotPayload(payload: unknown): OutageSnapshot | null {
  if (Array.isArray(payload)) {
    if (!payload.length) return null;
    return { updatedAt: new Date().toISOString(), items: payload as OutageSlot[], source: 'github-snapshot' };
  }
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as { updatedAt?: string; fetchedAt?: string; items?: OutageSlot[]; ok?: boolean };
  if (raw.ok === false) return null;
  const items = Array.isArray(raw.items) ? raw.items : [];
  if (!items.length) return null;
  return {
    updatedAt: raw.updatedAt || raw.fetchedAt || new Date().toISOString(),
    items,
    source: 'github-snapshot',
  };
}

/** Tải snapshot GitHub, cache AsyncStorage theo updatedAt, fallback cache cũ khi lỗi. */
async function loadOutageSnapshot(force = false): Promise<SnapshotLoadResult> {
  const cached = await readCacheAllowStale<OutageSnapshot>(SNAPSHOT_CACHE_KEY);
  const cachedOk = cached?.data && isOutageSnapshot(cached.data) ? cached.data : null;

  if (!force && cachedOk && cached && !cached.expired) {
    return { snapshot: cachedOk, stale: false };
  }

  try {
    const bust = `${Env.outagesSnapshotUrl}${Env.outagesSnapshotUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const payload = await fetchSnapshotJson(bust);
    const parsed = parseSnapshotPayload(payload);
    if (!parsed) {
      if (cachedOk) {
        logEvnspc('warn', 'snapshot-invalid-keep-cache');
        return { snapshot: cachedOk, stale: true };
      }
      throw new EvnspcRequestError('parse', 'Snapshot lịch cúp trống hoặc không hợp lệ');
    }
    if (cachedOk && cachedOk.updatedAt === parsed.updatedAt) {
      await writeCache(SNAPSHOT_CACHE_KEY, cachedOk, Env.evnspcCacheTtlMs);
      return { snapshot: cachedOk, stale: false };
    }
    await writeCache(SNAPSHOT_CACHE_KEY, parsed, Env.evnspcCacheTtlMs);
    return { snapshot: parsed, stale: false };
  } catch (error) {
    if (cachedOk) {
      logEvnspc('warn', 'snapshot-failed-keep-cache', {
        raw: error instanceof Error ? error.message : String(error),
      });
      return { snapshot: cachedOk, stale: true };
    }
    throw error instanceof Error ? error : new EvnspcRequestError('network', 'Chưa kết nối máy chủ EVNSPC');
  }
}

/** Gọi proxy EVNSPC, log URL/status/lỗi. Không gọi thẳng cskh.evnspc.vn từ client. */
async function fetchEvnspcJson<T>(url: string, timeoutMs = PROXY_TIMEOUT_MS): Promise<T> {
  if (!Env.evnspcProxyUrl) {
    const error = new EvnspcRequestError('unconfigured', 'Chưa cấu hình máy chủ EVNSPC', { url });
    logEvnspc('warn', 'unconfigured', { url, kind: error.kind });
    throw error;
  }
  if (/cskh\.evnspc\.vn/i.test(url)) {
    const error = new EvnspcRequestError('cors', 'Không gọi trực tiếp cổng EVNSPC từ client', { url });
    logEvnspc('warn', 'blocked-direct-evnspc', { url, kind: error.kind });
    throw error;
  }

  logEvnspc('info', 'request', { url });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    let payload: unknown = null;
    let parseFailed = false;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      parseFailed = true;
    }

    logEvnspc(response.ok ? 'info' : 'warn', 'response', {
      url,
      status: response.status,
      parseFailed,
    });

    if (parseFailed || payload == null) {
      throw new EvnspcRequestError('parse', 'Máy chủ EVNSPC trả dữ liệu không đọc được', {
        url,
        status: response.status,
      });
    }
    if (!response.ok) {
      const serverMessage =
        payload && typeof payload === 'object' && 'error' in payload
          ? String((payload as { error?: string }).error)
          : `HTTP ${response.status}`;
      throw new EvnspcRequestError('http', `Máy chủ EVNSPC lỗi: ${serverMessage}`, {
        url,
        status: response.status,
      });
    }
    return payload as T;
  } catch (error) {
    const classified = error instanceof EvnspcRequestError ? error : classifyFetchFailure(error, url);
    logEvnspc('warn', classified.kind, {
      url,
      status: classified.status,
      kind: classified.kind,
      raw: error instanceof Error ? error.message : String(error),
      userMessage: classified.message,
    });
    throw classified;
  } finally {
    clearTimeout(timer);
  }
}

function joinProxy(path: string, params?: Record<string, string>): string {
  const base = proxyBase();
  const search = params ? new URLSearchParams(params).toString() : '';
  const url = `${base}${path}`;
  if (!search) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${search}`;
}

function mockOutagesForWeek(now = new Date()): OutageSlot[] {
  const week = getCurrentWeekDays(now);
  const tue = week[1]?.isoDate ?? toIsoDate(now);
  const thu = week[3]?.isoDate ?? toIsoDate(now);
  const fri = week[4]?.isoDate ?? toIsoDate(now);
  const sat = week[5]?.isoDate ?? toIsoDate(now);

  return [
    {
      id: 'mock-tb-1',
      ward: 'Phường Tịnh Biên',
      area: 'Khóm Xuân Hòa',
      date: fri,
      startTime: '06:00',
      endTime: '07:30',
      reason: 'Bảo trì lưới điện hạ thế',
      companyId: 'pc-an-giang',
      unitId: 'ag-tinh-bien',
      unitName: 'Điện lực Tịnh Biên',
    },
    {
      id: 'mock-tb-2',
      ward: 'Phường Tịnh Biên',
      area: 'Khóm Nhà Bàng',
      date: sat,
      startTime: '08:00',
      endTime: '11:30',
      reason: 'Sửa chữa đường dây trung thế',
      companyId: 'pc-an-giang',
      unitId: 'ag-tinh-bien',
      unitName: 'Điện lực Tịnh Biên',
    },
    {
      id: 'mock-ts-1',
      ward: 'Phường Thới Sơn',
      area: 'Khu vực chợ Thới Sơn',
      date: thu,
      startTime: '07:00',
      endTime: '17:00',
      reason: 'Ngừng cung cấp theo kế hoạch EVNSPC',
      companyId: 'pc-an-giang',
      unitId: 'ag-thoi-son',
      unitName: 'Điện lực Thới Sơn',
    },
    {
      id: 'mock-cd-1',
      ward: 'Phường Châu Đốc',
      area: 'Khóm Châu Phú A',
      date: tue,
      startTime: '13:00',
      endTime: '16:00',
      reason: 'Vệ sinh sứ cách điện',
      companyId: 'pc-an-giang',
      unitId: 'ag-chau-doc',
      unitName: 'Điện lực Châu Đốc',
    },
    {
      id: 'mock-cd-2',
      ward: 'Phường Châu Đốc',
      area: 'Khóm Núi Sam',
      date: fri,
      startTime: '08:00',
      endTime: '12:00',
      reason: 'Đấu nối công trình mới',
      companyId: 'pc-an-giang',
      unitId: 'ag-chau-doc',
      unitName: 'Điện lực Châu Đốc',
    },
  ];
}

function inRange(item: OutageSlot, range: WeekRange): boolean {
  const start = item.startDate ?? item.date;
  const end = item.endDate ?? item.date;
  return start <= range.to && end >= range.from;
}

function dedupeOutages(items: OutageSlot[]): OutageSlot[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function formatUpdatedAt(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}/${mo}`;
}

export function mockSyncState(): OutageSyncState {
  const updatedAt = new Date().toISOString();
  return {
    status: 'mock',
    message: `Cập nhật lúc ${formatUpdatedAt(updatedAt)}`,
    updatedAt,
  };
}

export function liveSyncState(updatedAt: string, recordCount: number): OutageSyncState {
  return {
    status: 'live',
    updatedAt,
    recordCount,
    message: `Cập nhật lúc ${formatUpdatedAt(updatedAt)}`,
  };
}

export function errorSyncState(error: unknown): OutageSyncState {
  return {
    status: 'error',
    message: evnspcUserMessage(error),
    updatedAt: new Date().toISOString(),
  };
}

function mockOrUnconfigured(range: WeekRange): WeeklyOutageResult {
  if (allowMockOutages()) {
    const items = mockOutagesForWeek().filter((item) => inRange(item, range));
    return { items, sync: mockSyncState() };
  }
  return silentEmptyResult();
}

/** Xóa cache EVNSPC trên máy để Trang chủ không giữ mock/lịch cũ sau khi đổi cơ sở. */
export async function invalidateEvnspcCache(): Promise<void> {
  await clearCacheByPrefix('evnspc:');
}

function resolveFacilityKeys(facility: Facility): {
  companyId?: string;
  companyName?: string;
  unitId?: string;
  unitName?: string;
} {
  const seedUnit =
    (facility.unitId ? findSeedUnit(facility.unitId) : undefined) ||
    SEED_POWER_COMPANIES.flatMap((company) => seedUnitsByCompany(company.id)).find((item) =>
      unitKeysMatch(item.name, facility.unitName || facility.ward),
    );
  const companyId = facility.companyId || seedUnit?.companyId;
  const company = companyId ? findSeedCompany(companyId) : undefined;
  return {
    companyId,
    companyName: facility.companyName || company?.name,
    unitId: facility.unitId || seedUnit?.id,
    unitName: facility.unitName || seedUnit?.name,
  };
}

/** Khớp lịch cúp với cơ sở: unitId/code, rồi tên đã chuẩn hóa (bỏ dấu, viết thường). */
export function outageMatchesFacility(outage: OutageSlot, facility: Facility): boolean {
  if (outage.facilityId && outage.facilityId === facility.id) return true;

  const keys = resolveFacilityKeys(facility);
  const outageUnitIds = [outage.unitId, outage.evnspcUnitCode].filter(Boolean);
  const facilityUnitIds = [facility.unitId, keys.unitId].filter(Boolean);
  if (outageUnitIds.some((id) => facilityUnitIds.includes(id))) return true;

  if (unitKeysMatch(outage.unitName, keys.unitName) || unitKeysMatch(outage.unitName, facility.unitName)) {
    return true;
  }
  if (unitKeysMatch(outage.ward, facility.ward) || unitKeysMatch(outage.area, facility.ward)) {
    return true;
  }
  if (facility.ward && normalizeUnitKey(outage.area).includes(normalizeUnitKey(facility.ward))) {
    return true;
  }
  return false;
}

export async function getPowerCompanies(): Promise<PowerCompany[]> {
  const cacheKey = `evnspc:${cacheMode()}:companies`;
  const cached = await readCache<PowerCompany[]>(cacheKey);
  if (cached?.length) return cached;

  if (Env.evnspcProxyUrl) {
    try {
      const payload = await fetchEvnspcJson<PowerCompany[] | EvnspcProxyResponse>(joinProxy('/companies'));
      const companies = Array.isArray(payload) ? payload : payload.companies ?? [];
      if (!companies.length) {
        throw new Error('Proxy EVNSPC không trả danh sách công ty điện lực');
      }
      await writeCache(cacheKey, companies, Env.evnspcCacheTtlMs);
      return companies;
    } catch (error) {
      if (!Env.outagesSnapshotUrl) throw error;
      logEvnspc('warn', 'companies-proxy-failed-using-seed', {
        raw: error instanceof Error ? error.message : String(error),
      });
    }
  }

  await writeCache(cacheKey, SEED_POWER_COMPANIES, Env.evnspcCacheTtlMs);
  return SEED_POWER_COMPANIES;
}

export async function getPowerUnits(companyId: string): Promise<PowerUnit[]> {
  const cacheKey = `evnspc:${cacheMode()}:units:${companyId}`;
  const cached = await readCache<PowerUnit[]>(cacheKey);
  if (cached?.length) return cached;

  if (Env.evnspcProxyUrl) {
    try {
      const company = findSeedCompany(companyId);
      const payload = await fetchEvnspcJson<PowerUnit[] | EvnspcProxyResponse>(
        joinProxy('/units', {
          companyId,
          company: company?.name ?? companyId,
        }),
      );
      const units = Array.isArray(payload) ? payload : payload.units ?? [];
      if (!units.length) {
        throw new Error('Proxy EVNSPC không trả danh sách điện lực');
      }
      await writeCache(cacheKey, units, Env.evnspcCacheTtlMs);
      return units;
    } catch (error) {
      if (!Env.outagesSnapshotUrl) throw error;
      logEvnspc('warn', 'units-proxy-failed-using-seed', {
        raw: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const seed = seedUnitsByCompany(companyId);
  await writeCache(cacheKey, seed, Env.evnspcCacheTtlMs);
  return seed;
}

export async function fetchOutagesByUnit(
  companyId: string,
  unitId: string,
  weekRange: WeekRange,
  names?: { companyName?: string; unitName?: string },
  force = false,
): Promise<OutageSlot[]> {
  const cacheKey = `evnspc:${cacheMode()}:unit:${companyId}:${unitId}:${weekRange.from}:${weekRange.to}`;
  if (!force) {
    const cached = await readCache<OutageSlot[]>(cacheKey);
    if (cached) return cached;
  }

  if (Env.outagesSnapshotUrl) {
    try {
      const loaded = await loadOutageSnapshot(force);
      const company = names?.companyName || findSeedCompany(companyId)?.name || companyId;
      const unit = names?.unitName || findSeedUnit(unitId)?.name || unitId;
      const items = filterSnapshotItems(loaded.snapshot.items, weekRange, company, unit);
      await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
      return items;
    } catch (error) {
      const stale = await readStaleOutageItems(cacheKey);
      if (stale) return stale;
      if (!Env.evnspcProxyUrl) throw error;
      logEvnspc('warn', 'unit-snapshot-failed-using-proxy', {
        raw: error instanceof Error ? error.message : String(error),
      });
    }
  }

  if (Env.evnspcProxyUrl) {
    try {
      const company = findSeedCompany(companyId);
      const unit = findSeedUnit(unitId);
      const payload = await fetchEvnspcJson<EvnspcProxyResponse | OutageSlot[]>(
        joinProxy('/outages', {
          companyId,
          unitId,
          company: names?.companyName || company?.name || companyId,
          unit: names?.unitName || unit?.name || unitId,
          from: weekRange.from,
          to: weekRange.to,
        }),
      );
      if (!Array.isArray(payload) && payload.ok === false) {
        throw new Error(payload.error || 'Proxy EVNSPC trả lỗi');
      }
      const items = Array.isArray(payload) ? payload : payload.items ?? [];
      if (!items.length) {
        const stale = await readStaleOutageItems(cacheKey);
        if (stale) return stale;
      }
      await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
      return items;
    } catch (error) {
      const stale = await readStaleOutageItems(cacheKey);
      if (stale) return stale;
      throw error;
    }
  }

  if (!allowMockOutages()) {
    throw new EvnspcRequestError('unconfigured', 'Chưa cấu hình máy chủ EVNSPC');
  }

  const seedUnit = findSeedUnit(unitId);
  const mock = mockOutagesForWeek().filter((item) => {
    if (!inRange(item, weekRange)) return false;
    if (item.unitId === unitId) return true;
    if (seedUnit && (item.ward === seedUnit.ward || unitKeysMatch(item.unitName, seedUnit.name))) return true;
    if (names?.unitName && unitKeysMatch(item.unitName, names.unitName)) return true;
    return false;
  });
  await writeCache(cacheKey, mock, Env.evnspcCacheTtlMs);
  return mock;
}

export async function lookupByCustomerCode(customerCode: string): Promise<CustomerLookupResult> {
  const code = customerCode.trim().toUpperCase();
  const portalUrl = EVNSPC_PORTAL_URL;

  if (!code) {
    return {
      status: 'NEED_CONTACT_UTILITY',
      customerCode: code,
      portalUrl,
      message: 'Vui lòng nhập mã khách hàng trên hóa đơn điện, hoặc liên hệ Điện lực để được hỗ trợ.',
    };
  }

  const cacheKey = `evnspc:${cacheMode()}:customer:${code}`;
  const cached = await readCache<CustomerLookupResult>(cacheKey);
  if (cached) {
    return { ...cached, status: 'CACHED' };
  }

  if (Env.evnspcProxyUrl) {
    try {
      const payload = await fetchEvnspcJson<CustomerProxyResponse>(joinProxy('/customer', { code }));
      if (payload.items?.length || payload.unitId || payload.ward) {
        const result: CustomerLookupResult = {
          status: 'CACHED',
          customerCode: code,
          portalUrl,
          message: 'Đã đồng bộ lịch theo mã khách hàng từ bộ nhớ đệm máy chủ.',
          companyId: payload.companyId,
          unitId: payload.unitId,
          ward: payload.ward,
          outages: payload.items,
        };
        await writeCache(cacheKey, result, Env.evnspcCacheTtlMs);
        return result;
      }
      if (payload.status === 'NEED_CONTACT_UTILITY') {
        return {
          status: 'NEED_CONTACT_UTILITY',
          customerCode: code,
          portalUrl,
          message:
            payload.message ??
            'Không xác thực được mã khách hàng. Hãy liên hệ Điện lực hoặc xác thực chính chủ trên cổng CSKH EVNSPC.',
        };
      }
    } catch (error) {
      throw error instanceof Error ? error : new Error(evnspcUserMessage(error));
    }
  }

  return {
    status: 'SUPPORTED_VIA_PORTAL',
    customerCode: code,
    portalUrl,
    message:
      'Tra cứu/đồng bộ theo Mã khách hàng có thể cần liên hệ Điện lực hoặc xác thực chính chủ trên cổng CSKH EVNSPC.',
  };
}

export async function getOutages(params: {
  ward?: string;
  from: string;
  to: string;
}): Promise<OutageSlot[]> {
  const cacheKey = `evnspc:${cacheMode()}:${params.ward ?? 'all'}:${params.from}:${params.to}`;
  const cached = await readCache<OutageSlot[]>(cacheKey);
  if (cached) return cached;

  if (Env.outagesSnapshotUrl) {
    try {
      const loaded = await loadOutageSnapshot();
      const items = filterSnapshotItems(
        loaded.snapshot.items,
        { from: params.from, to: params.to },
        undefined,
        params.ward,
      );
      await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
      return items;
    } catch (error) {
      const stale = await readStaleOutageItems(cacheKey);
      if (stale) return stale;
      if (!Env.evnspcProxyUrl) throw error;
      logEvnspc('warn', 'outages-snapshot-failed-using-proxy', {
        raw: error instanceof Error ? error.message : String(error),
      });
    }
  }

  if (Env.evnspcProxyUrl) {
    try {
      const search: Record<string, string> = {
        from: params.from,
        to: params.to,
      };
      if (params.ward) {
        search.ward = params.ward;
        search.unit = params.ward;
      }
      const payload = await fetchEvnspcJson<EvnspcProxyResponse | OutageSlot[]>(joinProxy('/outages', search));
      const items = Array.isArray(payload) ? payload : payload.items ?? [];
      if (!items.length) {
        const stale = await readStaleOutageItems(cacheKey);
        if (stale) return stale;
      }
      await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
      return items;
    } catch (error) {
      const stale = await readStaleOutageItems(cacheKey);
      if (stale) return stale;
      throw error;
    }
  }

  if (!allowMockOutages()) {
    throw new EvnspcRequestError('unconfigured', 'Chưa cấu hình máy chủ EVNSPC');
  }

  const mock = mockOutagesForWeek().filter((item) => {
    if (item.date < params.from || item.date > params.to) return false;
    if (params.ward && item.ward !== params.ward && !unitKeysMatch(item.ward, params.ward)) return false;
    return true;
  });
  await writeCache(cacheKey, mock, Env.evnspcCacheTtlMs);
  return mock;
}

export async function getWeeklyOutages(ward?: string, now = new Date()): Promise<OutageSlot[]> {
  const week = getCurrentWeekDays(now);
  return getOutages({
    ward,
    from: week[0].isoDate,
    to: week[6].isoDate,
  });
}

/** Lấy lịch tuần cho toàn bộ cơ sở đang theo dõi (theo đơn vị hoặc ward). */
export async function getWeeklyOutagesForFacilities(
  facilities: Facility[],
  now = new Date(),
  force = false,
): Promise<WeeklyOutageResult> {
  const week = getCurrentWeekDays(now);
  const range = { from: week[0].isoDate, to: week[6].isoDate };

  try {
    logEvnspc('info', 'weekly-sync-start', { force, facilities: facilities.length });

    if (!hasLiveOutageSource()) {
      logEvnspc('warn', 'unconfigured-no-proxy-or-snapshot');
      return mockOrUnconfigured(range);
    }

    if (Env.outagesSnapshotUrl) {
      try {
        const loaded = await loadOutageSnapshot(force);
        const items = filterSnapshotForFacilities(loaded.snapshot.items, range, facilities);
        return {
          items,
          sync: liveSyncState(loaded.snapshot.updatedAt, items.length),
        };
      } catch (error) {
        if (!Env.evnspcProxyUrl) throw error;
        logEvnspc('warn', 'weekly-snapshot-failed-using-proxy', {
          raw: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (!facilities.length) {
      const items = await getOutages({ from: range.from, to: range.to });
      return {
        items,
        sync: liveSyncState(new Date().toISOString(), items.length),
      };
    }

    const settled = await Promise.allSettled(
      facilities.map(async (facility) => {
        const keys = resolveFacilityKeys(facility);
        if (keys.companyId && keys.unitId) {
          return fetchOutagesByUnit(
            keys.companyId,
            keys.unitId,
            range,
            { companyName: keys.companyName, unitName: keys.unitName },
            force,
          );
        }
        if (facility.customerCode) {
          const lookup = await lookupByCustomerCode(facility.customerCode);
          if (lookup.outages?.length) return lookup.outages.filter((item) => inRange(item, range));
          if (lookup.companyId && lookup.unitId) {
            return fetchOutagesByUnit(lookup.companyId, lookup.unitId, range, undefined, force);
          }
        }
        return getWeeklyOutages(facility.ward, now);
      }),
    );

    const chunks = settled
      .filter((result): result is PromiseFulfilledResult<OutageSlot[]> => result.status === 'fulfilled')
      .map((result) => result.value);
    const firstError = settled.find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined;

    if (!chunks.length && firstError) {
      const stale = await staleSnapshotResult(facilities, range);
      if (stale) return stale;
      if (allowMockOutages()) return mockOrUnconfigured(range);
      logEvnspc('warn', 'weekly-proxy-failed-silent', {
        raw: firstError.reason instanceof Error ? firstError.reason.message : String(firstError.reason),
      });
      return silentEmptyResult();
    }

    const items = dedupeOutages(chunks.flat()).filter((item) => inRange(item, range));
    return {
      items,
      sync: liveSyncState(new Date().toISOString(), items.length),
    };
  } catch (error) {
    const stale = await staleSnapshotResult(facilities, range);
    if (stale) return stale;
    if (!hasLiveOutageSource()) {
      logEvnspc('warn', 'unconfigured-no-proxy-or-snapshot');
      return mockOrUnconfigured(range);
    }
    if (allowMockOutages()) {
      logEvnspc('warn', 'live-source-failed-using-mock', {
        raw: error instanceof Error ? error.message : String(error),
      });
      return mockOrUnconfigured(range);
    }
    logEvnspc('warn', 'live-source-failed-silent', {
      raw: error instanceof Error ? error.message : String(error),
    });
    return silentEmptyResult();
  }
}

export function buildFacilityOverview(
  facilities: Facility[],
  outages: OutageSlot[],
  todayIso: string,
  _sync?: OutageSyncState,
): FacilityOverview[] {
  return facilities.map((facility) => {
    const related = outages
      .filter((item) => outageMatchesFacility(item, facility))
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const todayOutage = related.find((item) => item.date === todayIso);
    const upcoming = related.find((item) => item.date > todayIso);
    if (todayOutage) {
      const timeRange =
        todayOutage.startTime && todayOutage.endTime
          ? ` · ${todayOutage.startTime} - ${todayOutage.endTime}`
          : '';
      return {
        ...facility,
        status: 'outage',
        statusLabel: `Hôm nay cúp${timeRange}`,
      };
    }
    if (upcoming) {
      const [, month, day] = upcoming.date.split('-');
      const timeRange =
        upcoming.startTime && upcoming.endTime ? ` | ${upcoming.startTime} - ${upcoming.endTime}` : '';
      return {
        ...facility,
        status: 'upcoming',
        statusLabel: `Sắp tới · ${day}/${month}${timeRange}`,
      };
    }
    return {
      ...facility,
      status: 'normal',
      statusLabel: 'Bình thường',
    };
  });
}

export function searchOutagesByKeyword(outages: OutageSlot[], keyword: string): OutageSlot[] {
  const q = keyword.trim().toLowerCase();
  if (!q) return outages;
  const nq = normalizeUnitKey(keyword);
  return outages.filter(
    (item) =>
      item.ward.toLowerCase().includes(q) ||
      item.area.toLowerCase().includes(q) ||
      (item.reason ?? '').toLowerCase().includes(q) ||
      (item.unitName ?? '').toLowerCase().includes(q) ||
      normalizeUnitKey(item.ward).includes(nq) ||
      normalizeUnitKey(item.area).includes(nq) ||
      normalizeUnitKey(item.unitName).includes(nq),
  );
}

/** Bổ sung company/unit cho cơ sở cũ lưu theo phường/xã hoặc tên điện lực. */
export function hydrateFacilityUnit(facility: Facility): Facility {
  if (facility.companyId && facility.unitId && facility.unitName && facility.companyName) {
    return facility;
  }
  const units = SEED_POWER_COMPANIES.flatMap((company) => seedUnitsByCompany(company.id));
  const unit =
    (facility.unitId ? findSeedUnit(facility.unitId) : undefined) ||
    units.find((item) => item.ward === facility.ward) ||
    units.find((item) => unitKeysMatch(item.name, facility.unitName || facility.ward));
  if (!unit) return facility;
  const company = findSeedCompany(unit.companyId);
  return {
    ...facility,
    companyId: facility.companyId ?? unit.companyId,
    companyName: facility.companyName ?? company?.name,
    unitId: facility.unitId ?? unit.id,
    unitName: facility.unitName ?? unit.name,
    lookupMode: facility.lookupMode ?? 'unit',
    city: facility.city ?? unit.city,
    coords: facility.coords ?? unit.coords,
  };
}

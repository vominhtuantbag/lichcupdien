/**
 * Adapter lịch ngừng/giảm cung cấp điện EVNSPC.
 *
 * Nguồn tham chiếu: https://cskh.evnspc.vn/TraCuu/LichNgungGiamCungCapDien
 * App/trình duyệt không scrape trực tiếp (CORS, HTML động). Khi có
 * `EXPO_PUBLIC_EVNSPC_PROXY_URL`, mọi lịch tuần lấy từ backend proxy.
 * Proxy lỗi → ném lỗi thật, không im lặng thay bằng mock.
 * Chỉ khi chưa cấu hình proxy mới dùng seed + dữ liệu mẫu, và UI phải ghi rõ fallback.
 *
 *   GET {base}/companies
 *   GET {base}/units?companyId=&company=
 *   GET {base}/outages?companyId=&unitId=&company=&unit=&from=&to=
 *   GET {base}/customer?code=
 */
import { Env } from '@/config/env';
import {
  EVNSPC_PORTAL_URL,
  SEED_POWER_COMPANIES,
  findSeedCompany,
  findSeedUnit,
  seedUnitsByCompany,
} from '@/config/powerCompanies';
import { clearCacheByPrefix, readCache, writeCache } from '@/services/cache';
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
  if (Env.evnspcProxyUrl) return 'live';
  return Env.useMockOutages ? 'mock' : 'seed';
}

function allowMockOutages(): boolean {
  return Env.useMockOutages;
}

function logEvnspc(level: 'info' | 'warn', message: string, extra?: Record<string, unknown>) {
  const payload = {
    proxy: Env.evnspcProxyUrl || '(trống)',
    mock: Env.useMockOutages,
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
  if (!Env.evnspcProxyUrl) return 'Chưa cấu hình máy chủ EVNSPC';
  return classifyFetchFailure(error, proxyBase()).message;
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
  return {
    status: 'mock',
    message: 'Đang dùng lịch mẫu (dev) vì chưa kết nối máy chủ EVNSPC',
    updatedAt: new Date().toISOString(),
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

function unconfiguredSyncState(): OutageSyncState {
  return {
    status: 'error',
    message: 'Chưa cấu hình máy chủ EVNSPC',
    updatedAt: new Date().toISOString(),
  };
}

function mockOrUnconfigured(range: WeekRange): WeeklyOutageResult {
  if (allowMockOutages()) {
    const items = mockOutagesForWeek().filter((item) => inRange(item, range));
    return { items, sync: mockSyncState() };
  }
  return { items: [], sync: unconfiguredSyncState() };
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
    const payload = await fetchEvnspcJson<PowerCompany[] | EvnspcProxyResponse>(joinProxy('/companies'));
    const companies = Array.isArray(payload) ? payload : payload.companies ?? [];
    if (!companies.length) {
      throw new Error('Proxy EVNSPC không trả danh sách công ty điện lực');
    }
    await writeCache(cacheKey, companies, Env.evnspcCacheTtlMs);
    return companies;
  }

  await writeCache(cacheKey, SEED_POWER_COMPANIES, Env.evnspcCacheTtlMs);
  return SEED_POWER_COMPANIES;
}

export async function getPowerUnits(companyId: string): Promise<PowerUnit[]> {
  const cacheKey = `evnspc:${cacheMode()}:units:${companyId}`;
  const cached = await readCache<PowerUnit[]>(cacheKey);
  if (cached?.length) return cached;

  if (Env.evnspcProxyUrl) {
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

  if (Env.evnspcProxyUrl) {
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
    await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
    return items;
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

  if (Env.evnspcProxyUrl) {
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
    await writeCache(cacheKey, items, Env.evnspcCacheTtlMs);
    return items;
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
    if (!Env.evnspcProxyUrl) {
      return mockOrUnconfigured(range);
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
      if (allowMockOutages()) return mockOrUnconfigured(range);
      return { items: [], sync: errorSyncState(firstError.reason) };
    }

    const items = dedupeOutages(chunks.flat()).filter((item) => inRange(item, range));
    if (firstError) {
      return {
        items,
        sync: {
          ...liveSyncState(new Date().toISOString(), items.length),
          message: `Cập nhật lúc ${formatUpdatedAt(new Date().toISOString())} · một số đơn vị lỗi`,
        },
      };
    }
    return {
      items,
      sync: liveSyncState(new Date().toISOString(), items.length),
    };
  } catch (error) {
    if (allowMockOutages() && !Env.evnspcProxyUrl) return mockOrUnconfigured(range);
    if (allowMockOutages()) {
      logEvnspc('warn', 'proxy-failed-using-mock', {
        raw: error instanceof Error ? error.message : String(error),
      });
      return mockOrUnconfigured(range);
    }
    return { items: [], sync: errorSyncState(error) };
  }
}

export function buildFacilityOverview(
  facilities: Facility[],
  outages: OutageSlot[],
  todayIso: string,
  sync?: OutageSyncState,
): FacilityOverview[] {
  return facilities.map((facility) => {
    if (sync?.status === 'error') {
      return {
        ...facility,
        status: 'unknown',
        statusLabel: sync.message || 'Chưa kết nối máy chủ EVNSPC',
      };
    }
    const related = outages.filter((item) => outageMatchesFacility(item, facility));
    const todayOutage = related.find((item) => item.date === todayIso);
    const upcoming = related.find((item) => item.date >= todayIso);
    if (todayOutage) {
      return {
        ...facility,
        status: 'outage',
        statusLabel: `Cúp ${todayOutage.startTime} - ${todayOutage.endTime}`,
      };
    }
    if (upcoming) {
      const [, month, day] = upcoming.date.split('-');
      return {
        ...facility,
        status: 'outage',
        statusLabel: `Cúp ${day}/${month} | ${upcoming.startTime} - ${upcoming.endTime}`,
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

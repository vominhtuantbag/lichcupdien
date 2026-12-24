/**
 * Scraper cổng CSKH EVNSPC.
 * Trang HTML + AJAX nội bộ: GetDanhMucDienLuc, GetThongTinLichNgungGiamCungCapDien.
 * App Expo không gọi trực tiếp được vì CORS / session / HTML động.
 */
import { COMPANIES, findCompany, resolveUnitCode, wardFromUnitName } from './catalog.mjs';

const BASE = 'https://www.cskh.evnspc.vn';
const PAGE = `${BASE}/TraCuu/LichNgungGiamCungCapDien`;
/** UA trình duyệt — cổng EVNSPC hiện từ chối User-Agent quá ngắn. */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';

function decodeHtml(html) {
  return String(html ?? '')
    .replace(/&#x([0-9A-Fa-f]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function evnspcGet(path) {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      'User-Agent': UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      'X-Requested-With': 'XMLHttpRequest',
      Referer: PAGE,
    },
  });
  if (!response.ok) {
    throw Object.assign(new Error(`EVNSPC ${path} HTTP ${response.status}`), { status: 502 });
  }
  const html = await response.text();
  if (/This page can't be displayed/i.test(html) || /<title>Error<\/title>/i.test(html)) {
    throw Object.assign(new Error(`EVNSPC từ chối yêu cầu ${path}`), { status: 502 });
  }
  return html;
}

function isoToVn(iso) {
  const [y, m, d] = String(iso).split('-');
  return `${d}-${m}-${y}`;
}

function vnToIso(vn) {
  const [d, m, y] = String(vn).split('/');
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function parseTimeRange(text) {
  const match = String(text).match(
    /(\d{1,2}:\d{2})(?::\d{2})?\s*ngày\s*(\d{1,2}\/\d{1,2}\/\d{4}).*?(\d{1,2}:\d{2})(?::\d{2})?\s*ngày\s*(\d{1,2}\/\d{1,2}\/\d{4})/i,
  );
  if (!match) return null;
  return {
    startTime: match[1].padStart(5, '0'),
    startDate: vnToIso(match[2]),
    endTime: match[3].padStart(5, '0'),
    endDate: vnToIso(match[4]),
    timeRange: `Từ ${match[1]} ngày ${match[2]} đến ${match[3]} ngày ${match[4]}`,
  };
}

function eachDate(fromIso, toIso) {
  const dates = [];
  const cursor = new Date(`${fromIso}T00:00:00`);
  const end = new Date(`${toIso}T00:00:00`);
  while (cursor <= end) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function guessWard(area, fallback) {
  const match = String(area).match(/(?:phường|xã|đặc khu)\s+([^,.(]+)/i);
  if (match) {
    const prefix = /xã/i.test(match[0]) ? 'Xã' : /đặc khu/i.test(match[0]) ? 'Đặc khu' : 'Phường';
    return `${prefix} ${match[1].trim()}`;
  }
  return fallback;
}

export function parseOutageHtml(html, meta) {
  const decodedSource = String(html ?? '');
  const entries = [...decodedSource.matchAll(/<div class="entry">([\s\S]*?)<\/div>/gi)];
  const items = [];

  entries.forEach((entry, index) => {
    const block = entry[1];
    const flat = decodeHtml(block);
    const area = (
      decodeHtml((block.match(/<span class="where">([\s\S]*?)<\/span>/i) || [])[1] || '') ||
      (flat.match(/KHU VỰC:\s*(.+?)(?:THỜI GIAN:|$)/i) || [])[1] ||
      ''
    ).replace(/^KHU VỰC:\s*/i, '');
    const timeText = flat;
    const reason = (
      decodeHtml((block.match(/<span class="cause">([\s\S]*)$/i) || [])[1] || '') ||
      (flat.match(/LÝ DO NGỪNG CUNG CẤP ĐIỆN:\s*(.+)$/i) || [])[1] ||
      ''
    ).replace(/^LÝ DO NGỪNG CUNG CẤP ĐIỆN:\s*/i, '');
    const range = parseTimeRange(timeText);
    if (!area || !range) return;

    const days = eachDate(range.startDate, range.endDate);
    days.forEach((date) => {
      items.push({
        id: `${meta.unitCode}-${date}-${index}`,
        ward: guessWard(area, meta.ward),
        area,
        date,
        startTime: date === range.startDate ? range.startTime : '00:00',
        endTime: date === range.endDate ? range.endTime : '23:59',
        startDate: range.startDate,
        endDate: range.endDate,
        timeRange: range.timeRange,
        reason,
        companyId: meta.companyId,
        companyName: meta.companyName,
        unitId: meta.unitId,
        unitName: meta.unitName,
        evnspcCompanyCode: meta.companyCode,
        evnspcUnitCode: meta.unitCode,
      });
    });
  });

  return items;
}

export async function fetchCompanies() {
  return COMPANIES.map(({ id, name, city, code }) => ({ id, name, city, code }));
}

export async function fetchUnits(companyQuery) {
  const company = findCompany(companyQuery);
  if (!company) {
    throw Object.assign(new Error(`Không nhận diện được công ty điện lực: ${companyQuery}`), { status: 400 });
  }
  const html = await evnspcGet(`/TraCuu/GetDanhMucDienLuc?pMA_DVICTREN=${encodeURIComponent(company.code)}`);
  const units = [...html.matchAll(/option value="([^"]+)">([^<]+)/g)].map((match) => {
    const code = match[1].trim();
    const name = decodeHtml(match[2]).trim();
    return {
      id: code,
      code,
      companyId: company.id,
      companyCode: company.code,
      name,
      ward: wardFromUnitName(name),
      city: company.city,
    };
  });
  if (!units.length) {
    throw Object.assign(new Error(`EVNSPC không trả danh sách điện lực cho ${company.name}`), { status: 502 });
  }
  return { company, units };
}

export async function fetchOutages({ company, unit, from, to }) {
  if (!company || !unit) {
    throw Object.assign(new Error('Thiếu tham số company/unit'), { status: 400 });
  }
  if (!from || !to) {
    throw Object.assign(new Error('Thiếu tham số from/to (YYYY-MM-DD)'), { status: 400 });
  }

  const { company: resolvedCompany, units } = await fetchUnits(company);
  const unitCode = resolveUnitCode(unit, units);
  if (!unitCode) {
    throw Object.assign(new Error(`Không nhận diện được điện lực: ${unit}`), { status: 404 });
  }
  const resolvedUnit = units.find((item) => item.code === unitCode) || {
    id: unitCode,
    code: unitCode,
    name: unit,
    ward: wardFromUnitName(unit),
  };

  const html = await evnspcGet(
    `/TraCuu/GetThongTinLichNgungGiamCungCapDien?madvi=${encodeURIComponent(unitCode)}&tuNgay=${isoToVn(from)}&denNgay=${isoToVn(to)}&ChucNang=MaDonVi`,
  );
  const items = parseOutageHtml(html, {
    companyId: resolvedCompany.id,
    companyName: resolvedCompany.name,
    companyCode: resolvedCompany.code,
    unitId: resolvedUnit.id,
    unitName: resolvedUnit.name,
    unitCode,
    ward: resolvedUnit.ward,
  }).filter((item) => item.date >= from && item.date <= to);

  return {
    company: resolvedCompany,
    unit: resolvedUnit,
    from,
    to,
    count: items.length,
    items,
    source: 'evnspc',
    fetchedAt: new Date().toISOString(),
  };
}

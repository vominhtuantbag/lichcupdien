/**
 * Tạo snapshot lịch cúp EVNSPC cho GitHub (nhánh data / Release).
 * Không ghi file nếu không có bản ghi hợp lệ.
 *
 *   node server/evnspc-proxy/snapshot.mjs --out outages-latest.json
 */
import { writeFile } from 'node:fs/promises';
import { fetchCompanies, fetchOutages, fetchUnits } from './scrape.mjs';

function argValue(flag, fallback) {
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1];
  return fallback;
}

function bangkokIsoDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function shiftIso(iso, days) {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidItem(item) {
  if (!item || typeof item !== 'object') return false;
  const date = String(item.date || '');
  const hasCompany = Boolean(item.companyId || item.companyName || item.evnspcCompanyCode);
  const hasUnit = Boolean(item.unitId || item.unitName || item.evnspcUnitCode || item.ward);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && hasCompany && hasUnit && Boolean(item.startTime && item.endTime);
}

async function buildSnapshot() {
  const today = bangkokIsoDate();
  const from = shiftIso(today, -6);
  const to = shiftIso(today, 7);
  const companies = await fetchCompanies();
  const items = [];
  const errors = [];

  for (const company of companies) {
    let units = [];
    try {
      const payload = await fetchUnits(company.id);
      units = payload.units ?? [];
    } catch (error) {
      errors.push(`${company.name}: ${error.message}`);
      continue;
    }

    for (const unit of units) {
      try {
        const payload = await fetchOutages({
          company: company.id,
          unit: unit.code || unit.id,
          from,
          to,
        });
        for (const item of payload.items ?? []) {
          if (isValidItem(item)) items.push(item);
        }
      } catch (error) {
        errors.push(`${company.name} / ${unit.name}: ${error.message}`);
      }
      await sleep(150);
    }
  }

  const seen = new Set();
  const unique = items.filter((item) => {
    const key = item.id || `${item.unitId}|${item.date}|${item.startTime}|${item.area}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    ok: true,
    source: 'github-snapshot',
    updatedAt: new Date().toISOString(),
    from,
    to,
    count: unique.length,
    items: unique,
    errors: errors.slice(0, 40),
  };
}

const outPath = argValue('--out', 'outages-latest.json');
const snapshot = await buildSnapshot();

if (!snapshot.count) {
  console.error('[snapshot] Không có bản ghi hợp lệ, không ghi file.');
  if (snapshot.errors.length) console.error(snapshot.errors.join('\n'));
  process.exit(1);
}

await writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`[snapshot] ${snapshot.count} bản ghi → ${outPath} (${snapshot.from} → ${snapshot.to})`);
if (snapshot.errors.length) {
  console.warn(`[snapshot] ${snapshot.errors.length} đơn vị lỗi, vẫn ghi vì còn dữ liệu hợp lệ.`);
}

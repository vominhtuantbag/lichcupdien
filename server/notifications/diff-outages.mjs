/**
 * So sánh snapshot lịch cúp mới với bản cũ theo company + unit.
 * Ghi lịch mới / đổi giờ vào outage-alerts-queue.json, bỏ qua dedupeKey đã có.
 *
 *   node server/notifications/diff-outages.mjs --prev old.json --next new.json --queue queue.json --out queue.json
 */
import fs from 'node:fs';
import path from 'node:path';

function argValue(flag, fallback = '') {
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1];
  return fallback;
}

function readJson(filePath, fallback) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, 'utf8');
  if (!raw.trim()) return fallback;
  return JSON.parse(raw);
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function itemsOf(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.items)) return [];
  return snapshot.items.filter((item) => item && item.date && (item.unitName || item.unitId || item.ward));
}

function companyOf(item) {
  return String(item.companyName || item.companyId || item.evnspcCompanyCode || '').trim();
}

function unitOf(item) {
  return String(item.unitName || item.unitId || item.ward || '').trim();
}

function slotKey(item) {
  return [companyOf(item), unitOf(item), item.date, item.area || '', item.startTime || '', item.endTime || ''].join('|');
}

function dayKey(item) {
  return [companyOf(item), unitOf(item), item.date, item.area || ''].join('|');
}

function dedupeKey(item) {
  return [companyOf(item), unitOf(item), item.date, item.startTime || '', item.endTime || ''].join('|');
}

function nowPlus7() {
  return new Date().toISOString();
}

function parseQueue(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
    return { updatedAt: nowPlus7(), items: [] };
  }
  return {
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : nowPlus7(),
    items: payload.items.filter((item) => item && typeof item.dedupeKey === 'string'),
  };
}

function toAlert(item, changeType) {
  const unit = unitOf(item);
  return {
    id: `outage-alert-${dedupeKey(item).replace(/[^a-zA-Z0-9]+/g, '-')}`,
    dedupeKey: dedupeKey(item),
    company: companyOf(item),
    unit,
    targetUnits: unit ? [unit] : [],
    date: item.date,
    startTime: item.startTime || '',
    endTime: item.endTime || '',
    area: item.area || item.ward || '',
    changeType,
    status: 'queued',
    createdAt: nowPlus7(),
  };
}

function main() {
  const prevPath = argValue('--prev');
  const nextPath = argValue('--next');
  const queuePath = argValue('--queue');
  const outPath = argValue('--out', queuePath || 'outage-alerts-queue.json');

  const nextItems = itemsOf(readJson(nextPath, null));
  if (!nextItems.length) {
    console.error('Snapshot mới không có bản ghi, không ghi hàng đợi.');
    process.exit(1);
  }

  const queue = parseQueue(readJson(queuePath, null));
  const known = new Set(queue.items.map((item) => item.dedupeKey));
  const prevItems = itemsOf(readJson(prevPath, null));

  if (!prevItems.length) {
    writeJson(outPath, { updatedAt: nowPlus7(), items: queue.items });
    console.log('Chưa có snapshot cũ, giữ hàng đợi hiện tại để tránh báo toàn bộ lịch lần đầu.');
    return;
  }

  const prevSlots = new Set(prevItems.map(slotKey));
  const prevDays = new Map();
  for (const item of prevItems) {
    const key = dayKey(item);
    const list = prevDays.get(key) || [];
    list.push(item);
    prevDays.set(key, list);
  }

  let added = 0;
  for (const item of nextItems) {
    if (prevSlots.has(slotKey(item))) continue;
    const previousSameDay = prevDays.get(dayKey(item)) || [];
    const changeType = previousSameDay.length ? 'changed' : 'new';
    const alert = toAlert(item, changeType);
    if (known.has(alert.dedupeKey)) continue;
    queue.items.push(alert);
    known.add(alert.dedupeKey);
    added += 1;
  }

  queue.updatedAt = nowPlus7();
  writeJson(outPath, queue);
  console.log(`Hàng đợi cảnh báo cúp: thêm ${added} mục, tổng ${queue.items.length}.`);
}

main();

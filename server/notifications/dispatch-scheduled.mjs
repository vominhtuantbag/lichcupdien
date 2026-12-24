/**
 * Cron 06:00 / 19:00 giờ Việt Nam:
 * - outage: gom lịch cúp trong ngày theo targetUnits
 * - weather: dự báo ngày mai, cảnh báo nếu >= 36°C hoặc <= 20°C
 * Hợp nhất vào notifications-latest.json, giữ tin thủ công đã sent/sentAt.
 *
 *   node server/notifications/dispatch-scheduled.mjs --mode auto|outage|weather --data-dir ./data
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOT_THRESHOLD_C = 36;
const COLD_THRESHOLD_C = 20;
const ROOT = path.dirname(fileURLToPath(import.meta.url));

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
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function vnParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value || '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
  };
}

function shiftIso(iso, days) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function plus7Stamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+07:00`;
}

function slug(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseLatest(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
    return { ok: true, source: 'github-snapshot', updatedAt: plus7Stamp(), count: 0, items: [] };
  }
  return {
    ok: true,
    source: 'github-snapshot',
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : plus7Stamp(),
    count: payload.items.length,
    items: payload.items.filter((item) => item && typeof item.id === 'string'),
  };
}

function parseQueue(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
    return { updatedAt: plus7Stamp(), items: [] };
  }
  return payload;
}

function unitOf(item) {
  return String(item.unitName || item.unit || item.ward || '').trim();
}

function resolveMode(requested) {
  if (requested === 'outage' || requested === 'weather') return requested;
  const hour = vnParts().hour;
  if (hour === 6) return 'outage';
  if (hour === 19) return 'weather';
  return 'both';
}

function toFeedItem({ id, title, body, targetUnits, deepLink, channel, extra = {} }) {
  const sentAt = plus7Stamp();
  return {
    id,
    title,
    body,
    targetUnits,
    audience: 'all',
    priority: channel === 'outage' ? 'urgent' : 'normal',
    scheduledAt: sentAt,
    deepLink,
    status: 'sent',
    sentAt,
    channel,
    ...extra,
  };
}

function buildOutageAlerts(dataDir, today) {
  const snapshot = readJson(path.join(dataDir, 'outages-latest.json'), null);
  const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
  const todayItems = items.filter((item) => item && item.date === today);
  const groups = new Map();

  for (const item of todayItems) {
    const unit = unitOf(item);
    if (!unit) continue;
    const list = groups.get(unit) || [];
    list.push(item);
    groups.set(unit, list);
  }

  const alerts = [];
  for (const [unit, slots] of groups) {
    const ranges = slots
      .map((slot) => `${slot.startTime || ''} - ${slot.endTime || ''}`.trim())
      .filter(Boolean);
    const uniqueRanges = [...new Set(ranges)];
    alerts.push(
      toFeedItem({
        id: `auto-outage-${slug(unit)}-${today}`,
        title: `Hôm nay cúp điện · ${unit}`,
        body: uniqueRanges.length
          ? `${unit} có lịch ngừng cung cấp điện: ${uniqueRanges.join(', ')}.`
          : `${unit} có lịch ngừng cung cấp điện trong ngày.`,
        targetUnits: [unit],
        deepLink: '/search',
        channel: 'outage',
        extra: { date: today },
      }),
    );
  }
  return alerts;
}

async function fetchTomorrowTemps(area, tomorrow) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${area.latitude}&longitude=${area.longitude}` +
    `&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&forecast_days=3`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status} (${area.unit})`);
  const payload = await response.json();
  const dates = payload?.daily?.time ?? [];
  const index = dates.indexOf(tomorrow);
  if (index < 0) return null;
  const tempMax = payload.daily.temperature_2m_max?.[index];
  const tempMin = payload.daily.temperature_2m_min?.[index];
  if (!Number.isFinite(tempMax) || !Number.isFinite(tempMin)) return null;
  return { tempMax, tempMin };
}

async function buildWeatherAlerts(tomorrow) {
  const areas = readJson(path.join(ROOT, 'areas.json'), []);
  const alerts = [];
  for (const area of areas) {
    try {
      const temps = await fetchTomorrowTemps(area, tomorrow);
      if (!temps) continue;
      const hot = temps.tempMax >= HOT_THRESHOLD_C;
      const cold = temps.tempMin <= COLD_THRESHOLD_C;
      if (!hot && !cold) continue;
      const kind = hot && cold ? 'hot-cold' : hot ? 'hot' : 'cold';
      const bits = [];
      if (hot) bits.push(`cao nhất ${temps.tempMax}°C (>= ${HOT_THRESHOLD_C}°C)`);
      if (cold) bits.push(`thấp nhất ${temps.tempMin}°C (<= ${COLD_THRESHOLD_C}°C)`);
      alerts.push(
        toFeedItem({
          id: `auto-weather-${slug(area.unit)}-${tomorrow}-${kind}`,
          title: hot ? `Ngày mai nắng nóng · ${area.unit}` : `Ngày mai trời lạnh · ${area.unit}`,
          body: `${area.unit}: ${bits.join(', ')}.`,
          targetUnits: [area.unit],
          deepLink: '/weather-detail',
          channel: 'weather',
          extra: { date: tomorrow, tempMax: temps.tempMax, tempMin: temps.tempMin },
        }),
      );
    } catch (error) {
      console.warn(error instanceof Error ? error.message : error);
    }
  }
  return alerts;
}

async function loadSupabaseTokens() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return [];
  const response = await fetch(`${url}/rest/v1/push_tokens?select=token,units,channels,hot_threshold,cold_threshold`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    console.warn(`Supabase đọc token lỗi HTTP ${response.status}`);
    return [];
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows.filter((row) => row && typeof row.token === 'string') : [];
}

function tokenWantsAlert(row, alert) {
  const channels = row.channels && typeof row.channels === 'object' ? row.channels : {};
  if (alert.channel && channels[alert.channel] === false) return false;
  const units = Array.isArray(row.units) ? row.units : [];
  if (alert.targetUnits?.length && units.length) {
    const matched = alert.targetUnits.some((target) =>
      units.some((unit) => String(unit).toLowerCase().includes(String(target).toLowerCase()) || String(target).toLowerCase().includes(String(unit).toLowerCase())),
    );
    if (!matched) return false;
  }
  if (alert.channel === 'weather') {
    const hot = Number(row.hot_threshold);
    const cold = Number(row.cold_threshold);
    const hotLimit = Number.isFinite(hot) ? hot : HOT_THRESHOLD_C;
    const coldLimit = Number.isFinite(cold) ? cold : COLD_THRESHOLD_C;
    const tempMax = Number(alert.tempMax);
    const tempMin = Number(alert.tempMin);
    const hitHot = Number.isFinite(tempMax) && tempMax >= hotLimit;
    const hitCold = Number.isFinite(tempMin) && tempMin <= coldLimit;
    if (!hitHot && !hitCold) return false;
  }
  return true;
}

async function sendExpoPush(alerts) {
  const accessToken = (process.env.EXPO_ACCESS_TOKEN || '').trim();
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!accessToken || !supabaseUrl || !serviceKey) {
    console.log('Bỏ qua Expo Push: thiếu SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY hoặc EXPO_ACCESS_TOKEN.');
    return { skipped: true, sent: 0 };
  }

  const rows = await loadSupabaseTokens();
  if (!rows.length) {
    console.log('Bỏ qua Expo Push: chưa có token trên Supabase.');
    return { skipped: true, sent: 0 };
  }

  const messages = [];
  for (const alert of alerts) {
    for (const row of rows) {
      if (!tokenWantsAlert(row, alert)) continue;
      messages.push({
        to: row.token,
        title: alert.title,
        body: alert.body,
        sound: 'default',
        channelId: alert.channel || 'outage',
        priority: alert.priority === 'urgent' ? 'high' : 'default',
        data: { url: alert.deepLink || '/notifications', id: alert.id },
      });
    }
  }

  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(chunk),
    });
    if (!response.ok) throw new Error(`Expo Push API lỗi HTTP ${response.status}`);
    sent += chunk.length;
  }
  return { skipped: false, sent };
}

function mergeFeed(latest, incoming) {
  const byId = new Map(latest.items.map((item) => [item.id, item]));
  for (const item of incoming) {
    const existing = byId.get(item.id);
    if (existing?.status === 'sent' && existing.sentAt && !String(item.id).startsWith('auto-')) {
      byId.set(item.id, existing);
      continue;
    }
    if (existing?.status === 'sent' && String(item.id).startsWith('auto-')) {
      continue;
    }
    byId.set(item.id, item);
  }
  const items = [...byId.values()].sort((a, b) => Date.parse(b.sentAt || b.scheduledAt || 0) - Date.parse(a.sentAt || a.scheduledAt || 0));
  return {
    ok: true,
    source: 'github-snapshot',
    updatedAt: plus7Stamp(),
    count: items.length,
    items,
  };
}

function markOutageQueueSent(queue, today, sentAt) {
  return {
    updatedAt: sentAt,
    items: (queue.items || []).map((item) =>
      item.date === today && item.status !== 'sent' ? { ...item, status: 'sent', sentAt } : item,
    ),
  };
}

async function main() {
  const dataDir = argValue('--data-dir', '.');
  const mode = resolveMode(argValue('--mode', 'auto'));
  const today = vnParts().date;
  const tomorrow = shiftIso(today, 1);
  const latestPath = path.join(dataDir, 'notifications-latest.json');
  const queuePath = path.join(dataDir, 'outage-alerts-queue.json');
  const latest = parseLatest(readJson(latestPath, null));
  const queue = parseQueue(readJson(queuePath, null));

  const incoming = [];
  if (mode === 'outage' || mode === 'both') {
    incoming.push(...buildOutageAlerts(dataDir, today));
  }
  if (mode === 'weather' || mode === 'both') {
    incoming.push(...(await buildWeatherAlerts(tomorrow)));
  }

  const fresh = incoming.filter((item) => !latest.items.some((existing) => existing.id === item.id && existing.status === 'sent'));
  const nextLatest = mergeFeed(latest, incoming);
  writeJson(latestPath, nextLatest);

  if (mode === 'outage' || mode === 'both') {
    writeJson(queuePath, markOutageQueueSent(queue, today, plus7Stamp()));
  }

  const push = await sendExpoPush(fresh);
  writeJson(path.join(dataDir, 'dispatch-scheduled-result.json'), {
    mode,
    today,
    tomorrow,
    created: fresh.length,
    feed: nextLatest.count,
    push,
  });
  console.log(`dispatch-scheduled mode=${mode} tạo ${fresh.length} tin, feed ${nextLatest.count}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

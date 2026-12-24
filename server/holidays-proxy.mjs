/**
 * Proxy ngày lễ Việt Nam từ Google Calendar Holidays.
 * CORS mở cho Expo Web. Không cần API key: nếu thiếu GOOGLE_CALENDAR_API_KEY
 * thì đọc lịch công khai ICS rồi lọc theo tháng.
 *
 *   GET /health
 *   GET /holidays?year=2026&month=12
 *   GET /?year=2026&month=12
 *
 * Cổng mặc định 8789 (8788 đang dùng cho weather-proxy cũ).
 */
import http from 'node:http';

const PORT = Number(process.env.PORT || process.env.HOLIDAYS_PROXY_PORT || 8789);
const TTL_MS = Number(process.env.HOLIDAYS_PROXY_TTL_MS || 12 * 60 * 60 * 1000);
const API_KEY = String(process.env.GOOGLE_CALENDAR_API_KEY || process.env.EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY || '').trim();
const CALENDAR_IDS = [
  'vi.vietnamese#holiday@group.v.calendar.google.com',
  'en.vietnamese#holiday@group.v.calendar.google.com',
];
const cache = new Map();
let icsCache = { savedAt: 0, events: [] };

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Cache-Control': 'no-store',
  });
  res.end(json);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function monthRange(year, month) {
  const timeMin = `${year}-${pad2(month)}-01T00:00:00+07:00`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const timeMax = `${nextYear}-${pad2(nextMonth)}-01T00:00:00+07:00`;
  return { timeMin, timeMax };
}

function normalize(items) {
  const seen = new Set();
  const list = [];
  for (const item of items) {
    const date = String(item.date || '').slice(0, 10);
    const name = String(item.name || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name) continue;
    const key = `${date}|${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ date, name, source: 'google' });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'vi'));
}

function unfoldIcs(text) {
  return text.replace(/\r?\n[ \t]/g, '');
}

function parseIcs(text) {
  const unfolded = unfoldIcs(text);
  const events = [];
  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const dateRaw = (block.match(/DTSTART;VALUE=DATE:(\d{8})/) || [])[1];
    const summary = (block.match(/SUMMARY:(.*)/) || [])[1];
    if (!dateRaw || !summary) continue;
    events.push({
      date: `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`,
      name: summary.replace(/\\,/g, ',').replace(/\\n/g, ' ').trim(),
    });
  }
  return events;
}

async function fetchGoogleApi(year, month) {
  if (!API_KEY) return null;
  const { timeMin, timeMax } = monthRange(year, month);
  for (const calendarId of CALENDAR_IDS) {
    const url =
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events` +
      `?key=${encodeURIComponent(API_KEY)}` +
      `&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}` +
      `&singleEvents=true&orderBy=startTime`;
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) continue;
    const payload = await response.json();
    const items = [];
    for (const item of payload.items ?? []) {
      const date = item.start?.date || item.start?.dateTime?.slice(0, 10);
      if (!date || !item.summary) continue;
      items.push({ date, name: item.summary });
    }
    if (items.length) return normalize(items);
  }
  return null;
}

async function fetchIcsEvents() {
  if (icsCache.events.length && Date.now() - icsCache.savedAt < TTL_MS) {
    return icsCache.events;
  }
  const calendarId = encodeURIComponent(CALENDAR_IDS[0]);
  const url = `https://calendar.google.com/calendar/ical/${calendarId}/public/basic.ics`;
  const response = await fetch(url, {
    headers: {
      Accept: 'text/calendar, text/plain, */*',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
    },
  });
  if (!response.ok) {
    throw new Error(`Không tải được lịch ICS Google (${response.status})`);
  }
  const text = await response.text();
  const events = parseIcs(text);
  icsCache = { savedAt: Date.now(), events };
  return events;
}

async function fetchIcsMonth(year, month) {
  const prefix = `${year}-${pad2(month)}-`;
  const events = await fetchIcsEvents();
  return normalize(events.filter((item) => item.date.startsWith(prefix)));
}

async function getHolidays(year, month) {
  const key = `${year}-${pad2(month)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.savedAt < TTL_MS) return hit.data;

  let holidays = null;
  let source = 'google-ics';
  try {
    holidays = await fetchGoogleApi(year, month);
    if (holidays?.length) source = 'google-api';
  } catch {
    holidays = null;
  }
  if (!holidays?.length) {
    holidays = await fetchIcsMonth(year, month);
    source = 'google-ics';
  }

  const data = { holidays, source, year, month };
  cache.set(key, { savedAt: Date.now(), data });
  return data;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    send(res, 204, {});
    return;
  }
  if (req.method !== 'GET') {
    send(res, 405, { ok: false, error: 'Chỉ hỗ trợ GET' });
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  try {
    if (url.pathname === '/health') {
      send(res, 200, { ok: true, service: 'holidays-proxy', apiKey: Boolean(API_KEY) });
      return;
    }

    if (url.pathname === '/holidays' || url.pathname === '/') {
      const year = Number(url.searchParams.get('year'));
      const month = Number(url.searchParams.get('month'));
      if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        send(res, 400, { ok: false, error: 'Thiếu hoặc sai tham số year/month' });
        return;
      }
      const payload = await getHolidays(year, month);
      console.log(`[holidays-proxy] ${year}-${pad2(month)}: ${payload.holidays.length} ngày lễ (${payload.source})`);
      send(res, 200, { ok: true, ...payload });
      return;
    }

    send(res, 404, { ok: false, error: `Không có endpoint ${url.pathname}` });
  } catch (error) {
    console.error('[holidays-proxy] error', error);
    send(res, 502, { ok: false, error: error.message || 'Không lấy được ngày lễ Google Calendar' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[holidays-proxy] listening on http://127.0.0.1:${PORT}`);
});

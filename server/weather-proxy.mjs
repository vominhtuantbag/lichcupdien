/**
 * Proxy thời tiết Windy Point Forecast cho thanh Trang chủ.
 * App gọi GET /?lat=&lon= — API key chỉ nằm trên server (WINDY_API_KEY).
 * Cache TTL 30 phút. CORS mở cho Expo Web / Vercel.
 *
 * Nguồn: https://www.windy.com/
 * API: POST https://api.windy.com/api/point-forecast/v2
 *
 * Deploy riêng (Render/Railway/Fly/VPS) với HTTPS. Không chạy trên Vercel static client.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || process.env.WEATHER_PROXY_PORT || 8788);
const WINDY_URL = 'https://api.windy.com/api/point-forecast/v2';
const TTL_MS = Number(process.env.WEATHER_PROXY_TTL_MS || 30 * 60 * 1000);
const cache = new Map();

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadDotEnv();

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function nearestIndex(timestamps) {
  const now = Date.now();
  let best = 0;
  let bestDiff = Number.POSITIVE_INFINITY;
  timestamps.forEach((ts, index) => {
    const diff = Math.abs(Number(ts) - now);
    if (diff < bestDiff) {
      best = index;
      bestDiff = diff;
    }
  });
  return best;
}

function toCelsius(value, unit) {
  if (!Number.isFinite(value)) return null;
  if (String(unit || '').toLowerCase().includes('k') || value > 80) return value - 273.15;
  return value;
}

function cloudCover(payload, index) {
  const layers = ['lclouds-surface', 'mclouds-surface', 'hclouds-surface']
    .map((key) => Number(payload[key]?.[index]))
    .filter((value) => Number.isFinite(value));
  if (!layers.length) return 0;
  const max = Math.max(...layers);
  return max <= 1 ? max * 100 : max;
}

function mapCondition({ ptype, precip, clouds, hour }) {
  if ([1, 3, 7].includes(ptype) || precip > 0.2) {
    return { condition: 'Có mưa', icon: ptype === 3 ? 'storm' : 'rain' };
  }
  if (clouds >= 70) return { condition: 'Nhiều mây', icon: 'cloudy' };
  if (clouds >= 35) return { condition: 'Có mây', icon: 'cloudy' };
  if (hour < 6 || hour >= 18) return { condition: 'Trời quang', icon: 'night' };
  return { condition: 'Trời quang', icon: 'sunny' };
}

async function fetchWindy(lat, lon) {
  const key = String(process.env.WINDY_API_KEY || '').trim();
  if (!key) {
    const error = new Error('Chưa cấu hình WINDY_API_KEY trên proxy thời tiết');
    error.status = 503;
    throw error;
  }

  const response = await fetch(WINDY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      lat,
      lon,
      model: 'gfs',
      parameters: ['temp', 'rh', 'wind', 'precip', 'ptype', 'lclouds', 'mclouds', 'hclouds'],
      levels: ['surface'],
      key,
    }),
  });

  if (!response.ok) {
    const error = new Error(`Windy HTTP ${response.status}`);
    error.status = 502;
    throw error;
  }

  const payload = await response.json();
  const timestamps = payload.ts ?? [];
  if (!timestamps.length) {
    const error = new Error('Windy không trả chuỗi thời gian');
    error.status = 502;
    throw error;
  }

  const index = nearestIndex(timestamps);
  const tempC = toCelsius(Number(payload['temp-surface']?.[index]), payload.units?.['temp-surface']);
  if (tempC == null) {
    const error = new Error('Windy không trả nhiệt độ');
    error.status = 502;
    throw error;
  }

  const u = Number(payload['wind_u-surface']?.[index] ?? 0);
  const v = Number(payload['wind_v-surface']?.[index] ?? 0);
  const windKmh = Math.round(Math.sqrt(u * u + v * v) * 3.6);
  const humidity = Math.round(Number(payload['rh-surface']?.[index] ?? 0));
  const ptype = Number(payload['ptype-surface']?.[index] ?? 0);
  const precip = Number(payload['past3hprecip-surface']?.[index] ?? 0);
  const clouds = cloudCover(payload, index);
  const hour = new Date(Number(timestamps[index])).getHours();
  const mapped = mapCondition({ ptype, precip, clouds, hour });

  return {
    temperatureC: Math.round(tempC),
    condition: mapped.condition,
    icon: mapped.icon,
    humidity: Number.isFinite(humidity) ? humidity : undefined,
    windKmh: Number.isFinite(windKmh) ? windKmh : undefined,
    source: 'windy',
    updatedAt: new Date().toISOString(),
    label: `${Math.round(tempC)}°C · ${mapped.condition}`,
  };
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
  if (url.pathname === '/health') {
    send(res, 200, { ok: true, service: 'weather-proxy', hasKey: Boolean(process.env.WINDY_API_KEY) });
    return;
  }

  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    send(res, 400, { ok: false, error: 'Thiếu lat/lon' });
    return;
  }

  const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.savedAt < TTL_MS) {
    send(res, 200, { ok: true, ...hit.data, cached: true });
    return;
  }

  try {
    const data = await fetchWindy(lat, lon);
    cache.set(cacheKey, { savedAt: Date.now(), data });
    console.log(`[weather-proxy] ${lat},${lon} → ${data.label}`);
    send(res, 200, { ok: true, ...data });
  } catch (error) {
    const status = error.status || 502;
    console.error('[weather-proxy]', error.message);
    if (hit?.data) {
      send(res, 200, { ok: true, ...hit.data, cached: true, stale: true });
      return;
    }
    send(res, status, { ok: false, error: error.message || 'Không lấy được thời tiết Windy', status });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[weather-proxy] listening on 0.0.0.0:${PORT}`);
});

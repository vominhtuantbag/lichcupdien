/**
 * Backend proxy lịch cúp EVNSPC.
 * Cache TTL 45 phút. CORS mở cho Expo Web.
 *
 *   GET /health
 *   GET /companies
 *   GET /units?companyId=&company=
 *   GET /outages?companyId=&unitId=&company=&unit=&from=&to=
 *   GET /?ward=&from=&to=
 */
import http from 'node:http';
import { fetchCompanies, fetchOutages, fetchUnits } from './scrape.mjs';

const PORT = Number(process.env.PORT || process.env.EVNSPC_PROXY_PORT || 8787);
const TTL_MS = Number(process.env.EVNSPC_PROXY_TTL_MS || 45 * 60 * 1000);
const cache = new Map();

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

function cached(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.savedAt > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function remember(key, data) {
  cache.set(key, { savedAt: Date.now(), data });
  return data;
}

function queryOf(url) {
  return Object.fromEntries(url.searchParams.entries());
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
  const q = queryOf(url);

  try {
    if (url.pathname === '/health') {
      send(res, 200, { ok: true, service: 'evnspc-proxy', ttlMs: TTL_MS });
      return;
    }

    if (url.pathname === '/companies') {
      const key = 'companies';
      const hit = cached(key);
      const companies = hit || remember(key, await fetchCompanies());
      send(res, 200, { ok: true, companies, source: 'evnspc' });
      return;
    }

    if (url.pathname === '/units') {
      const company = q.companyId || q.company || q.companyName;
      const key = `units:${company}`;
      const hit = cached(key);
      const payload = hit || remember(key, await fetchUnits(company));
      send(res, 200, { ok: true, company: payload.company, units: payload.units, source: 'evnspc' });
      return;
    }

    if (url.pathname === '/outages' || url.pathname === '/') {
      const company = q.companyId || q.company || q.companyName || 'Công ty Điện lực An Giang';
      const unit = q.unitId || q.unit || q.unitName || q.ward;
      const from = q.from;
      const to = q.to;
      const key = `outages:${company}:${unit}:${from}:${to}`;
      const hit = cached(key);
      const payload = hit || remember(key, await fetchOutages({ company, unit, from, to }));
      console.log(
        `[evnspc-proxy] ${payload.company?.name} / ${payload.unit?.name}: parsed ${payload.count} records (${from} → ${to})${hit ? ' [cache]' : ''}`,
      );
      send(res, 200, { ok: true, ...payload });
      return;
    }

    if (url.pathname === '/customer') {
      send(res, 200, {
        ok: true,
        status: 'SUPPORTED_VIA_PORTAL',
        message:
          'Tra cứu theo mã khách hàng cần xác thực trên cổng CSKH EVNSPC. Proxy hiện đồng bộ theo đơn vị quản lý.',
      });
      return;
    }

    send(res, 404, { ok: false, error: `Không có endpoint ${url.pathname}` });
  } catch (error) {
    const status = error.status || 502;
    console.error('[evnspc-proxy] error', error);
    send(res, status, {
      ok: false,
      error: error.message || 'Không lấy được lịch cúp từ EVNSPC',
      status,
    });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[evnspc-proxy] listening on http://127.0.0.1:${PORT} (TTL ${Math.round(TTL_MS / 60000)} phút)`);
});

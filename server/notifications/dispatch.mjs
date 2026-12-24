/**
 * Đọc notifications-queue.json, xuất các mục đến giờ gửi sang notifications-latest.json.
 * Đổi status scheduled → sent để không gửi trùng.
 *
 *   node server/notifications/dispatch.mjs --queue queue.json --latest latest.json --out-dir ./out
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
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function isItem(value) {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.body === 'string' &&
    Array.isArray(value.targetUnits) &&
    typeof value.scheduledAt === 'string' &&
    typeof value.status === 'string'
  );
}

function parseQueue(payload) {
  if (Array.isArray(payload)) {
    return { updatedAt: new Date().toISOString(), items: payload.filter(isItem) };
  }
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
    throw new Error('notifications-queue.json không hợp lệ');
  }
  return {
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : new Date().toISOString(),
    items: payload.items.filter(isItem),
  };
}

function parseLatest(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
    return { ok: true, source: 'github-snapshot', updatedAt: new Date().toISOString(), count: 0, items: [] };
  }
  return {
    ok: true,
    source: 'github-snapshot',
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : new Date().toISOString(),
    count: payload.items.length,
    items: payload.items.filter(isItem),
  };
}

function isDue(item, now) {
  const at = Date.parse(item.scheduledAt);
  return Number.isFinite(at) && at <= now;
}

async function sendExpoPush(dueItems) {
  const accessToken = (process.env.EXPO_ACCESS_TOKEN || '').trim();
  const tokens = (process.env.EXPO_PUSH_TOKENS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (!accessToken || !tokens.length) {
    console.log('Bỏ qua Expo Push: thiếu EXPO_ACCESS_TOKEN hoặc danh sách push token.');
    return { skipped: true, sent: 0 };
  }

  const messages = [];
  for (const item of dueItems) {
    for (const token of tokens) {
      messages.push({
        to: token,
        title: item.title,
        body: item.body,
        sound: 'default',
        priority: item.priority === 'urgent' ? 'high' : 'default',
        data: { url: item.deepLink || '/notifications', id: item.id },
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
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(`Expo Push API lỗi HTTP ${response.status}`);
    }
    sent += chunk.length;
    console.log('Expo Push tickets:', JSON.stringify(payload));
  }
  return { skipped: false, sent };
}

async function main() {
  const queuePath = argValue('--queue', 'notifications-queue.json');
  const latestPath = argValue('--latest', 'notifications-latest.json');
  const outDir = argValue('--out-dir', '.');
  const now = Date.now();
  const sentAt = new Date(now).toISOString();

  if (!fs.existsSync(queuePath) || !fs.readFileSync(queuePath, 'utf8').trim()) {
    console.log(`Không thấy ${queuePath}, bỏ qua.`);
    process.exit(0);
  }

  const queue = parseQueue(readJson(queuePath, null));
  const latest = parseLatest(readJson(latestPath, null));
  const due = queue.items.filter((item) => item.status === 'scheduled' && isDue(item, now));

  if (!due.length) {
    console.log('Không có thông báo scheduled đến giờ gửi.');
    writeJson(path.join(outDir, 'dispatch-result.json'), { due: 0, sent: 0 });
    return;
  }

  const sentItems = due.map((item) => ({ ...item, status: 'sent', sentAt }));
  const latestById = new Map(latest.items.map((item) => [item.id, item]));
  for (const item of sentItems) latestById.set(item.id, item);

  const nextLatest = {
    ok: true,
    source: 'github-snapshot',
    updatedAt: sentAt,
    count: latestById.size,
    items: [...latestById.values()].sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt)),
  };

  const dueIds = new Set(due.map((item) => item.id));
  const nextQueue = {
    updatedAt: sentAt,
    items: queue.items.map((item) => (dueIds.has(item.id) ? { ...item, status: 'sent', sentAt } : item)),
  };

  writeJson(path.join(outDir, 'notifications-queue.json'), nextQueue);
  writeJson(path.join(outDir, 'notifications-latest.json'), nextLatest);

  const push = await sendExpoPush(sentItems);
  writeJson(path.join(outDir, 'dispatch-result.json'), {
    due: due.length,
    sent: sentItems.length,
    push,
  });
  console.log(`Đã xuất ${sentItems.length} thông báo sang notifications-latest.json`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

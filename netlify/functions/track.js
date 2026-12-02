/**
 * Netlify Function: приватная статистика HappyHolidays.
 *
 * POST /api/track  {event, page, lang} — счётчик без cookies и без PII.
 * GET  /api/track?stats=1&key=...      — агрегаты за 7 дней (только со STATS_KEY).
 *
 * Хранилище: Netlify Blobs. По IP сохраняется только короткий хеш на сутки
 * (для приблизительных уникальных посетителей), сам IP не пишется.
 */

const STORE = 'happyholidays-stats';
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;
const hits = new Map();
const mem = new Map();
let blobPromise = null;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin'
};

async function store() {
  if (!blobPromise) {
    blobPromise = (async () => {
      try {
        const mod = await import('@netlify/blobs');
        return mod.getStore(STORE);
      } catch (error) {
        return null;
      }
    })();
  }
  return blobPromise;
}

async function get(key) {
  const blob = await store();
  if (blob) {
    try { const raw = await blob.get(key); return raw ? Number(raw) || 0 : 0; } catch (error) { /* memory */ }
  }
  return Number(mem.get(key)) || 0;
}

async function set(key, value) {
  mem.set(key, String(value));
  const blob = await store();
  if (blob) { try { await blob.set(key, String(value)); } catch (error) { /* memory */ } }
}

async function list(prefix) {
  const blob = await store();
  const out = [];
  if (blob) {
    try {
      const res = await blob.list({ prefix });
      for (const item of res.blobs) out.push(item.key);
      return out;
    } catch (error) { /* memory */ }
  }
  for (const key of mem.keys()) if (key.startsWith(prefix)) out.push(key);
  return out;
}

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, reset: now + RATE_WINDOW_MS };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + RATE_WINDOW_MS; }
  entry.count += 1;
  hits.set(ip, entry);
  if (hits.size > 4000) hits.clear();
  return entry.count > RATE_LIMIT;
}

function hash(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function day(offset = 0) {
  const date = new Date(Date.now() - offset * 86400000);
  return date.toISOString().slice(0, 10);
}

function clean(value, max) {
  return String(value || '').replace(/[^a-zA-Z0-9_/-]/g, '').slice(0, max);
}

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

async function stats() {
  const result = { days: [], totals: { views: 0, events: {}, unique: 0 } };
  for (let offset = 6; offset >= 0; offset--) {
    const date = day(offset);
    const keys = await list(`stats:${date}:`);
    const row = { date, views: 0, events: {}, unique: 0 };
    for (const key of keys) {
      const value = await get(key);
      const parts = key.split(':');
      if (parts[2] === 'view') row.views += value;
      else if (parts[2] === 'event') row.events[parts[3]] = value;
      else if (parts[2] === 'uv') row.unique += value;
    }
    result.days.push(row);
    result.totals.views += row.views;
    result.totals.unique += row.unique;
    Object.keys(row.events).forEach((name) => {
      result.totals.events[name] = (result.totals.events[name] || 0) + row.events[name];
    });
  }
  return result;
}

export default async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const url = new URL(request.url);
  if (request.method === 'GET') {
    const key = url.searchParams.get('key');
    if (!process.env.STATS_KEY || key !== process.env.STATS_KEY) return json(403, { error: 'Forbidden' });
    return json(200, await stats());
  }

  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const ip = request.headers.get('x-nf-client-connection-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) return new Response(null, { status: 429, headers: CORS });

  let body;
  try { body = await request.json(); } catch (error) { return json(400, { error: 'Invalid JSON' }); }

  const event = clean(body.event, 32);
  if (!event) return new Response(null, { status: 204, headers: CORS });

  const date = day(0);
  const page = clean(body.page, 80) || '/';
  const seenKey = `stats:${date}:uv:${hash(ip + '|' + date)}`;
  if ((await get(seenKey)) === 0) await set(seenKey, 1);

  if (event === 'view') {
    await set(`stats:${date}:view:${hash(page)}`, (await get(`stats:${date}:view:${hash(page)}`)) + 1);
  } else {
    await set(`stats:${date}:event:${event}`, (await get(`stats:${date}:event:${event}`)) + 1);
  }

  return new Response(null, { status: 204, headers: CORS });
};

export const config = { path: '/api/track' };

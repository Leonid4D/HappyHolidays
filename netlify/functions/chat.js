/**
 * Netlify Function: прокси к DeepSeek API с дневным лимитом.
 *
 * Ключ живёт только в переменной окружения DEEPSEEK_API_KEY на Netlify —
 * в браузер и в репозиторий он не попадает. Функция принимает OpenAI-совместимый
 * запрос (messages, temperature, max_tokens, response_format), добавляет ключ
 * на сервере и возвращает ответ как есть.
 *
 * Лимит: 5 запросов в сутки (UTC) на посетителя. Счётчик — Netlify Blobs,
 * ключ = дата + хеш IP (сам IP не сохраняется). Если Blobs недоступен
 * (локальный запуск), счётчик живёт в памяти процесса.
 *
 * CORS открыт, чтобы статическая GitHub Pages могла обращаться к этой функции.
 */

const API_URL = 'https://api.deepseek.com/chat/completions';
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-flash';
const DAILY_LIMIT = 5;
const MAX_BODY_BYTES = 48 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 9000;
const RATE_LIMIT = 20;          // запросов
const RATE_WINDOW_MS = 60_000;  // в минуту на IP

const hits = new Map();
const memStore = new Map();
let blobStorePromise = null;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'X-HH-Remaining, X-HH-Limit, X-HH-Reset, X-HH-Code',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin'
};

/* ------------------------------------------------------------- хранилище */
async function blobStore() {
  if (!blobStorePromise) {
    blobStorePromise = (async () => {
      try {
        const mod = await import('@netlify/blobs');
        return mod.getStore('happyholidays-usage');
      } catch (error) {
        return null;
      }
    })();
  }
  return blobStorePromise;
}

async function storeGet(key) {
  const blob = await blobStore();
  if (blob) {
    try {
      const raw = await blob.get(key);
      return raw ? Number(raw) || 0 : 0;
    } catch (error) {
      /* падаем в память */
    }
  }
  return Number(memStore.get(key)) || 0;
}

async function storeSet(key, value) {
  const blob = await blobStore();
  memStore.set(key, String(value));
  if (blob) {
    try {
      await blob.set(key, String(value));
    } catch (error) {
      /* память уже обновлена */
    }
  }
}

/* --------------------------------------------------------------- утилиты */
function hashCode(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function nextReset() {
  const now = new Date();
  const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return reset.getTime();
}

function usageKey(ip) {
  return `quota:${dayKey()}:${hashCode(ip)}`;
}

async function readUsage(ip) {
  return storeGet(usageKey(ip));
}

async function bumpUsage(ip, delta) {
  const key = usageKey(ip);
  const current = await storeGet(key);
  const next = Math.max(0, Math.min(DAILY_LIMIT + 1, current + delta));
  await storeSet(key, next);
  return next;
}

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, reset: now + RATE_WINDOW_MS };
  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + RATE_WINDOW_MS;
  }
  entry.count += 1;
  hits.set(ip, entry);
  if (hits.size > 5000) hits.clear();
  return entry.count > RATE_LIMIT;
}

function quotaHeaders(remaining, reset) {
  return {
    'X-HH-Remaining': String(Math.max(0, remaining)),
    'X-HH-Limit': String(DAILY_LIMIT),
    'X-HH-Reset': String(reset)
  };
}

function json(status, payload, extraHeaders) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      ...(extraHeaders || {}),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function clamp(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function looksLikeHappyHolidays(messages) {
  const system = messages.find((message) => message && message.role === 'system');
  if (!system || typeof system.content !== 'string') return false;
  return /HappyHolidays/i.test(system.content);
}

/* ---------------------------------------------------------------- handler */
export default async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const ip = request.headers.get('x-nf-client-connection-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown';

  const reset = nextReset();

  /* Проверка сервера и остатка лимита (не тратит запрос). */
  if (request.method === 'GET') {
    const used = await readUsage(ip);
    return json(200, {
      ok: true,
      service: 'happyholidays',
      model: MODEL,
      limit: DAILY_LIMIT,
      used,
      remaining: Math.max(0, DAILY_LIMIT - used),
      reset
    }, quotaHeaders(DAILY_LIMIT - used, reset));
  }

  if (request.method !== 'POST') {
    return json(405, { error: { message: 'Method not allowed' } });
  }

  if (!process.env.DEEPSEEK_API_KEY) {
    return json(503, { error: { message: 'AI is not configured on this server' } });
  }

  if (rateLimited(ip)) {
    return json(429, { error: { message: 'Too many requests, try again in a minute' } });
  }

  /* Лимит проверяем до обращения к модели. */
  const used = await readUsage(ip);
  if (used >= DAILY_LIMIT) {
    return json(429, {
      error: {
        message: 'Daily AI limit reached',
        code: 'DAILY_LIMIT',
        limit: DAILY_LIMIT,
        remaining: 0,
        reset
      }
    }, { ...quotaHeaders(0, reset), 'X-HH-Code': 'DAILY_LIMIT' });
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json(413, { error: { message: 'Request too large' } });
    body = JSON.parse(raw);
  } catch (error) {
    return json(400, { error: { message: 'Invalid JSON body' } });
  }

  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages || !messages.length || messages.length > MAX_MESSAGES) {
    return json(400, { error: { message: 'Bad messages array' } });
  }

  const cleanMessages = [];
  for (const message of messages) {
    if (!message || typeof message.content !== 'string') {
      return json(400, { error: { message: 'Bad message' } });
    }
    if (message.content.length > MAX_MESSAGE_CHARS) {
      return json(413, { error: { message: 'Message too long' } });
    }
    const role = message.role === 'assistant' ? 'assistant' : message.role === 'system' ? 'system' : 'user';
    cleanMessages.push({ role, content: message.content });
  }

  /* Обслуживаем только сценарии HappyHolidays, а не «бесплатный LLM для всех». */
  if (!looksLikeHappyHolidays(cleanMessages)) {
    return json(403, { error: { message: 'This endpoint serves HappyHolidays only' } });
  }

  const payload = {
    model: MODEL,
    messages: cleanMessages,
    temperature: clamp(body.temperature, 0, 2, 1.05),
    max_tokens: Math.round(clamp(body.max_tokens, 100, 3000, 1800)),
    stream: false
  };
  if (body.response_format && body.response_format.type === 'json_object') {
    payload.response_format = { type: 'json_object' };
  }

  const counted = await bumpUsage(ip, 1);
  const remaining = Math.max(0, DAILY_LIMIT - counted);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 110_000);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    const text = await response.text();

    /* Неудачный вызов модели не должен съедать дневной лимит. */
    if (response.status >= 500 || response.status === 429) {
      const refunded = await bumpUsage(ip, -1);
      return new Response(text, {
        status: response.status,
        headers: {
          ...CORS,
          ...quotaHeaders(Math.max(0, DAILY_LIMIT - refunded), reset),
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
    }

    return new Response(text, {
      status: response.status,
      headers: {
        ...CORS,
        ...quotaHeaders(remaining, reset),
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    clearTimeout(timer);
    await bumpUsage(ip, -1);
    const aborted = error && error.name === 'AbortError';
    const left = Math.max(0, DAILY_LIMIT - (await readUsage(ip)));
    return json(aborted ? 504 : 502, {
      error: { message: aborted ? 'Model timeout' : 'Upstream model unavailable' }
    }, quotaHeaders(left, reset));
  }
};

export const config = {
  path: '/api/chat'
};

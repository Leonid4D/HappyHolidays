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
const DAILY_LIMIT = Math.max(1, Math.min(100, Number(process.env.AI_DAILY_LIMIT) || 5));
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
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

/* Сырое чтение: кэш хранит JSON-строки, а не числа. */
async function storeGetRaw(key) {
  const blob = await blobStore();
  if (blob) {
    try {
      return await blob.get(key);
    } catch (error) {
      /* падаем в память */
    }
  }
  const value = memStore.get(key);
  return value === undefined ? null : String(value);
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

/* ---------------------------------------------------------------- кэш */
function cacheKey(messages) {
  return 'cache:' + hashCode(JSON.stringify(messages));
}

async function readCache(messages) {
  const raw = await storeGetRaw(cacheKey(messages));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.ts || !parsed.text) return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.text;
  } catch (error) {
    return null;
  }
}

async function writeCache(messages, text) {
  try {
    await storeSet(cacheKey(messages), JSON.stringify({ ts: Date.now(), text: text.slice(0, 60000) }));
  } catch (error) { /* кэш не критичен */ }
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

function quotaHeaders(remaining, reset, limit) {
  return {
    'X-HH-Remaining': String(Math.max(0, remaining)),
    'X-HH-Limit': String(limit || DAILY_LIMIT),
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

/* ------------------------------------------------- квоты и приглашения */
const CLIENT_RE = /^[a-z0-9]{8,32}$/;

function cleanClient(value) {
  const client = String(value || '').trim().toLowerCase();
  return CLIENT_RE.test(client) ? client : '';
}

function quotaIdentity(ip, client) {
  return client ? ip + '|' + client : ip;
}

async function readBonus(client) {
  if (!client) return 0;
  const key = hashCode(client);
  const invited = (await storeGet(`bonus:${dayKey()}:invited:${key}`)) ? 1 : 0;
  const invite = (await storeGet(`bonus:${dayKey()}:invite:${key}`)) ? 1 : 0;
  return invited + invite;
}

async function grantBonus(client, kind) {
  if (!client) return;
  const key = `bonus:${dayKey()}:${kind}:${hashCode(client)}`;
  if (!(await storeGet(key))) await storeSet(key, 1);
}

/* Алерт в Telegram, если заданы TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.
   Анти-спам: не чаще одного сообщения в 10 минут, подавленные считаются
   и сообщаются следующим алертом. Возвращает результат для тестового эндпоинта. */
const ALERT_WINDOW_MS = 10 * 60 * 1000;

async function notify(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { delivered: false, reason: 'not-configured' };

  const now = Date.now();
  const last = Number(await storeGet('alert:last')) || 0;
  const suppressed = Number(await storeGet('alert:suppressed')) || 0;

  if (last && now - last < ALERT_WINDOW_MS) {
    await storeSet('alert:suppressed', suppressed + 1);
    return { delivered: false, reason: 'throttled', suppressed: suppressed + 1 };
  }

  await storeSet('alert:last', now);
  await storeSet('alert:suppressed', 0);

  const time = new Date(now).toLocaleString('ru-RU', {
    timeZone: 'Europe/Moscow',
    hour12: false,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
  const body = '🛠 HappyHolidays\n' + text + '\n' + time + ' МСК' +
    (suppressed ? '\n+' + suppressed + ' подавлено за последние 10 минут' : '');

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: body.slice(0, 400), disable_web_page_preview: true })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || (data && data.ok === false)) {
      return { delivered: false, reason: 'telegram-error', status: response.status, error: data && data.description };
    }
    return { delivered: true };
  } catch (error) {
    return { delivered: false, reason: 'network', error: String((error && error.message) || error) };
  }
}

/* ---------------------------------------------------------------- handler */
export default async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const ip = request.headers.get('x-nf-client-connection-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown';
  const url = new URL(request.url);

  const reset = nextReset();

  /* Проверка сервера и остатка лимита (не тратит запрос). */
  if (request.method === 'GET') {
    /* Защищённая проверка алертов: /api/chat?alert=test&key=<STATS_KEY> */
    if (url.searchParams.get('alert') === 'test') {
      if (!process.env.STATS_KEY || url.searchParams.get('key') !== process.env.STATS_KEY) {
        return json(403, { error: 'Forbidden' });
      }
      const result = await notify('Тестовый алерт: мониторинг настроен');
      return json(200, { ok: true, telegram: result });
    }

    const client = cleanClient(url.searchParams.get('cid'));
    const ref = cleanClient(url.searchParams.get('ref'));
    if (ref && ref !== client) {
      await grantBonus(client, 'invited');
      await grantBonus(ref, 'invite');
    }
    const identity = quotaIdentity(ip, client);
    const used = await readUsage(identity);
    const bonus = await readBonus(client);
    const limit = DAILY_LIMIT + bonus;
    return json(200, {
      ok: true,
      service: 'happyholidays',
      model: MODEL,
      limit,
      bonus,
      used,
      remaining: Math.max(0, limit - used),
      reset
    }, quotaHeaders(limit - used, reset, limit));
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

  /* Лимит — на браузер (анонимный id), IP — только запасной ключ.
     Приглашение по ссылке ?ref=… даёт по +1 запросу в сутки обоим. */
  const client = cleanClient(body.client);
  const ref = cleanClient(body.ref);
  if (ref && ref !== client) {
    await grantBonus(client, 'invited');
    await grantBonus(ref, 'invite');
  }
  const identity = quotaIdentity(ip, client);
  const bonus = await readBonus(client);
  const effectiveLimit = DAILY_LIMIT + bonus;

  const wantsJson = !!(body.response_format && body.response_format.type === 'json_object');
  const wantsStream = body.stream === true;

  /* Кэш одинаковых подборок: не тратит ни лимит посетителя, ни деньги. */
  if (!wantsStream && wantsJson) {
    const cached = await readCache(cleanMessages);
    if (cached) {
      const usedCached = await readUsage(identity);
      return new Response(cached, {
        status: 200,
        headers: {
          ...CORS,
          ...quotaHeaders(Math.max(0, effectiveLimit - usedCached), reset, effectiveLimit),
          'Content-Type': 'application/json; charset=utf-8',
          'X-HH-Cache': 'hit',
          'Cache-Control': 'no-store'
        }
      });
    }
  }

  const payload = {
    model: MODEL,
    messages: cleanMessages,
    temperature: clamp(body.temperature, 0, 2, 1.05),
    max_tokens: Math.round(clamp(body.max_tokens, 100, 3000, 1800)),
    stream: wantsStream
  };
  if (wantsJson) payload.response_format = { type: 'json_object' };

  const usedBefore = await readUsage(identity);
  if (usedBefore >= effectiveLimit) {
    return json(429, {
      error: {
        message: 'Daily AI limit reached',
        code: 'DAILY_LIMIT',
        limit: effectiveLimit,
        remaining: 0,
        reset
      }
    }, { ...quotaHeaders(0, reset, effectiveLimit), 'X-HH-Code': 'DAILY_LIMIT' });
  }

  const counted = await bumpUsage(identity, 1);
  const remaining = Math.max(0, effectiveLimit - counted);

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

    /* Неудачный вызов модели не должен съедать дневной лимит. */
    if (!response.ok) {
      const text = await response.text();
      const refunded = await bumpUsage(identity, -1);
      await notify(`HappyHolidays: модель вернула ${response.status} (${client || 'no-client'})`);
      return new Response(text, {
        status: response.status,
        headers: {
          ...CORS,
          ...quotaHeaders(Math.max(0, effectiveLimit - refunded), reset, effectiveLimit),
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
    }

    if (wantsStream) {
      return new Response(response.body, {
        status: 200,
        headers: {
          ...CORS,
          ...quotaHeaders(remaining, reset, effectiveLimit),
          'Content-Type': 'text/event-stream; charset=utf-8',
          'X-HH-Cache': 'miss',
          'Cache-Control': 'no-store',
          'X-Accel-Buffering': 'no'
        }
      });
    }

    const text = await response.text();
    if (wantsJson) await writeCache(cleanMessages, text);

    return new Response(text, {
      status: 200,
      headers: {
        ...CORS,
        ...quotaHeaders(remaining, reset, effectiveLimit),
        'Content-Type': 'application/json; charset=utf-8',
        'X-HH-Cache': 'miss',
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    clearTimeout(timer);
    await bumpUsage(identity, -1);
    const aborted = error && error.name === 'AbortError';
    await notify(`HappyHolidays: ${aborted ? 'таймаут модели' : 'ошибка модели'} (${client || 'no-client'})`);
    const left = Math.max(0, effectiveLimit - (await readUsage(identity)));
    return json(aborted ? 504 : 502, {
      error: { message: aborted ? 'Model timeout' : 'Upstream model unavailable' }
    }, quotaHeaders(left, reset, effectiveLimit));
  }
};

export const config = {
  path: '/api/chat'
};

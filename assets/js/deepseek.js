/* HappyHolidays — клиент ИИ: серверный прокси Netlify (ключ на сервере),
   личный ключ (локальный запуск) или локальная база идей.
   Дневной лимит: 5 запросов в сутки на человека — считает сервер; при прямых
   запросах с личным ключом счётчик ведётся в браузере. */
(function (HH) {
  'use strict';

  var STORE_KEY = 'hh.ai';
  var DIRECT_API = 'https://api.deepseek.com';
  var DAILY_LIMIT = Math.max(1, Number((window.HH_CONFIG || {}).aiDailyLimit) || 5);
  var DEFAULT = { mode: 'auto', key: '', model: 'deepseek-flash', remember: true };
  var memory = null;

  var proxyState = { checked: false, ok: false, reason: '', limit: DAILY_LIMIT, remaining: null, reset: 0 };
  var directQuota = { day: '', used: 0 };

  /* ----------------------------------------------------------- настройки */
  function read() {
    if (memory) return memory;
    var settings = { mode: DEFAULT.mode, key: '', model: DEFAULT.model, remember: DEFAULT.remember };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          settings.mode = parsed.mode === 'demo' ? 'demo' : 'auto';
          settings.model = parsed.model || DEFAULT.model;
          settings.remember = parsed.remember !== false;
          settings.key = settings.remember ? (parsed.key || '') : '';
        }
      }
    } catch (error) { /* приватный режим */ }
    memory = settings;
    return memory;
  }

  function persist(settings) {
    memory = {
      mode: settings.mode === 'demo' ? 'demo' : 'auto',
      key: settings.key || '',
      model: settings.model || DEFAULT.model,
      remember: settings.remember !== false
    };
    try {
      if (memory.remember) {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          mode: memory.mode, key: memory.key, model: memory.model, remember: true
        }));
      } else {
        var raw = localStorage.getItem(STORE_KEY);
        var prev = raw ? JSON.parse(raw) : {};
        prev.mode = memory.mode;
        prev.model = memory.model;
        prev.remember = false;
        delete prev.key;
        localStorage.setItem(STORE_KEY, JSON.stringify(prev));
      }
    } catch (error) { /* ignore */ }
    proxyState.checked = false;
    return memory;
  }

  /* -------------------------------------------------------------- адреса */
  function proxyUrl() {
    var config = window.HH_CONFIG || {};
    if (config.aiProxyUrl) return config.aiProxyUrl;
    var http = location.protocol === 'http:' || location.protocol === 'https:';
    return http ? 'api/chat' : '';
  }

  function httpOk() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  function err(kind, message, extra) {
    var error = new Error(message || kind);
    error.kind = kind;
    if (extra) Object.keys(extra).forEach(function (key) { error[key] = extra[key]; });
    return error;
  }

  /* Анонимный id браузера: лимит считается на человека, а не на общий IP.
     Хранится только в localStorage, сервер видит лишь его хеш. */
  function clientId() {
    try {
      var id = localStorage.getItem('hh.cid');
      if (!id || !/^[a-z0-9]{8,32}$/.test(id)) {
        id = '';
        var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        for (var i = 0; i < 16; i += 1) id += chars.charAt(Math.floor(Math.random() * chars.length));
        localStorage.setItem('hh.cid', id);
      }
      return id;
    } catch (error) {
      return '';
    }
  }

  /* Метка приглашения из ссылки ?ref=… — даёт по +1 запросу в сутки. */
  function refId() {
    try {
      var ref = new URLSearchParams(location.search).get('ref') || '';
      return /^[a-z0-9]{8,32}$/.test(ref) ? ref : '';
    } catch (error) {
      return '';
    }
  }

  /* --------------------------------------------------------------- лимит */
  function todayKey() {
    var now = new Date();
    return now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
  }

  function loadDirectQuota() {
    try {
      var raw = localStorage.getItem('hh.ai.quota');
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.day === todayKey()) {
        directQuota = { day: parsed.day, used: Number(parsed.used) || 0 };
      } else {
        directQuota = { day: todayKey(), used: 0 };
      }
    } catch (error) {
      directQuota = { day: todayKey(), used: 0 };
    }
  }

  function saveDirectQuota() {
    try { localStorage.setItem('hh.ai.quota', JSON.stringify(directQuota)); } catch (error) { /* ignore */ }
  }

  function directRemaining() {
    loadDirectQuota();
    return Math.max(0, DAILY_LIMIT - directQuota.used);
  }

  function consumeDirect() {
    loadDirectQuota();
    if (directQuota.used >= DAILY_LIMIT) {
      throw err('limit', 'daily limit', { reset: 0, remaining: 0 });
    }
    directQuota.used += 1;
    saveDirectQuota();
  }

  function quotaState() {
    var settings = read();
    if (settings.mode === 'demo') {
      return { source: 'demo', limit: DAILY_LIMIT, remaining: DAILY_LIMIT, reset: 0 };
    }
    if (proxyState.checked && proxyState.ok) {
      return { source: 'server', limit: proxyState.limit, remaining: proxyState.remaining, reset: proxyState.reset };
    }
    if (settings.key) {
      return { source: 'key', limit: DAILY_LIMIT, remaining: directRemaining(), reset: 0 };
    }
    return { source: 'demo', limit: DAILY_LIMIT, remaining: DAILY_LIMIT, reset: 0 };
  }

  function emitQuota() {
    try {
      document.dispatchEvent(new CustomEvent('hh:quota-changed', { detail: quotaState() }));
    } catch (error) { /* ignore */ }
  }

  function readQuotaHeaders(response) {
    var remaining = response.headers.get('X-HH-Remaining');
    var limit = response.headers.get('X-HH-Limit');
    var reset = response.headers.get('X-HH-Reset');
    if (remaining !== null) proxyState.remaining = Number(remaining);
    if (limit !== null) proxyState.limit = Number(limit);
    if (reset !== null) proxyState.reset = Number(reset);
    emitQuota();
  }

  /* ------------------------------------------------------------- запросы */
  function fetchJson(url, options, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs || 120000);
    return fetch(url, {
      method: options.method || 'GET',
      headers: options.headers || {},
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    }).then(function (response) {
      return response.text().then(function (text) {
        clearTimeout(timer);
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
        if (!response.ok) {
          var apiMessage = data && data.error && data.error.message;
          var code = data && data.error && data.error.code;
          var kind = response.status === 429 && code === 'DAILY_LIMIT' ? 'limit'
            : response.status === 429 ? 'ratelimit' : 'api';
          var fail = err(kind, apiMessage || ('HTTP ' + response.status), {
            status: response.status,
            reset: reverseQuotaReset(response)
          });
          throw fail;
        }
        if (response.headers.get) readQuotaHeaders(response);
        return data;
      });
    }, function (error) {
      clearTimeout(timer);
      if (error.name === 'AbortError') throw err('timeout', 'timeout');
      throw err('network', error.message || 'network');
    });
  }

  function reverseQuotaReset(response) {
    var reset = response.headers.get ? response.headers.get('X-HH-Reset') : null;
    return reset ? Number(reset) : 0;
  }

  function probeProxy(force) {
    if (proxyState.checked && !force) return Promise.resolve(proxyState);
    var url = proxyUrl();
    if (!url) {
      proxyState = { checked: true, ok: false, reason: 'file', limit: DAILY_LIMIT, remaining: null, reset: 0 };
      return Promise.resolve(proxyState);
    }
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 8000);
    return fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'health=1&cid=' +
      encodeURIComponent(clientId()) + '&ref=' + encodeURIComponent(refId()), {
      method: 'GET',
      signal: controller.signal
    }).then(function (response) {
      clearTimeout(timer);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (data) {
      proxyState = {
        checked: true,
        ok: !!(data && data.ok),
        reason: '',
        limit: Number(data && data.limit) || DAILY_LIMIT,
        remaining: typeof (data && data.remaining) === 'number' ? data.remaining : null,
        reset: Number(data && data.reset) || 0,
        model: (data && data.model) || ''
      };
      emitQuota();
      return proxyState;
    }).catch(function () {
      proxyState = { checked: true, ok: false, reason: 'offline', limit: DAILY_LIMIT, remaining: null, reset: 0 };
      emitQuota();
      return proxyState;
    });
  }

  function modelRequest(messages, options) {
    var settings = read();
    options = options || {};
    var payload = {
      model: settings.model,
      messages: messages,
      temperature: options.temperature || 1.05,
      max_tokens: options.maxTokens || 1800
    };
    if (options.json) payload.response_format = { type: 'json_object' };

    if (settings.mode === 'demo') return Promise.reject(err('demo', 'demo mode'));

    return probeProxy().then(function (state) {
      if (state.ok) {
        return fetchJson(proxyUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: Object.assign({}, payload, { client: clientId(), ref: refId() })
        }, 120000);
      }
      if (settings.key) {
        if (directRemaining() <= 0) {
          throw err('limit', 'daily limit', { remaining: 0, reset: 0 });
        }
        consumeDirect();
        emitQuota();
        return fetchJson(DIRECT_API + '/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + settings.key
          },
          body: payload
        }, 120000);
      }
      throw err('nokey', 'no transport');
    });
  }

  /* -------------------------------------------------------------- парсинг */
  function extractJson(text) {
    if (!text) return null;
    var cleaned = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var start = cleaned.indexOf('{');
    var end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (error) { return null; }
  }

  function contentOf(data) {
    return data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '') : '';
  }

  function arrayOf(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return value.split(/[,;]/).map(function (s) { return s.trim(); }).filter(Boolean);
    return [];
  }

  /* Пост-фильтр ответа модели: военная тематика на 23 февраля и пустые идеи. */
  var BANNED_FEB23 = /защитник|солдат|арми[ияю]|военн|войн|оруж|камуфляж|медал|фронт|побед|боев|спецназ|танк|патрон|стрел|парад|казарм/i;

  function passesFilter(idea, holidayId) {
    if (!idea || !idea.t || !idea.why) return false;
    if (String(idea.t).length > 140 || String(idea.why).length > 700) return false;
    if (holidayId === 'feb23') {
      var text = idea.t + ' ' + idea.why + ' ' + (idea.tip || '');
      if (BANNED_FEB23.test(text)) return false;
    }
    return true;
  }

  function normalizeIdeas(payload, answers, lang, holidayId) {
    var raw = payload && (payload.ideas || payload.gifts || payload.items);
    if (!Array.isArray(raw) || !raw.length) return null;
    var kinds = ['thing', 'experience', 'diy', 'subscription', 'together'];
    var out = [];
    raw.forEach(function (item, index) {
      if (!item || typeof item !== 'object') return;
      var title = item.title || item.t || item.name;
      var why = item.why || item.reason || item.d;
      if (!title || !why) return;
      var kind = String(item.kind || item.type || 'thing').toLowerCase();
      if (kinds.indexOf(kind) < 0) kind = 'thing';
      var idea = {
        id: 'api-' + Date.now() + '-' + index,
        t: String(title),
        why: String(why),
        tip: item.tip ? String(item.tip) : '',
        priceText: item.price ? String(item.price) : '',
        b: typeof answers.budget === 'number' ? answers.budget : 1,
        kind: kind,
        tags: arrayOf(item.tags),
        source: 'api',
        lang: lang
      };
      if (passesFilter(idea, holidayId)) out.push(idea);
    });
    return out.length ? out : null;
  }

  /* -------------------------------------------------------------- промпты */
  function whoLabel(answers, holidayId) {
    var holiday = HH.HOLIDAYS[holidayId];
    var found = (holiday.who || []).filter(function (who) { return who.id === answers.who; })[0];
    return found ? HH.tr(found.label) : '—';
  }

  function interestsLabel(answers) {
    return answers.interests.map(function (tag) { return HH.tr(HH.TAGS[tag]); })
      .concat(answers.customInterest ? [answers.customInterest] : []).join(', ');
  }

  function promptFor(answers, holidayId, lang) {
    var holiday = HH.HOLIDAYS[holidayId];
    var age = HH.AGE_BY_ID[answers.age] ? HH.tr(HH.AGE_BY_ID[answers.age].label) : '—';
    var budget = HH.BUDGET_LABEL(answers.budget);
    var vibes = answers.vibes.map(function (id) { return HH.tr(HH.VIBE_BY_ID[id].label); }).join(', ') || '—';
    var ru = lang === 'ru';
    var feedback = answers.feedback || {};
    var liked = (feedback.likeTags || []).map(function (tag) { return HH.tr(HH.TAGS[tag]); }).filter(Boolean);
    var disliked = (feedback.dislikeTags || []).map(function (tag) { return HH.tr(HH.TAGS[tag]); }).filter(Boolean);
    var feedbackLine = '';
    if (liked.length) feedbackLine += ru ? ' Понравились прошлые идеи про: ' + liked.slice(0, 5).join(', ') + '.' : ' The user liked ideas about: ' + liked.slice(0, 5).join(', ') + '.';
    if (disliked.length) feedbackLine += ru ? ' Не зашли идеи про: ' + disliked.slice(0, 5).join(', ') + ' — не предлагай похожее.' : ' They rejected ideas about: ' + disliked.slice(0, 5).join(', ') + ' — avoid similar ones.';
    var clarify = answers.clarify ? (ru ? ' Уточнение от человека: ' + answers.clarify + '.' : ' Clarification from the person: ' + answers.clarify + '.') : '';
    var system = ru
      ? 'Ты — HappyHolidays, спокойный и конкретный помощник по подбору подарков. Не используй военную и армейскую символику и риторику. Пиши по-русски, коротко и по делу, без эмодзи и без воды. Отвечай только валидным JSON.'
      : 'You are HappyHolidays, a calm, concrete gift-ideas assistant. Never use military or army imagery and rhetoric. Write in English, concretely, no emoji, no filler. Reply with valid JSON only.';
    var user = ru
      ? 'Праздник: ' + HH.tr(holiday.name) + '. Кому: ' + whoLabel(answers, holidayId) +
        (answers.name ? ', имя ' + answers.name : '') + '. Возраст: ' + age +
        '. Увлечения: ' + (interestsLabel(answers) || '—') +
        '. Бюджет: ' + budget + '. Важно: ' + vibes + '. Дополнительно: ' + (answers.notes || '—') +
        '.' + feedbackLine + clarify +
        ' Подбери 6 подарков. Учитывай бюджет и увлечения. Не повторяй банальности вроде сертификата в магазин и носков. Верни JSON: {"intro":"1–2 предложения приветствия с учётом человека","ideas":[{"title":"конкретное название подарка","price":"ориентировочная цена в рублях строкой","kind":"thing|experience|diy|subscription|together","why":"1–2 предложения, почему именно этому человеку","tip":"как персонализировать подарок"}]}'
      : 'Holiday: ' + HH.tr(holiday.name) + '. Recipient: ' + whoLabel(answers, holidayId) +
        (answers.name ? ', name ' + answers.name : '') + '. Age: ' + age +
        '. Interests: ' + (interestsLabel(answers) || '—') +
        '. Budget: ' + budget + '. What matters: ' + vibes + '. Extra notes: ' + (answers.notes || '—') +
        '.' + feedbackLine + clarify +
        ' Suggest 6 gifts. Respect the budget and interests. Avoid clichés like shop vouchers or socks. Return JSON: {"intro":"1–2 sentence greeting that shows you listened","ideas":[{"title":"a concrete gift","price":"rough price in roubles as a string","kind":"thing|experience|diy|subscription|together","why":"1–2 sentences why it fits this person","tip":"how to personalise it"}]}';
    return [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ];
  }

  /* ------------------------------------------------------- стриминг (SSE) */
  function streamRequest(messages, options) {
    var settings = read();
    options = options || {};
    if (settings.mode === 'demo') return Promise.reject(err('demo', 'demo'));
    return probeProxy().then(function (state) {
      if (state.ok) {
        return fetch(proxyUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: settings.model,
            messages: messages,
            temperature: options.temperature || 1.1,
            max_tokens: options.maxTokens || 700,
            stream: true,
            client: clientId(),
            ref: refId()
          })
        });
      }
      if (settings.key) {
        if (directRemaining() <= 0) throw err('limit', 'daily limit', { remaining: 0, reset: 0 });
        consumeDirect();
        emitQuota();
        return fetch(DIRECT_API + '/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + settings.key
          },
          body: JSON.stringify({
            model: settings.model,
            messages: messages,
            temperature: options.temperature || 1.1,
            max_tokens: options.maxTokens || 700,
            stream: true
          })
        });
      }
      throw err('nokey', 'no transport');
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (error) { /* ignore */ }
          var message = (data && data.error && data.error.message) || ('HTTP ' + response.status);
          throw err(response.status === 429 ? 'limit' : 'api', message, { status: response.status });
        });
      }
      return response;
    });
  }

  function consumeSSE(response, onChunk) {
    if (!response.body || !response.body.getReader) {
      return response.text().then(function () { throw err('parse', 'stream unsupported'); });
    }
    var reader = response.body.getReader();
    var decoder = new TextDecoder('utf-8');
    var buffer = '';
    var full = '';

    function pump() {
      return reader.read().then(function (chunk) {
        if (chunk.done) return full;
        buffer += decoder.decode(chunk.value, { stream: true });
        var events = buffer.split('\n\n');
        buffer = events.pop() || '';
        events.forEach(function (event) {
          event.split('\n').forEach(function (line) {
            if (line.indexOf('data:') !== 0) return;
            var data = line.slice(5).trim();
            if (!data || data === '[DONE]') return;
            try {
              var parsed = JSON.parse(data);
              var delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta &&
                parsed.choices[0].delta.content;
              if (delta) {
                full += delta;
                if (onChunk) onChunk(delta);
              }
            } catch (error) { /* пропускаем битый чанк */ }
          });
        });
        return pump();
      });
    }
    return pump();
  }

  /* ---------------------------------------------------------------- API */
  var api = {
    settings: read,
    save: persist,
    quota: quotaState,
    probe: probeProxy,
    clientId: clientId,
    proxyState: function () { return proxyState; },
    limit: DAILY_LIMIT,

    available: function () {
      var settings = read();
      if (settings.mode === 'demo') return false;
      if (proxyState.checked) return proxyState.ok || !!settings.key;
      return !!settings.key || httpOk();
    },

    listModels: function (key) {
      return fetchJson(DIRECT_API + '/models', {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + key }
      }, 30000).then(function (data) {
        var list = (data && data.data) || [];
        return list.map(function (m) { return m.id; }).filter(Boolean);
      });
    },

    ideas: function (answers, holidayId) {
      var lang = HH.lang();
      return modelRequest(promptFor(answers, holidayId, lang), {
        json: true,
        temperature: 1.05,
        maxTokens: 3000
      }).then(function (data) {
        var payload = extractJson(contentOf(data));
        if (!payload) throw err('parse', 'parse');
        var list = normalizeIdeas(payload, answers, lang, holidayId);
        if (!list) throw err('parse', 'parse');
        return { intro: payload.intro ? String(payload.intro) : '', ideas: list, lang: lang };
      });
    },

    /* Один уточняющий вопрос перед подборкой. Стоит один запрос лимита. */
    clarify: function (answers, holidayId) {
      var lang = HH.lang();
      var messages = promptFor(answers, holidayId, lang);
      var ask = lang === 'ru'
        ? 'Контекст уже собран. Задай ОДИН короткий уточняющий вопрос, который заметно повысит точность подарка (например, про образ жизни, что у человека уже есть или формат сюрприза), и предложи ровно 3 коротких варианта ответа. Верни JSON: {"question":"...","options":["...","...","..."]}'
        : 'Context is collected. Ask ONE short clarifying question that noticeably improves the gift (lifestyle, things they already own, or the kind of surprise), and offer exactly 3 short answers. Return JSON: {"question":"...","options":["...","...","..."]}';
      return modelRequest([
        messages[0],
        { role: 'user', content: messages[1].content + '\n\n' + ask }
      ], { json: true, temperature: 0.9, maxTokens: 500 }).then(function (data) {
        var payload = extractJson(contentOf(data));
        if (!payload || !payload.question) throw err('parse', 'parse');
        var options = Array.isArray(payload.options)
          ? payload.options.map(function (option) { return String(option).slice(0, 90); }).filter(Boolean).slice(0, 4)
          : [];
        return { question: String(payload.question).slice(0, 220), options: options };
      });
    },

    /* Одна замена для забракованной идеи. */
    oneIdea: function (answers, holidayId, excludeTitles) {
      var lang = HH.lang();
      var messages = promptFor(answers, holidayId, lang);
      var exclude = (excludeTitles || []).slice(0, 8).join('; ');
      var extra = lang === 'ru'
        ? ' Верни JSON {"idea":{"title":"...","price":"...","kind":"thing|experience|diy|subscription|together","why":"...","tip":"..."}} — ровно одну новую идею, не повторяй: ' + exclude
        : ' Return JSON {"idea":{"title":"...","price":"...","kind":"thing|experience|diy|subscription|together","why":"...","tip":"..."}} — exactly one new idea, do not repeat: ' + exclude;
      return modelRequest([
        messages[0],
        { role: 'user', content: messages[1].content + extra }
      ], { json: true, temperature: 1.1, maxTokens: 900 }).then(function (data) {
        var payload = extractJson(contentOf(data));
        var single = payload && (payload.idea || (Array.isArray(payload.ideas) && payload.ideas[0]));
        if (!single) throw err('parse', 'parse');
        var list = normalizeIdeas({ ideas: [single] }, answers, lang, holidayId);
        if (!list) throw err('parse', 'parse');
        return list[0];
      });
    },

    /* Стриминг ответа на вопрос по идеям: текст появляется по мере генерации. */
    followupStream: function (context, onChunk) {
      var lang = HH.lang();
      var holiday = HH.HOLIDAYS[context.holidayId];
      var ideaLines = context.ideas.map(function (idea) {
        return '- ' + HH.tr(idea.t) + ' (' + (idea.priceText || HH.BUDGET_LABEL(idea.b)) + '): ' + HH.tr(idea.why);
      }).join('\n');
      var system = lang === 'ru'
        ? 'Ты — HappyHolidays, помощник по подаркам. Не используй военную и армейскую символику. Отвечай коротко (2–4 предложения), по делу, без эмодзи. Праздник: ' + HH.tr(holiday.name) + '.'
        : 'You are HappyHolidays, a gift-ideas assistant. Never use military or army imagery. Answer in 2–4 sentences, concretely, no emoji. Holiday: ' + HH.tr(holiday.name) + '.';
      var user = (context.question || '') + '\n\n' +
        (lang === 'ru' ? 'Уже предложенные идеи:\n' : 'Ideas already suggested:\n') + ideaLines;
      return streamRequest([
        { role: 'system', content: system },
        { role: 'user', content: user }
      ], { temperature: 1.1, maxTokens: 700 }).then(function (response) {
        return consumeSSE(response, onChunk);
      });
    },

    followup: function (context) {
      var lang = HH.lang();
      var holiday = HH.HOLIDAYS[context.holidayId];
      var ideaLines = context.ideas.map(function (idea) {
        return '- ' + HH.tr(idea.t) + ' (' + (idea.priceText || HH.BUDGET_LABEL(idea.b)) + '): ' + HH.tr(idea.why);
      }).join('\n');
      var system = lang === 'ru'
        ? 'Ты — HappyHolidays, помощник по подаркам. Не используй военную и армейскую символику. Отвечай коротко (2–4 предложения), по делу, без эмодзи. Праздник: ' + HH.tr(holiday.name) + '.'
        : 'You are HappyHolidays, a gift-ideas assistant. Never use military or army imagery. Answer in 2–4 sentences, concretely, no emoji. Holiday: ' + HH.tr(holiday.name) + '.';
      var user = (context.question || '') + '\n\n' +
        (lang === 'ru' ? 'Уже предложенные идеи:\n' : 'Ideas already suggested:\n') + ideaLines;
      return modelRequest([
        { role: 'system', content: system },
        { role: 'user', content: user }
      ], { temperature: 1.1, maxTokens: 700 }).then(function (data) {
        return String(contentOf(data)).trim() || null;
      });
    }
  };

  HH.ai = api;
})(window.HH);

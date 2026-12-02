import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DEEPSEEK_API_KEY = 'test-key';
process.env.AI_DAILY_LIMIT = '5';

const SYSTEM = { role: 'system', content: 'Ты — HappyHolidays, помощник по подаркам. Отвечай JSON.' };
const USER = { role: 'user', content: 'Подбери 1 подарок, верни {"ideas":[]}' };
const IDEAS_BODY = JSON.stringify({
  choices: [{ message: { content: '{"ideas":[{"title":"Тест","why":"Подходит"}]}' } }]
});

function makeRequest(method, body, ip = '10.0.0.1') {
  return new Request('https://example.test/api/chat', {
    method,
    headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': ip },
    body: body ? JSON.stringify(body) : undefined
  });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

test('функция: здоровье, защита промпта, кэш, лимит и возврат при ошибках', async () => {
  let upstreamCalls = 0;
  globalThis.fetch = async () => {
    upstreamCalls += 1;
    return jsonResponse(JSON.parse(IDEAS_BODY));
  };

  const { default: handler } = await import('../netlify/functions/chat.js');

  const options = await handler(makeRequest('OPTIONS'));
  assert.equal(options.status, 204);

  const health = await handler(makeRequest('GET'));
  assert.equal(health.status, 200);
  const healthBody = await health.json();
  assert.equal(healthBody.limit, 5);
  assert.equal(healthBody.remaining, 5);

  const forbidden = await handler(makeRequest('POST', {
    messages: [{ role: 'system', content: 'You are a general assistant' }, USER]
  }));
  assert.equal(forbidden.status, 403);

  const payload = { messages: [SYSTEM, USER], response_format: { type: 'json_object' }, max_tokens: 200 };

  const first = await handler(makeRequest('POST', payload));
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('x-hh-remaining'), '4');
  assert.equal(first.headers.get('x-hh-cache'), 'miss');
  assert.equal(upstreamCalls, 1);

  const cached = await handler(makeRequest('POST', payload));
  assert.equal(cached.status, 200);
  assert.equal(cached.headers.get('x-hh-cache'), 'hit');
  assert.equal(cached.headers.get('x-hh-remaining'), '4', 'кэш не тратит лимит');
  assert.equal(upstreamCalls, 1, 'кэш не ходит в модель');

  for (let i = 0; i < 4; i += 1) {
    const res = await handler(makeRequest('POST', {
      messages: [SYSTEM, { role: 'user', content: 'запрос ' + i }],
      max_tokens: 150
    }));
    assert.equal(res.status, 200);
  }
  assert.equal(upstreamCalls, 5, 'четыре уникальных запроса ушли в модель');

  globalThis.fetch = async () => new Response(
    'data: {"choices":[{"delta":{"content":"привет"}}]}\n\ndata: [DONE]\n\n',
    { status: 200, headers: { 'content-type': 'text/event-stream' } }
  );
  const stream = await handler(makeRequest('POST', {
    messages: [SYSTEM, { role: 'user', content: 'стрим' }],
    stream: true
  }, '10.9.9.9'));
  assert.equal(stream.status, 200, 'у другого IP свой счётчик');
  assert.ok((stream.headers.get('content-type') || '').startsWith('text/event-stream'));
  assert.equal(stream.headers.get('x-hh-remaining'), '4');
  await stream.text();

  const blocked = await handler(makeRequest('POST', { messages: [SYSTEM, USER] }));
  assert.equal(blocked.status, 429);
  const blockedBody = await blocked.json();
  assert.equal(blockedBody.error.code, 'DAILY_LIMIT');

  globalThis.fetch = async () => new Response('{"error":"boom"}', { status: 500 });
  const { default: fresh } = await import('../netlify/functions/chat.js?failure=1');
  const failed = await fresh(makeRequest('POST', {
    messages: [SYSTEM, { role: 'user', content: 'сбой' }]
  }, '10.5.5.5'));
  assert.equal(failed.status, 500);
  const afterFailure = await fresh(makeRequest('GET', null, '10.5.5.5'));
  const afterBody = await afterFailure.json();
  assert.equal(afterBody.remaining, 5, 'ошибка модели не съедает запрос');
});

test('лимит раздельный для браузеров и бонус за приглашение', async () => {
  globalThis.fetch = async () => jsonResponse(JSON.parse(IDEAS_BODY));
  const { default: fn } = await import('../netlify/functions/chat.js?quota=1');

  const body = { messages: [SYSTEM, { role: 'user', content: 'тест браузеров' }] };

  const first = await fn(makeRequest('POST', { ...body, client: 'clientaaa111' }, '10.7.7.1'));
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('x-hh-remaining'), '4');

  const second = await fn(makeRequest('POST', { ...body, client: 'clientbbb222' }, '10.7.7.1'));
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('x-hh-remaining'), '4', 'другой браузер — свой лимит');

  function healthRequest(query, ip) {
    return new Request('https://example.test/api/chat?' + query, {
      method: 'GET',
      headers: { 'x-nf-client-connection-ip': ip }
    });
  }

  const invite = await fn(healthRequest('health=1&cid=invitedaaa111&ref=ownerbbb222', '10.7.7.3'));
  const inviteBody = await invite.json();
  assert.equal(inviteBody.bonus, 1, 'приглашённый получает бонус');
  assert.equal(inviteBody.limit, 6, 'лимит увеличивается на 1');

  const owner = await fn(healthRequest('health=1&cid=ownerbbb222', '10.7.7.4'));
  const ownerBody = await owner.json();
  assert.equal(ownerBody.bonus, 1, 'пригласивший тоже получает бонус');
});

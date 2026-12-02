import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

const boot = (() => {
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { language: 'ru' },
    document: { documentElement: { lang: 'ru', setAttribute: () => {} } },
    Intl,
    console,
    setTimeout,
    clearTimeout
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of ['assets/js/data.js', 'assets/js/ideas-data.js', 'assets/js/ideas-extra.js', 'assets/js/engine.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return {
    HH: vm.runInContext('window.HH', context),
    IDEAS: vm.runInContext('window.HH_IDEAS', context)
  };
})();

const HH = boot.HH;
const IDEAS = boot.IDEAS;

function answers(overrides = {}) {
  return Object.assign({
    who: 'parent', name: '', age: '51+', interests: ['cooking', 'plants', 'coffee'],
    customInterest: '', budget: 1, vibes: ['useful'], notes: ''
  }, overrides);
}

test('база идей: не меньше 150 двуязычных идей с валидными полями', () => {
  const ideas = IDEAS;
  assert.ok(Array.isArray(ideas), 'HH_IDEAS загружен');
  assert.ok(ideas.length >= 150, `ожидали 150+, получили ${ideas.length}`);
  const kinds = ['thing', 'experience', 'diy', 'subscription', 'together'];
  for (const idea of ideas) {
    assert.ok(idea.t && idea.t.ru && idea.t.en, 'название на двух языках: ' + JSON.stringify(idea.t));
    assert.ok(idea.d && idea.d.ru && idea.d.en, 'описание на двух языках');
    assert.ok(idea.tip && idea.tip.ru && idea.tip.en, 'подсказка на двух языках');
    assert.ok(Array.isArray(idea.h) && idea.h.length, 'праздники заданы');
    assert.ok(kinds.includes(idea.kind), 'kind валиден: ' + idea.kind);
    assert.ok(Number.isInteger(idea.b) && idea.b >= 0 && idea.b <= 3, 'полоса бюджета 0..3');
    assert.ok(Array.isArray(idea.tags), 'теги — массив');
  }
});

test('демо-подбор: шесть уникальных идей в рамках праздника и бюджета', () => {
  const result = HH.demo.draw(answers(), 'newyear', 42);
  assert.equal(result.ideas.length, 6);
  const titles = new Set(result.ideas.map((idea) => idea.t.ru));
  assert.equal(titles.size, 6, 'названия не повторяются');
  for (const idea of result.ideas) {
    assert.ok(idea.b <= 1, 'идея не дороже выбранного бюджета: ' + idea.b);
    assert.ok(idea.why.length > 20, 'есть объяснение');
  }
});

test('демо-подбор уважает увлечения: хотя бы часть идей тематическая', () => {
  const result = HH.demo.draw(answers(), 'newyear', 7);
  const thematic = result.ideas.filter((idea) =>
    idea.tags.some((tag) => ['cooking', 'plants', 'coffee'].includes(tag)));
  assert.ok(thematic.length >= 3, `тематических идей: ${thematic.length}`);
});

test('ребёнку не предлагаются явно взрослые подборки', () => {
  const result = HH.demo.draw(answers({ who: 'child', age: '0-12', budget: 2 }), 'birthday', 3);
  for (const idea of result.ideas) {
    assert.ok(!idea.who || idea.who.includes('child'), 'идея допустима для ребёнка');
  }
});

test('замена одной идеи исключает уже показанные названия', () => {
  const first = HH.demo.draw(answers(), 'newyear', 11);
  const exclude = first.ideas.map((idea) => idea.t.ru);
  const replacement = HH.demo.drawOne(answers(), 'newyear', 12, exclude);
  assert.ok(replacement, 'замена найдена');
  assert.ok(!exclude.includes(replacement.t.ru), 'замена не повторяет названия');
  assert.ok(replacement.why.length > 20, 'у замены есть объяснение');
});

test('подбор стабилен для одного seed и меняется для другого', () => {
  const a = HH.demo.draw(answers(), 'newyear', 5).ideas.map((idea) => idea.t.ru).join('|');
  const b = HH.demo.draw(answers(), 'newyear', 5).ideas.map((idea) => idea.t.ru).join('|');
  const c = HH.demo.draw(answers(), 'newyear', 99).ideas.map((idea) => idea.t.ru).join('|');
  assert.equal(a, b, 'один seed — одна подборка');
  assert.notEqual(a, c, 'другой seed — другая подборка');
});

test('у каждого праздника есть идеи в базе', () => {
  assert.equal(HH.HOLIDAY_ORDER.length, 6, 'шесть праздников в конфиге');
  for (const id of HH.HOLIDAY_ORDER) {
    const count = IDEAS.filter((idea) => idea.h.includes(id)).length;
    assert.ok(count >= 25, 'мало идей для ' + id + ': ' + count);
  }
});
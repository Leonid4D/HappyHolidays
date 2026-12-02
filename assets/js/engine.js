/* HappyHolidays — локальный подбор идей (демо-режим, работает без ключа и сети). */
(function (HH) {
  'use strict';

  /* Стем-словарь: свободный текст пользователя -> теги увлечений. */
  var STEMS = {
    'лыж': 'sport', 'сноуборд': 'sport', 'бег': 'sport', 'йог': 'sport', 'фитнес': 'sport',
    'велосипед': 'sport', 'вело': 'sport', 'плаван': 'sport', 'футбол': 'sport', 'хокке': 'sport',
    'теннис': 'sport', 'скалолаз': 'sport', 'бокс': 'sport',
    'книг': 'books', 'чит': 'books', 'роман': 'books', 'поэз': 'books', 'биограф': 'books',
    'музык': 'music', 'гитар': 'music', 'винил': 'music', 'джаз': 'music', 'плейлист': 'music',
    'наушник': 'music', 'концерт': 'music', 'барабан': 'music', 'пианино': 'music',
    'игр': 'games', 'гейм': 'games', 'консол': 'games', 'плейстейшн': 'games', 'playstation': 'games',
    'стим': 'games', 'компьютерн': 'games',
    'рис': 'art', 'краск': 'art', 'акварел': 'art', 'скетч': 'art', 'творч': 'art', 'керамик': 'art',
    'лепк': 'art', 'глин': 'art',
    'готов': 'cooking', 'кухн': 'cooking', 'рецепт': 'cooking', 'пек': 'cooking', 'выпеч': 'cooking',
    'кондит': 'cooking', 'спец': 'cooking', 'пельмен': 'cooking',
    'поход': 'outdoors', 'туризм': 'outdoors', 'палатк': 'outdoors', 'гор': 'outdoors',
    'природ': 'outdoors', 'кемпинг': 'outdoors', 'термос': 'outdoors', 'гриб': 'outdoors',
    'рыбалк': 'fishing', 'рыбак': 'fishing', 'спиннинг': 'fishing', 'фидер': 'fishing',
    'машин': 'cars', 'авто': 'cars', 'мото': 'cars', 'гараж': 'cars', 'тачк': 'cars', 'шины': 'cars',
    'инструмент': 'diy', 'мастерск': 'diy', 'дрел': 'diy', 'сверл': 'diy', 'ремонт': 'diy',
    'столяр': 'diy', 'верстак': 'diy', 'пил': 'diy',
    'дом': 'home', 'уют': 'home', 'интерьер': 'home', 'свеч': 'home', 'посуд': 'home', 'плед': 'home',
    'космет': 'beauty', 'уход': 'beauty', 'макияж': 'beauty', 'парфюм': 'beauty', 'крем': 'beauty',
    'спа': 'selfcare', 'массаж': 'selfcare', 'релакс': 'selfcare', 'ванн': 'selfcare', 'отдых': 'selfcare',
    'стиль': 'fashion', 'одежд': 'fashion', 'обув': 'fashion', 'сумк': 'fashion', 'украшен': 'fashion',
    'бижутер': 'fashion', 'плать': 'fashion',
    'кофе': 'coffee', 'чай': 'coffee', 'эспрессо': 'coffee', 'капучино': 'coffee', 'бариста': 'coffee',
    'вин': 'wine', 'виски': 'wine', 'коньяк': 'wine', 'пив': 'wine', 'алкогол': 'wine', 'ром': 'wine',
    'путешеств': 'travel', 'поездк': 'travel', 'отел': 'travel', 'билет': 'travel', 'аэропорт': 'travel',
    'фот': 'photo', 'камер': 'photo', 'видео': 'photo', 'снима': 'photo',
    'собак': 'pets', 'кош': 'pets', 'кот': 'pets', 'питом': 'pets', 'пёс': 'pets', 'псин': 'pets',
    'растен': 'plants', 'сад': 'plants', 'цвет': 'plants', 'огород': 'plants', 'дач': 'plants',
    'настол': 'boardgames', 'шахмат': 'boardgames', 'нард': 'boardgames',
    'коллекц': 'collect', 'марк': 'collect', 'фигурк': 'collect', 'монет': 'collect', 'пластинк': 'collect',
    'кино': 'cinema', 'фильм': 'cinema', 'сериал': 'cinema', 'театр': 'cinema',
    'аниме': 'anime', 'гик': 'anime', 'манга': 'anime', 'комикс': 'anime',
    'гаджет': 'tech', 'техник': 'tech', 'смартфон': 'tech', 'ноутбук': 'tech', 'компьютер': 'tech',
    'экологи': 'eco', 'осознан': 'eco', 'без пластик': 'eco',
    'бан': 'selfcare', 'танц': 'music', 'выставк': 'art', 'музе': 'art', 'лекц': 'books',
    'полезн': 'practical', 'быт': 'practical', 'организац': 'practical',
    'coffee': 'coffee', 'tea': 'coffee', 'wine': 'wine', 'music': 'music', 'guitar': 'music',
    'book': 'books', 'reading': 'books', 'game': 'games', 'gaming': 'games', 'cook': 'cooking',
    'baking': 'cooking', 'hik': 'outdoors', 'camp': 'outdoors', 'fish': 'fishing', 'car': 'cars',
    'tool': 'diy', 'workshop': 'diy', 'garden': 'plants', 'plant': 'plants', 'dog': 'pets',
    'cat': 'pets', 'photo': 'photo', 'travel': 'travel', 'yoga': 'sport', 'run': 'sport',
    'ski': 'sport', 'painting': 'art', 'art': 'art', 'film': 'cinema', 'anime': 'anime',
    'board game': 'boardgames', 'tech': 'tech', 'gadget': 'tech', 'eco': 'eco',
    'деликатес': 'gourmet', 'сыр': 'gourmet', 'мяс': 'gourmet', 'шоколад': 'gourmet',
    'hello': 'home', 'scent': 'home', 'candle': 'home'
  };

  function norm(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9\s-]/g, ' ');
  }

  function tagsFromText(text) {
    var n = norm(text);
    var out = {};
    if (!n) return out;
    Object.keys(STEMS).forEach(function (stem) {
      if (n.indexOf(stem) >= 0) {
        var tag = STEMS[stem];
        out[tag] = (out[tag] || 0) + 1;
      }
    });
    return out;
  }

  /* Детерминированный ГПСЧ, чтобы «другие идеи» давали другой, но стабильный результат. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PHRASES = {
    ru: [
      'Вы отметили «{tags}» — здесь это в центре.',
      'Попадает ровно в «{tags}», которые вы выбрали.',
      'Ваш набор увлечений — «{tags}» — учтён.',
      'Собрано вокруг «{tags}»: не универсальный подарок, а его.'
    ],
    en: [
      'You mentioned {tags} — this sits right at the centre of it.',
      'It lands squarely in {tags}, which you picked.',
      'Your interests — {tags} — are taken into account.',
      'Built around {tags}: not a universal gift, but theirs.'
    ]
  };

  function matchedTagLabels(idea, answers) {
    var labels = [];
    answers.interests.forEach(function (tag) {
      if (idea.tags.indexOf(tag) >= 0) labels.push(HH.tr(HH.TAGS[tag]));
    });
    return labels;
  }

  function personalWhy(idea, answers, index) {
    var labels = matchedTagLabels(idea, answers);
    var base = HH.tr(idea.d);
    if (!labels.length) return base;
    var lang = HH.lang();
    var pool = PHRASES[lang] || PHRASES.ru;
    var phrase = pool[index % pool.length];
    var list = labels.slice(0, 2).join(lang === 'ru' ? ' и ' : ' and ');
    return base + ' ' + phrase.replace('{tags}', list);
  }

  HH.demo = {
    /* Возвращает { ideas: [...] } уже с personal why и tips. */
    draw: function (answers, holidayId, seed) {
      var all = window.HH_IDEAS || [];
      var rand = mulberry32(seed || 1);
      var budget = answers.budget == null ? 1 : answers.budget;
      var customTags = tagsFromText((answers.customInterest || '') + ' ' + (answers.notes || ''));
      var probe = norm(answers.customInterest || '');
      var rows = [];

      all.forEach(function (idea, idx) {
        if (!idea.h || idea.h.indexOf(holidayId) < 0) return;
        var band = typeof idea.b === 'number' ? idea.b : 1;
        if (band > budget) return;
        if (answers.who === 'child' && idea.who && idea.who.indexOf('child') < 0) return;

        var score = 0;
        if (answers.who && idea.who && idea.who.indexOf(answers.who) >= 0) score += 1.9;
        else if (!idea.who) score += 0.4;
        else score -= 1.7; /* идея явно адресована другому получателю */

        var hits = 0;
        answers.interests.forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) hits++;
        });
        score += hits * 4.2;

        Object.keys(customTags).forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) score += 2.8 * customTags[tag];
        });

        if (probe.length > 3) {
          var hay = norm(HH.tr(idea.t) + ' ' + HH.tr(idea.d));
          probe.split(/\s+/).forEach(function (word) {
            if (word.length > 4 && hay.indexOf(word) >= 0) score += 2;
          });
        }

        answers.vibes.forEach(function (vibeId) {
          var vibe = HH.VIBE_BY_ID[vibeId];
          if (vibe && vibe.kinds.indexOf(idea.kind) >= 0) score += 1.2;
        });

        var feedback = answers.feedback || {};
        (feedback.likeTags || []).forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) score += 2.2;
        });
        (feedback.dislikeTags || []).forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) score -= 3.2;
        });
        (feedback.likeKinds || []).forEach(function (kind) {
          if (idea.kind === kind) score += 1.8;
        });

        if (band === budget) score += 0.25;
        score += rand() * 0.7;

        rows.push({ idea: idea, score: score, band: band, idx: idx });
      });

      /* Если подборка пустая — расширяем бюджет на одну полосу. */
      if (rows.length < 8) {
        all.forEach(function (idea) {
          if (!idea.h || idea.h.indexOf(holidayId) < 0) return;
          if (rows.some(function (r) { return r.idea === idea; })) return;
          if (answers.who === 'child' && idea.who && idea.who.indexOf('child') < 0) return;
          rows.push({ idea: idea, score: rand() * 0.6, band: typeof idea.b === 'number' ? idea.b : 1, idx: 0 });
        });
      }

      /* Главное — попадание в увлечения: идеи «мимо» не выигрывают у точных. */
      var wanted = answers.interests.slice();
      Object.keys(customTags).forEach(function (tag) { if (wanted.indexOf(tag) < 0) wanted.push(tag); });
      var relevant = wanted.length
        ? rows.filter(function (row) {
            return row.idea.tags.some(function (tag) { return wanted.indexOf(tag) >= 0; }) || row.score >= 6;
          })
        : rows;
      var base = relevant.length >= 6 ? relevant : rows;
      base.sort(function (a, b) { return b.score - a.score; });

      /* Жадный отбор с диверсификацией по тегам и типам. */
      var picked = [];
      var usedTags = {};
      var usedKinds = {};
      var pool = base.slice(0, Math.max(28, Math.min(60, base.length)));

      while (picked.length < 6 && pool.length) {
        var best = -1;
        var bestAdj = -Infinity;
        for (var i = 0; i < pool.length; i++) {
          var row = pool[i];
          var adj = row.score;
          row.idea.tags.forEach(function (t) { if (usedTags[t]) adj -= 1.1; });
          if (usedKinds[row.idea.kind]) adj -= 0.6;
          if (adj > bestAdj) { bestAdj = adj; best = i; }
        }
        if (best < 0) break;
        var chosen = pool.splice(best, 1)[0];
        picked.push(chosen);
        chosen.idea.tags.forEach(function (t) { usedTags[t] = true; });
        usedKinds[chosen.idea.kind] = true;
      }

      var ideas = picked.map(function (row, index) {
        var idea = row.idea;
        return {
          id: 'demo-' + row.idx + '-' + (idea.t.ru || '').length + '-' + index,
          t: idea.t,
          d: idea.d,
          why: personalWhy(idea, answers, index + (seed || 0)),
          tip: idea.tip,
          b: typeof idea.b === 'number' ? idea.b : 1,
          kind: idea.kind || 'thing',
          tags: idea.tags || [],
          source: 'demo'
        };
      });

      return { ideas: ideas, fallbackBand: ideas.length ? ideas[0].b : budget };
    },

    /* Одна новая идея вместо забракованной: исключает уже показанные названия. */
    drawOne: function (answers, holidayId, seed, exclude) {
      var all = window.HH_IDEAS || [];
      var rand = mulberry32((seed || 1) + 7919);
      var budget = answers.budget == null ? 1 : answers.budget;
      var banned = (exclude || []).map(function (title) { return String(title).toLowerCase(); });
      var rows = [];

      all.forEach(function (idea, idx) {
        if (!idea.h || idea.h.indexOf(holidayId) < 0) return;
        var band = typeof idea.b === 'number' ? idea.b : 1;
        if (band > budget) return;
        if (answers.who === 'child' && idea.who && idea.who.indexOf('child') < 0) return;
        if (banned.indexOf(String(HH.tr(idea.t)).toLowerCase()) >= 0) return;

        var score = 0;
        if (answers.who && idea.who && idea.who.indexOf(answers.who) >= 0) score += 1.9;
        var hits = 0;
        answers.interests.forEach(function (tag) { if (idea.tags.indexOf(tag) >= 0) hits++; });
        score += hits * 4.2;
        answers.vibes.forEach(function (vibeId) {
          var vibe = HH.VIBE_BY_ID[vibeId];
          if (vibe && vibe.kinds.indexOf(idea.kind) >= 0) score += 1.2;
        });

        var feedback = answers.feedback || {};
        (feedback.likeTags || []).forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) score += 2.2;
        });
        (feedback.dislikeTags || []).forEach(function (tag) {
          if (idea.tags.indexOf(tag) >= 0) score -= 3.2;
        });
        (feedback.likeKinds || []).forEach(function (kind) {
          if (idea.kind === kind) score += 1.8;
        });

        score += rand();
        rows.push({ idea: idea, score: score, idx: idx });
      });

      if (!rows.length) return null;
      rows.sort(function (a, b) { return b.score - a.score; });
      var pick = rows[0];
      return {
        id: 'demo-one-' + pick.idx + '-' + Date.now(),
        t: pick.idea.t,
        d: pick.idea.d,
        why: personalWhy(pick.idea, answers, pick.idx),
        tip: pick.idea.tip,
        b: typeof pick.idea.b === 'number' ? pick.idea.b : 1,
        kind: pick.idea.kind || 'thing',
        tags: pick.idea.tags || [],
        source: 'demo'
      };
    }
  };
})(window.HH);

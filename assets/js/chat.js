/* HappyHolidays — движок чата: пять шагов, подборка идей, вопросы по ней.
   Один и тот же код на всех страницах праздников; тема задаётся CSS. */
(function (HH) {
  'use strict';

  var dom = null; /* подхватывается в init: app.js может загрузиться позже */
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var els = {};
  var holiday = null;
  var state = null;

  var QUESTIONS = [
    { key: 'who', text: 'whoQ' },
    { key: 'age', text: 'ageQ' },
    { key: 'interests', text: 'interestsQ', sub: 'interestsHint' },
    { key: 'budget', text: 'budgetQ' },
    { key: 'vibe', text: 'vibeQ', sub: 'vibeHint' }
  ];

  /* --------------------------------------------------------------- утиль */
  function emptyAnswers() {
    return {
      who: null, name: '', age: null, interests: [], customInterest: '',
      budget: null, vibes: [], notes: '', clarify: '', feedback: null
    };
  }

  /* Обратная связь по идеям (лайки/дизлайки) живёт в браузере и влияет
     на следующие подборки: и в демо-движке, и в промпте ИИ. */
  var FEEDBACK_KEY = 'hh.feedback';

  function loadFeedback() {
    var empty = { likeTags: [], dislikeTags: [], likeKinds: [] };
    try {
      var parsed = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || 'null');
      if (!parsed) return empty;
      var clean = function (list, max) {
        return Array.isArray(list) ? list.filter(function (v) { return typeof v === 'string'; }).slice(0, max) : [];
      };
      return {
        likeTags: clean(parsed.likeTags, 10),
        dislikeTags: clean(parsed.dislikeTags, 10),
        likeKinds: clean(parsed.likeKinds, 6)
      };
    } catch (error) {
      return empty;
    }
  }

  function saveFeedback() {
    try { localStorage.setItem(FEEDBACK_KEY, JSON.stringify(state.feedback)); } catch (error) { /* ignore */ }
  }

  function addUnique(list, value, max) {
    if (!value || list.indexOf(value) >= 0) return;
    list.unshift(value);
    if (list.length > max) list.pop();
  }

  function removeValue(list, value) {
    var index = list.indexOf(value);
    if (index >= 0) list.splice(index, 1);
  }

  function whoOption(id) {
    var list = holiday.who || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function ageOption(id) {
    var list = HH.AGES;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function scrollToNode(node) {
    if (!node) return;
    if (reduceMotion) {
      node.scrollIntoView({ block: 'nearest' });
      return;
    }
    var rect = node.getBoundingClientRect();
    var below = rect.bottom > window.innerHeight - 80;
    if (below) node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function isNearBottom() {
    return window.innerHeight + window.scrollY >= document.body.scrollHeight - 260;
  }

  /* ---------------------------------------------------------- сообщения */
  function resolveText(entry) {
    if (entry.fn) return entry.fn();
    return HH.tr(entry.text);
  }

  function messageNode(entry) {
    var wrap = dom.el('div', 'msg msg--' + entry.from);
    if (entry.type === 'ideas') {
      var wide = dom.el('div', 'msg__bubble msg__bubble--wide');
      renderIdeasInto(wide);
      wrap.appendChild(wide);
      return wrap;
    }
    if (entry.type === 'question') wrap.classList.add('msg--question');
    var bubble = dom.el('div', 'msg__bubble');
    var text = resolveText(entry);
    bubble.textContent = text;
    if (entry.sub) {
      bubble.appendChild(dom.el('span', 'msg__sub', { text: HH.tr(entry.sub) }));
    }
    wrap.appendChild(bubble);
    return wrap;
  }

  function appendEntry(entry) {
    var node = messageNode(entry);
    if (entry.type === 'ideas') node.classList.add('msg--ideas');
    els.log.appendChild(node);
    state.nodes.push(node);
    if (isNearBottom()) scrollToNode(node);
    return node;
  }

  function push(entry) {
    state.log.push(entry);
    if (entry.from === 'user' && !state.started) {
      state.started = true;
      track('flow_started');
    }
    return appendEntry(entry);
  }

  /* ------------------------------------------------------------------ трекинг */
  function track(event, extra) {
    try { if (HH.track) HH.track(event, extra); } catch (error) { /* ignore */ }
  }

  /* --------------------------------------------------- действия с идеей */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function icsDate(date) {
    return date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate()) +
      'T' + pad2(date.getHours()) + pad2(date.getMinutes()) + '00';
  }

  function icsEscape(text) {
    return String(text || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  function reminderMoment() {
    var now = new Date();
    if (holiday.date) {
      var event = new Date(now.getFullYear(), holiday.date.month - 1, holiday.date.day, 10, 0, 0);
      if (event <= now) event.setFullYear(event.getFullYear() + 1);
      return { when: new Date(event.getTime() - 14 * 86400000), label: HH.t('remindDate') };
    }
    var soon = new Date(now.getTime() + 3 * 86400000);
    soon.setHours(10, 0, 0, 0);
    return { when: soon, label: HH.t('remindSoon') };
  }

  function addToCalendar(idea) {
    var moment = reminderMoment();
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//HappyHolidays//RU',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:hh-' + Date.now() + '@happyholidays',
      'DTSTAMP:' + stamp,
      'DTSTART:' + icsDate(moment.when),
      'SUMMARY:' + icsEscape(HH.t('calendarWhat', { title: HH.tr(idea.t) })),
      'DESCRIPTION:' + icsEscape(HH.tr(holiday.name) + ' · ' +
        (idea.priceText || HH.BUDGET_LABEL(idea.b)) + ' · ' + HH.tr(idea.why)),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'happyholidays-reminder.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    HH.toast(HH.t('remindIn', { when: moment.label }));
    track('calendar');
  }

  function shareIdea(idea) {
    var text = HH.t('shareText', { title: HH.tr(idea.t) });
    var ref = HH.ai && HH.ai.clientId ? HH.ai.clientId() : '';
    var base = location.href.split('#')[0].split('?')[0];
    var url = ref ? base + '?ref=' + encodeURIComponent(ref) : base;

    function copyFallback() {
      HH.copy(text + ' ' + url).then(function () {
        HH.toast(HH.t('shareCopied'));
        track('share');
      });
    }

    if (navigator.share) {
      navigator.share({ title: HH.tr(idea.t), text: text, url: url }).then(function () {
        track('share');
      }).catch(function (error) {
        if (error && error.name === 'AbortError') return;
        copyFallback();
      });
      return;
    }
    copyFallback();
  }

  function replaceIdea(index, card, button) {
    if (state.busy) return;
    var quota = HH.ai.quota();
    var useApi = HH.ai.settings().mode !== 'demo' && quota.source !== 'demo' && quota.remaining > 0;
    var current = state.ideas && state.ideas[index];
    var exclude = (state.ideas || []).map(function (idea) { return HH.tr(idea.t); });
    if (button) button.disabled = true;

    /* «Не зашло» — это ещё и сигнал для следующих подборок. */
    if (current) {
      (current.tags || []).forEach(function (tag) { addUnique(state.feedback.dislikeTags, tag, 10); });
      saveFeedback();
    }
    track('idea_disliked', { kind: current ? current.kind : 'unknown' });

    var promise;
    if (useApi) {
      promise = HH.ai.oneIdea(state.answers, holiday.id, exclude);
    } else {
      promise = new Promise(function (resolve) {
        setTimeout(function () {
          resolve(HH.demo.drawOne(state.answers, holiday.id, state.seed + index + 3, exclude));
        }, reduceMotion ? 60 : 420);
      });
    }

    promise.then(function (idea) {
      if (!idea) {
        if (button) button.disabled = false;
        HH.toast(HH.t('noReplacement'));
        return;
      }
      state.ideas[index] = idea;
      var next = ideaCard(idea, index);
      card.replaceWith(next);
      HH.toast(HH.t('replaced'));
      track('idea_replaced');
    }).catch(function () {
      var fallback = HH.demo.drawOne(state.answers, holiday.id, state.seed + index + 11, exclude);
      if (fallback) {
        state.ideas[index] = fallback;
        card.replaceWith(ideaCard(fallback, index));
        HH.toast(HH.t('replaced'));
      } else if (button) {
        button.disabled = false;
        HH.toast(HH.t('noReplacement'));
      }
      track('ai_error', { kind: 'replace' });
    });
  }

  function truncateLogTo(index) {
    while (state.log.length > index) {
      state.log.pop();
      var node = state.nodes.pop();
      if (node && node.parentNode) node.parentNode.removeChild(node);
    }
  }

  /* ------------------------------------------------------------- прогресс */
  function renderProgress() {
    var host = els.progress;
    if (!host) return;
    dom.clear(host);
    var done = state.phase === 'steps' ? state.step : HH.TOTAL_STEPS;
    host.setAttribute('role', 'progressbar');
    host.setAttribute('aria-valuemin', '0');
    host.setAttribute('aria-valuemax', String(HH.TOTAL_STEPS));
    host.setAttribute('aria-valuenow', String(done));
    host.setAttribute('aria-label', HH.t('progressAria'));
    host.classList.toggle('is-complete', state.phase !== 'steps');
    for (var i = 0; i < HH.TOTAL_STEPS; i++) {
      var tick = dom.el('span', 'progress__tick');
      if (i < done) tick.classList.add('is-done');
      if (i === done && state.phase === 'steps') tick.classList.add('is-current');
      tick.setAttribute('aria-hidden', 'true');
      host.appendChild(tick);
    }
    var label = dom.el('span', 'progress__label', {
      text: state.phase === 'steps'
        ? HH.t('stepOf', { n: Math.min(state.step + 1, HH.TOTAL_STEPS), m: HH.TOTAL_STEPS })
        : ''
    });
    host.appendChild(label);
  }

  /* --------------------------------------------------------------- шаги */
  function chips(list, options) {
    var wrap = dom.el('div', 'chips');
    list.forEach(function (item) {
      var btn = dom.el('button', 'chip', { type: 'button' });
      btn.textContent = HH.tr(item.label);
      btn.setAttribute('data-id', item.id);
      if (options.selected && options.selected.indexOf(item.id) >= 0) {
        btn.classList.add('is-on');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.setAttribute('aria-pressed', 'false');
      }
      btn.addEventListener('click', function () { options.onClick(item, btn); });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function field(placeholderKey, value) {
    var wrap = dom.el('label', 'field');
    var input = dom.el('input', 'field__input', {
      type: 'text',
      id: 'field-' + placeholderKey,
      name: placeholderKey,
      'data-i18n-ph': placeholderKey,
      autocomplete: 'off'
    });
    input.placeholder = HH.t(placeholderKey);
    if (value) input.value = value;
    wrap.appendChild(input);
    return { wrap: wrap, input: input };
  }

  function footer(options) {
    var bar = dom.el('div', 'widget__foot');
    var left = dom.el('div', 'widget__left');
    if (options.onBack) {
      var back = dom.el('button', 'linkbtn', { type: 'button', 'aria-label': HH.t('back') });
      back.innerHTML = dom.icon('left') + '<span>' + HH.t('back') + '</span>';
      back.addEventListener('click', options.onBack);
      left.appendChild(back);
    }
    bar.appendChild(left);
    if (options.skip) {
      var skip = dom.el('button', 'linkbtn', { type: 'button', text: HH.t('skip') });
      skip.addEventListener('click', options.skip);
      bar.appendChild(skip);
    }
    if (options.onNext) {
      var next = dom.el('button', 'btn btn--primary', { type: 'button' });
      next.innerHTML = '<span>' + (options.nextLabel || HH.t('next')) + '</span>' + dom.icon('right');
      if (options.disabled) next.disabled = true;
      next.addEventListener('click', options.onNext);
      bar.appendChild(next);
      bar.__next = next;
    }
    return bar;
  }

  function widgetShell(node) {
    var wrap = dom.el('div', 'widget');
    renderProgress();
    wrap.appendChild(node);
    dom.clear(els.step);
    els.step.appendChild(wrap);
    scrollToNode(wrap);
    return wrap;
  }

  function goStep(index) {
    state.step = index;
    state.phase = 'steps';
    renderProgress();
    if (!state.asked[index]) {
      state.asked[index] = true;
      var q = QUESTIONS[index];
      push({ from: 'bot', type: 'question', text: HH.T[q.text], sub: q.sub ? HH.T[q.sub] : null });
    }
    renderWidget();
    if (HH.fx) HH.fx.onStep(index);
  }

  function nextFrom(stepKey, userText) {
    if (userText !== null && userText !== undefined) push({ from: 'user', text: userText });
    if (state.step >= HH.TOTAL_STEPS - 1) {
      maybeClarify();
    } else {
      goStep(state.step + 1);
    }
  }

  /* Уточняющий вопрос от модели: один запрос, только если хватает лимита
     и включён ИИ. Ответ попадает в промпт финальной подборки. */
  function maybeClarify() {
    if (state.clarified) {
      startGeneration();
      return;
    }
    var quota = HH.ai.quota();
    var canApi = HH.ai.settings().mode !== 'demo' && quota.source !== 'demo' && quota.remaining >= 2;
    if (!canApi) {
      startGeneration();
      return;
    }
    state.phase = 'clarify';
    state.busy = true;
    renderProgress();
    dom.clear(els.step);
    var fresh = thinkingNode();
    fresh.label.textContent = HH.t('thinkingApi');
    els.log.appendChild(fresh.node);
    scrollToNode(fresh.node);

    HH.ai.clarify(state.answers, holiday.id).then(function (data) {
      if (fresh.node.parentNode) fresh.node.parentNode.removeChild(fresh.node);
      state.busy = false;
      if (!data || !data.question) {
        startGeneration();
        return;
      }
      state.clarifyData = data;
      push({ from: 'bot', type: 'question', text: data.question, sub: HH.T.clarifyLabel });
      renderClarifyWidget();
    }).catch(function (error) {
      if (fresh.node.parentNode) fresh.node.parentNode.removeChild(fresh.node);
      state.busy = false;
      track('ai_error', { kind: (error && error.kind) || 'clarify' });
      startGeneration();
    });
  }

  function renderClarifyWidget() {
    var data = state.clarifyData || { options: [] };
    var wrap = dom.el('div', 'widget');
    var body = dom.el('div', 'widget__body');

    var chipsWrap = dom.el('div', 'chips');
    (data.options || []).forEach(function (option) {
      var chip = dom.el('button', 'chip', { type: 'button' });
      chip.textContent = option;
      chip.addEventListener('click', function () { finish(option); });
      chipsWrap.appendChild(chip);
    });
    if (chipsWrap.children.length) body.appendChild(chipsWrap);

    var custom = field('clarifyOwn', '');
    custom.input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(custom.input.value.trim());
      }
    });
    body.appendChild(custom.wrap);

    var foot = dom.el('div', 'widget__foot');
    var skip = dom.el('button', 'linkbtn', { type: 'button', text: HH.t('clarifySkip') });
    skip.addEventListener('click', function () { finish(''); });
    foot.appendChild(skip);
    var next = dom.el('button', 'btn btn--primary', { type: 'button' });
    next.innerHTML = '<span>' + HH.t('next') + '</span>' + dom.icon('right');
    next.addEventListener('click', function () { finish(custom.input.value.trim()); });
    foot.appendChild(next);
    body.appendChild(foot);
    wrap.appendChild(body);

    renderProgress();
    dom.clear(els.step);
    els.step.appendChild(wrap);
    scrollToNode(wrap);

    function finish(answer) {
      state.answers.clarify = answer || '';
      state.clarified = true;
      if (answer) push({ from: 'user', text: answer });
      else track('clarify_skipped');
      startGeneration();
    }
  }

  function renderWidget() {
    var step = state.step;
    var wrap = widgetShell(dom.el('div', 'widget__body'));

    if (step === 0) {
      var selected = state.answers.who;
      var chipsWrap = chips(holiday.who, {
        selected: selected ? [selected] : [],
        onClick: function (item, btn) {
          state.answers.who = item.id;
          dom.qsa('.chip', chipsWrap).forEach(function (chip) {
            var on = chip.getAttribute('data-id') === item.id;
            chip.classList.toggle('is-on', on);
            chip.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          if (bar.__next) bar.__next.disabled = false;
        }
      });
      wrap.appendChild(chipsWrap);

      var nameField = field('namePlaceholder', state.answers.name);
      nameField.input.addEventListener('input', function () {
        state.answers.name = nameField.input.value.trim();
      });
      nameField.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') { event.preventDefault(); finish(); }
      });
      wrap.appendChild(nameField.wrap);

      var bar = footer({
        disabled: !state.answers.who,
        onNext: finish,
        onBack: step > 0 ? back : null
      });

      function finish() {
        if (!state.answers.who) {
          if (bar.__next) bar.__next.disabled = true;
          return;
        }
        var option = whoOption(state.answers.who);
        nextFrom('who', option ? option.label : null);
      }

      wrap.appendChild(bar);
      return;
    }

    if (step === 1) {
      var ageChips = chips(HH.AGES, {
        selected: state.answers.age ? [state.answers.age] : [],
        onClick: function (item, btn) {
          state.answers.age = item.id;
          dom.qsa('.chip', ageChips).forEach(function (chip) {
            var on = chip.getAttribute('data-id') === item.id;
            chip.classList.toggle('is-on', on);
            chip.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          push({ from: 'user', text: item.label });
          setTimeout(function () { nextFrom('age', null); }, reduceMotion ? 0 : 180);
        }
      });
      wrap.appendChild(ageChips);
      wrap.appendChild(footer({ onBack: back }));
      return;
    }

    if (step === 2) {
      var max = 4;
      var chipWrap = dom.el('div', 'chips');
      HH.TAG_IDS.forEach(function (tagId) {
        var btn = dom.el('button', 'chip chip--small', { type: 'button' });
        btn.textContent = HH.tr(HH.TAGS[tagId]);
        btn.setAttribute('data-id', tagId);
        var on = state.answers.interests.indexOf(tagId) >= 0;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.addEventListener('click', function () {
          var idx = state.answers.interests.indexOf(tagId);
          if (idx >= 0) {
            state.answers.interests.splice(idx, 1);
            btn.classList.remove('is-on');
            btn.setAttribute('aria-pressed', 'false');
          } else {
            if (state.answers.interests.length >= max) {
              HH.toast(HH.t('interestsHint'));
              return;
            }
            state.answers.interests.push(tagId);
            btn.classList.add('is-on');
            btn.setAttribute('aria-pressed', 'true');
          }
          if (bar.__next) bar.__next.disabled = false;
        });
        chipWrap.appendChild(btn);
      });
      wrap.appendChild(chipWrap);

      var custom = field('interestsCustom', state.answers.customInterest);
      custom.input.addEventListener('input', function () {
        state.answers.customInterest = custom.input.value.trim();
        if (bar.__next) bar.__next.disabled = false;
      });
      custom.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') { event.preventDefault(); done(); }
      });
      wrap.appendChild(custom.wrap);

      var bar = footer({ onNext: done, onBack: back });

      function done() {
        var parts = state.answers.interests.map(function (id) { return HH.tr(HH.TAGS[id]); });
        if (state.answers.customInterest) parts.push(state.answers.customInterest);
        nextFrom('interests', { ru: parts.join(', '), en: parts.join(', ') });
      }

      wrap.appendChild(bar);
      return;
    }

    if (step === 3) {
      var budgetWrap = dom.el('div', 'budget');
      HH.BUDGETS.forEach(function (band) {
        var card = dom.el('button', 'budget__card', { type: 'button' });
        card.setAttribute('data-id', String(band.id));
        card.setAttribute('aria-pressed', state.answers.budget === band.id ? 'true' : 'false');
        if (state.answers.budget === band.id) card.classList.add('is-on');
        card.innerHTML = '<span class="budget__label">' + HH.tr(band.label) + '</span>';
        card.addEventListener('click', function () {
          state.answers.budget = band.id;
          dom.qsa('.budget__card', budgetWrap).forEach(function (node) {
            var on = Number(node.getAttribute('data-id')) === band.id;
            node.classList.toggle('is-on', on);
            node.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          push({ from: 'user', text: band.label });
          setTimeout(function () { nextFrom('budget', null); }, reduceMotion ? 0 : 180);
        });
        budgetWrap.appendChild(card);
      });
      wrap.appendChild(budgetWrap);
      wrap.appendChild(footer({ onBack: back }));
      return;
    }

    /* шаг 4: что важно + свободные заметки */
    var vibeWrap = chips(HH.VIBES, {
      selected: state.answers.vibes,
      onClick: function (item) {
        var idx = state.answers.vibes.indexOf(item.id);
        var node = dom.qsa('.chip', vibeWrap).filter(function (chip) {
          return chip.getAttribute('data-id') === item.id;
        })[0];
        if (idx >= 0) {
          state.answers.vibes.splice(idx, 1);
          node.classList.remove('is-on');
          node.setAttribute('aria-pressed', 'false');
        } else {
          if (state.answers.vibes.length >= 2) {
            HH.toast(HH.t('vibeHint'));
            return;
          }
          state.answers.vibes.push(item.id);
          node.classList.add('is-on');
          node.setAttribute('aria-pressed', 'true');
        }
      }
    });
    wrap.appendChild(vibeWrap);

    var notes = dom.el('label', 'field');
    var textarea = dom.el('textarea', 'field__input field__input--area', {
      rows: '2',
      id: 'field-notes',
      name: 'notes',
      'data-i18n-ph': 'notesPlaceholder'
    });
    textarea.placeholder = HH.t('notesPlaceholder');
    textarea.value = state.answers.notes || '';
    textarea.addEventListener('input', function () { state.answers.notes = textarea.value.trim(); });
    notes.appendChild(textarea);
    wrap.appendChild(notes);

    wrap.appendChild(footer({
      onBack: back,
      onNext: function () {
        var labels = state.answers.vibes.map(function (id) {
          return HH.tr(HH.VIBE_BY_ID[id].label);
        });
        var text = labels.join(', ') || HH.t('skip');
        if (state.answers.notes) text += ' — ' + state.answers.notes;
        nextFrom('vibe', { ru: text, en: text });
      }
    }));
  }

  function back() {
    if (state.busy) return;
    state.step = Math.max(0, state.step - 1);
    var cut = state.questionIndex[state.step + 1];
    if (typeof cut === 'number') truncateLogTo(cut);
    renderWidget();
    renderProgress();
    if (HH.fx) HH.fx.onStep(state.step);
  }

  /* ---------------------------------------------------------- генерация */
  function thinkingNode() {
    var wrap = dom.el('div', 'msg msg--bot msg--thinking');
    var bubble = dom.el('div', 'msg__bubble');
    var dots = dom.el('span', 'thinking');
    for (var i = 0; i < 3; i++) dots.appendChild(dom.el('span', 'thinking__dot'));
    var label = dom.el('span', 'thinking__label');
    bubble.appendChild(label);
    bubble.appendChild(dots);
    wrap.appendChild(bubble);
    return { node: wrap, label: label };
  }

  function skeletonNode() {
    var grid = dom.el('div', 'skel-grid');
    for (var i = 0; i < 3; i++) {
      var card = dom.el('div', 'skel');
      card.appendChild(dom.el('div', 'skel__line skel__line--title'));
      card.appendChild(dom.el('div', 'skel__line skel__line--mid'));
      card.appendChild(dom.el('div', 'skel__line skel__line--short'));
      grid.appendChild(card);
    }
    var wrap = dom.el('div', 'msg msg--bot msg--skeleton');
    var bubble = dom.el('div', 'msg__bubble msg__bubble--wide');
    bubble.appendChild(grid);
    wrap.appendChild(bubble);
    return wrap;
  }

  function startGeneration() {
    if (state.busy) return;
    state.busy = true;
    state.phase = 'thinking';
    state.questionIndex.next = state.log.length;
    dom.clear(els.step);
    renderProgress();
    var fresh = thinkingNode();
    els.log.appendChild(fresh.node);
    scrollToNode(fresh.node);
    if (HH.fx) HH.fx.onThinkStart();

    var phrases = [HH.t('thinking'), HH.t('thinking1'), HH.t('thinking2'), HH.t('thinking3')];
    var phraseIndex = 0;
    fresh.label.textContent = HH.ai.quota().source === 'demo' ? phrases[0] : HH.t('thinkingApi');
    var skel = skeletonNode();
    els.log.appendChild(skel);
    scrollToNode(skel);
    var interval = setInterval(function () {
      phraseIndex = (phraseIndex + 1) % phrases.length;
      fresh.label.textContent = phrases[phraseIndex];
    }, 1500);

    var mode = HH.ai.settings().mode;
    var source = 'demo';
    var quota = HH.ai.quota();

    function finish() {
      clearInterval(interval);
      if (fresh.node.parentNode) fresh.node.parentNode.removeChild(fresh.node);
      if (skel.parentNode) skel.parentNode.removeChild(skel);
      state.busy = false;
      if (HH.fx) HH.fx.onThinkEnd();
    }

    function showDemo(reason) {
      var demo = HH.demo.draw(state.answers, holiday.id, state.seed);
      state.ideas = demo.ideas;
      state.ideasLang = null;
      state.ideasLogIndex = state.log.length;
      setTimeout(function () {
        finish();
        if (reason) push({ from: 'bot', text: null, fn: reason });
        showResults('demo');
      }, reduceMotion ? 120 : 850);
    }

    if (mode === 'demo' || quota.source === 'demo') {
      showDemo(null);
      return;
    }

    if (quota.source === 'key' && quota.remaining <= 0) {
      showDemo(function () { return HH.t('quotaExhausted'); });
      return;
    }

    /* Небольшая задержка, чтобы тема успела отыграть «думает». */
    var started = Date.now();
    HH.ai.ideas(state.answers, holiday.id).then(function (result) {
      var wait = Math.max(0, 700 - (Date.now() - started));
      setTimeout(function () {
        finish();
        state.ideas = result.ideas;
        state.ideasLang = result.lang;
        state.ideasIntro = result.intro || '';
        state.ideasSource = 'api';
        state.ideasLogIndex = state.log.length;
        if (result.intro) {
          push({ from: 'bot', text: result.intro });
        }
        showResults('api');
      }, wait);
    }).catch(function (error) {
      var kind = error && error.kind;
      var message;
      if (kind === 'limit') message = function () { return HH.t('quotaExhausted'); };
      else if (kind === 'nokey') message = function () { return HH.t('errNoKey'); };
      else if (kind === 'parse') message = function () { return HH.t('errParse'); };
      else if (kind === 'network' || kind === 'timeout') message = function () { return HH.t('errNetwork'); };
      else message = function () { return HH.t('errApi', { msg: (error && error.message) || '' }); };

      finish();
      HH.ai.probe(true).then(function () { renderQuota(); });
      var demo = HH.demo.draw(state.answers, holiday.id, state.seed);
      state.ideas = demo.ideas;
      state.ideasLang = null;
      state.ideasSource = 'demo';
      state.ideasLogIndex = state.log.length;
      track('ai_error', { kind: kind || 'unknown' });
      push({ from: 'bot', text: null, fn: message });
      showResults('demo');
    });
  }

  function summaryNode(isDemo) {
    var who = whoOption(state.answers.who);
    var age = ageOption(state.answers.age);
    var budget = HH.BUDGET_LABEL(state.answers.budget);
    var key = state.answers.name ? 'resultsSummaryNamed' : 'resultsSummary';
    return HH.t(key, {
      name: state.answers.name,
      who: who ? HH.tr(who.label) : '—',
      ages: age ? HH.tr(age.label) : '—',
      budget: budget || '—'
    });
  }

  function showResults(source) {
    state.phase = 'results';
    renderProgress();
    push({
      from: 'bot',
      type: 'ideas',
      fn: function () { return summaryNode(source === 'demo'); }
    });
    if (state.ideasLang && state.ideasLang !== HH.lang()) {
      push({ from: 'bot', text: HH.T.ideasLangNote });
    }
    track('ideas_generated', { source: source || 'demo', count: (state.ideas || []).length });
    renderFollowup();
    if (HH.fx) HH.fx.onResults();
    /* Для клавиатуры и скринридеров: переводим фокус на подборку. */
    var last = els.log.lastElementChild;
    if (last) {
      last.setAttribute('tabindex', '-1');
      try { last.focus({ preventScroll: true }); } catch (error) { /* ignore */ }
    }
  }

  function renderIdeasInto(host) {
    var ideas = state.ideas || [];
    if (!ideas.length) {
      var empty = dom.el('p', 'ideas__empty', { text: HH.t('resultsEmpty') });
      host.appendChild(empty);
      return;
    }
    var summary = state.phase === 'results' || state.ideas ? null : null;
    if (state.phase === 'results') {
      var intro = dom.el('p', 'ideas__intro');
      intro.textContent = HH.t(state.answers.name ? 'resultsSummaryNamed' : 'resultsSummary', {
        name: state.answers.name,
        who: whoLabel(),
        ages: ageLabel(),
        budget: HH.BUDGET_LABEL(state.answers.budget) || '—'
      });
      host.appendChild(intro);
    }
    var list = dom.el('div', 'ideas');
    ideas.forEach(function (idea, index) {
      list.appendChild(ideaCard(idea, index));
    });
    host.appendChild(list);

    var actions = dom.el('div', 'ideas__actions');
    var again = dom.el('button', 'btn btn--ghost', { type: 'button' });
    again.innerHTML = dom.icon('spark') + '<span>' + HH.t('regenerate') + '</span>';
    again.addEventListener('click', regenerate);
    var copy = dom.el('button', 'btn btn--ghost', { type: 'button' });
    copy.innerHTML = dom.icon('copy') + '<span>' + HH.t('copyAll') + '</span>';
    copy.addEventListener('click', copyAll);
    var restart = dom.el('button', 'linkbtn', { type: 'button', text: HH.t('startOver') });
    restart.addEventListener('click', function () { reset(); });
    actions.appendChild(again);
    actions.appendChild(copy);
    actions.appendChild(restart);
    host.appendChild(actions);

    var note = dom.el('p', 'disclaimer', { text: HH.t('priceNote') });
    host.appendChild(note);
  }

  function whoLabel() {
    var who = whoOption(state.answers.who);
    return who ? HH.tr(who.label) : '—';
  }

  function ageLabel() {
    var age = ageOption(state.answers.age);
    return age ? HH.tr(age.label) : '—';
  }

  function ideaCard(idea, index) {
    var card = dom.el('article', 'idea');
    card.style.setProperty('--i', String(index));
    card.dataset.stamp = HH.t('stamped');
    var head = dom.el('div', 'idea__head');
    var title = dom.el('h3', 'idea__title', { text: HH.tr(idea.t) });
    head.appendChild(title);

    var meta = dom.el('div', 'idea__meta');
    meta.appendChild(dom.el('span', 'idea__kind', { text: HH.tr(HH.KINDS[idea.kind] || HH.KINDS.thing) }));
    meta.appendChild(dom.el('span', 'idea__price', {
      text: idea.priceText || HH.BUDGET_LABEL(idea.b) || ''
    }));
    head.appendChild(meta);
    card.appendChild(head);

    var why = dom.el('p', 'idea__why', { text: HH.tr(idea.why || idea.d) });
    card.appendChild(why);

    if (idea.tip) {
      var details = dom.el('details', 'idea__tip');
      var summary = dom.el('summary', 'idea__tip-summary', { text: HH.t('tipLabel') });
      var tipText = dom.el('p', 'idea__tip-text', { text: HH.tr(idea.tip) });
      details.appendChild(summary);
      details.appendChild(tipText);
      card.appendChild(details);
    }

    var actions = dom.el('div', 'idea__actions');
    var save = dom.el('button', 'linkbtn idea__save', { type: 'button' });
    var saved = HH.saved.has(idea, holiday.id);
    card.classList.toggle('is-saved', saved);
    save.innerHTML = dom.icon(saved ? 'check' : 'bookmark') +
      '<span>' + HH.t(saved ? 'savedIdea' : 'saveIdea') + '</span>';
    save.setAttribute('aria-pressed', saved ? 'true' : 'false');
    save.classList.toggle('is-on', saved);
    save.addEventListener('click', function () {
      var on = HH.saved.toggle(idea, holiday.id);
      card.classList.toggle('is-saved', on);
      save.innerHTML = dom.icon(on ? 'check' : 'bookmark') +
        '<span>' + HH.t(on ? 'savedIdea' : 'saveIdea') + '</span>';
      save.setAttribute('aria-pressed', on ? 'true' : 'false');
      save.classList.toggle('is-on', on);
      track(on ? 'idea_saved' : 'idea_unsaved');
    });
    actions.appendChild(save);

    /* Лайк: теги и тип идеи запоминаются и усиливают похожие в следующий раз. */
    var like = dom.el('button', 'linkbtn idea__like', { type: 'button' });
    var liked = (idea.tags || []).some(function (tag) {
      return state.feedback.likeTags.indexOf(tag) >= 0;
    });
    function renderLike() {
      like.innerHTML = dom.icon('like') +
        '<span>' + HH.t(liked ? 'likedIdea' : 'likeIdea') + '</span>';
      like.setAttribute('aria-pressed', liked ? 'true' : 'false');
      like.classList.toggle('is-on', liked);
    }
    renderLike();
    like.addEventListener('click', function () {
      liked = !liked;
      (idea.tags || []).forEach(function (tag) {
        if (liked) addUnique(state.feedback.likeTags, tag, 10);
        else removeValue(state.feedback.likeTags, tag);
      });
      if (liked) addUnique(state.feedback.likeKinds, idea.kind, 6);
      else removeValue(state.feedback.likeKinds, idea.kind);
      saveFeedback();
      renderLike();
      track(liked ? 'idea_liked' : 'idea_unliked', { kind: idea.kind });
    });
    actions.appendChild(like);

    /* Где купить — поиск по названию идеи, без партнёрских ссылок. */
    var query = encodeURIComponent(HH.tr(idea.t) + ' купить');
    var buy = dom.el('details', 'idea__buy');
    var buySummary = dom.el('summary', 'idea__buy-summary');
    buySummary.innerHTML = dom.icon('right') + '<span>' + HH.t('buyWhere') + '</span>';
    buy.appendChild(buySummary);
    var links = dom.el('div', 'idea__buy-links');
    [
      ['Ozon', 'https://www.ozon.ru/search/?text=' + query],
      ['Wildberries', 'https://www.wildberries.ru/catalog/0/search.aspx?search=' + query],
      ['Яндекс Маркет', 'https://market.yandex.ru/search?text=' + query]
    ].forEach(function (pair) {
      var link = dom.el('a', 'idea__buy-link', {
        href: pair[1],
        target: '_blank',
        rel: 'noopener noreferrer'
      });
      link.textContent = pair[0];
      link.setAttribute('data-track', 'buy_click');
      links.appendChild(link);
    });
    buy.appendChild(links);
    actions.appendChild(buy);

    var calendar = dom.el('button', 'linkbtn', { type: 'button' });
    calendar.innerHTML = dom.icon('calendar') + '<span>' + HH.t('addCalendar') + '</span>';
    calendar.addEventListener('click', function () { addToCalendar(idea); });
    actions.appendChild(calendar);

    var share = dom.el('button', 'linkbtn', { type: 'button' });
    share.innerHTML = dom.icon('share') + '<span>' + HH.t('shareIdea') + '</span>';
    share.addEventListener('click', function () { shareIdea(idea); });
    actions.appendChild(share);

    var reject = dom.el('button', 'linkbtn idea__replace', { type: 'button' });
    reject.innerHTML = dom.icon('spark') + '<span>' + HH.t('replaceIdea') + '</span>';
    reject.addEventListener('click', function () { replaceIdea(index, card, reject); });
    actions.appendChild(reject);

    card.appendChild(actions);
    return card;
  }

  function regenerate() {
    if (state.busy) return;
    state.busy = true;
    state.seed += 1;
    if (typeof state.ideasLogIndex === 'number') {
      truncateLogTo(state.ideasLogIndex);
    }
    var node = thinkingNode();
    node.label.textContent = HH.t('thinking');
    els.log.appendChild(node.node);
    scrollToNode(node.node);
    if (HH.fx) HH.fx.onThinkStart();
    var mode = HH.ai.settings().mode;
    var quota = HH.ai.quota();
    var useApi = mode !== 'demo' && quota.source !== 'demo' && quota.remaining > 0;

    var run = useApi
      ? HH.ai.ideas(state.answers, holiday.id)
      : new Promise(function (resolve) {
          setTimeout(function () { resolve(null); }, reduceMotion ? 80 : 650);
        });

    run.then(function (result) {
      if (node.node.parentNode) node.node.parentNode.removeChild(node.node);
      state.busy = false;
      if (HH.fx) HH.fx.onThinkEnd();
      if (result) {
        state.ideas = result.ideas;
        state.ideasLang = result.lang;
        if (result.intro) push({ from: 'bot', text: result.intro });
      } else {
        var demo = HH.demo.draw(state.answers, holiday.id, state.seed);
        state.ideas = demo.ideas;
        state.ideasLang = null;
      }
      state.ideasLogIndex = state.log.length;
      showResults(result ? 'api' : 'demo');
    }).catch(function () {
      if (node.node.parentNode) node.node.parentNode.removeChild(node.node);
      state.busy = false;
      if (HH.fx) HH.fx.onThinkEnd();
      var demo = HH.demo.draw(state.answers, holiday.id, state.seed);
      state.ideas = demo.ideas;
      state.ideasLang = null;
      state.ideasLogIndex = state.log.length;
      push({ from: 'bot', text: null, fn: function () { return HH.t('errApi', { msg: '' }); } });
      showResults('demo');
    });
  }

  function copyAll() {
    var lines = [HH.tr(holiday.name) + ' — ' + HH.t('savedTitle')];
    (state.ideas || []).forEach(function (idea) {
      lines.push('');
      lines.push(HH.ideaToText(idea));
    });
    HH.copy(lines.join('\n')).then(function () {
      HH.toast(HH.t('copied'));
      track('list_copied');
    });
  }

  /* --------------------------------------------------------- вопросы по идеям */
  function renderFollowup() {
    if (!els.followup) return;
    els.followup.hidden = false;
    els.followupChips.innerHTML = '';
    ['followupChip1', 'followupChip2', 'followupChip3', 'followupChip4'].forEach(function (key) {
      var chip = dom.el('button', 'chip chip--small', { type: 'button', text: HH.t(key) });
      chip.addEventListener('click', function () {
        els.followupInput.value = HH.t(key);
        sendFollowup(HH.t(key));
      });
      els.followupChips.appendChild(chip);
    });
  }

  function localAnswer(question) {
    var text = String(question || '').toLowerCase();
    var ideas = state.ideas || [];
    if (!ideas.length) return HH.t('resultsEmpty');
    var cheapest = ideas.slice().sort(function (a, b) { return (a.b || 0) - (b.b || 0); })[0];
    var ru = HH.lang() === 'ru';

    if (/дешев|дешёв|недорог|бюджетн|cheap|budget|less expensive|lower price/.test(text)) {
      return ru
        ? 'Самый недорогой вариант в подборке — «' + HH.tr(cheapest.t) + '» (' +
          (cheapest.priceText || HH.BUDGET_LABEL(cheapest.b)) + '). Начните с него, а остальные идеи оставьте как запасные.'
        : 'The cheapest idea here is “' + HH.tr(cheapest.t) + '” (' +
          (cheapest.priceText || HH.BUDGET_LABEL(cheapest.b)) + '). Start with that one and keep the rest as backups.';
    }
    if (/где|купить|магазин|where|shop|buy|store/.test(text)) {
      return ru
        ? 'Вещи удобнее искать на маркетплейсах и в профильных магазинах, впечатления — на площадках подарочных сертификатов и у самих студий, самоделки — в магазинах для творчества. В режиме DeepSeek я могу подсказать точнее по конкретной идее.'
        : 'Things are easiest to find on marketplaces and specialist shops; experiences through gift platforms or the studios directly; handmade supplies in craft stores. In DeepSeek mode I can be more specific about a single idea.';
    }
    if (/не зайд|не понрав|не подойд|не понравится|flop|wrong|doesn’t fit|doesn't fit/.test(text)) {
      return ru
        ? 'Если сомневаетесь — не берите самую дорогую идею: начните с впечатления или вещи-ритуала, которые легко использовать. И нажмите «Другие идеи» — подберу другой набор. Главное, не дарите то, что человек уже купил себе сам.'
        : 'If in doubt, skip the priciest option: start with an experience or a small ritual item that is easy to use. And hit “Different ideas” for another set. Most importantly, don’t give what they already bought themselves.';
    }
    if (/ещё|еще|другой|другие|another|more|other idea/.test(text)) {
      var used = ideas.map(function (idea) { return HH.tr(idea.t); });
      var pool = (window.HH_IDEAS || []).filter(function (idea) {
        return idea.h.indexOf(holiday.id) >= 0 && used.indexOf(HH.tr(idea.t)) < 0;
      });
      if (!pool.length) return HH.t('resultsEmpty');
      var extra = pool[Math.floor(Math.random() * pool.length)];
      return ru
        ? 'Ещё один вариант: «' + HH.tr(extra.t) + '» (' + HH.BUDGET_LABEL(extra.b) + '). ' +
          HH.tr(extra.d) + ' ' + HH.t('tipLabel') + ': ' + HH.tr(extra.tip)
        : 'One more idea: “' + HH.tr(extra.t) + '” (' + HH.BUDGET_LABEL(extra.b) + '). ' +
          HH.tr(extra.d) + ' ' + HH.t('tipLabel') + ': ' + HH.tr(extra.tip);
    }
    return HH.t('followupDemoNote');
  }

  function sendFollowup(question) {
    if (state.busy) return;
    var text = String(question || '').trim();
    if (!text) return;
    push({ from: 'user', raw: text });
    els.followupInput.value = '';
    var quota = HH.ai.quota();
    var canApi = HH.ai.settings().mode !== 'demo' && quota.source !== 'demo' && quota.remaining > 0;

    if (!canApi) {
      setTimeout(function () {
        push({ from: 'bot', text: null, fn: function () { return localAnswer(text); } });
      }, reduceMotion ? 60 : 450);
      return;
    }

    state.busy = true;
    track('followup');
    var context = { holidayId: holiday.id, ideas: state.ideas || [], question: text };
    var streamNode = dom.el('div', 'msg msg--bot msg--streaming');
    var streamBubble = dom.el('div', 'msg__bubble');
    streamBubble.textContent = HH.t('thinkingApi') + '…';
    streamNode.appendChild(streamBubble);
    els.log.appendChild(streamNode);
    scrollToNode(streamNode);

    var got = '';

    function fallback() {
      if (streamNode.parentNode) streamNode.parentNode.removeChild(streamNode);
      return HH.ai.followup(context).then(function (answer) {
        state.busy = false;
        push({ from: 'bot', text: answer || localAnswer(text) });
        track('followup_answered');
      }).catch(function () {
        state.busy = false;
        track('ai_error', { kind: 'followup' });
        push({ from: 'bot', text: null, fn: function () { return localAnswer(text); } });
      });
    }

    HH.ai.followupStream(context, function (chunk) {
      got += chunk;
      streamBubble.textContent = got;
      if (isNearBottom()) scrollToNode(streamNode);
    }).then(function (full) {
      if (!got && full) streamBubble.textContent = full;
      streamNode.classList.remove('msg--streaming');
      state.busy = false;
      track('followup_answered');
    }).catch(function () {
      fallback();
    });
  }

  /* ------------------------------------------------------------ служебное */
  function renderQuota() {
    if (!els.quota) return;
    var quota = HH.ai.quota();
    els.quota.hidden = quota.source === 'demo';
    if (quota.source === 'demo') { els.quota.textContent = ''; return; }
    var text = quota.remaining > 0
      ? HH.t('quotaShort', { n: quota.remaining, m: quota.limit })
      : HH.t('quotaNone', { m: quota.limit });
    if (quota.reset && quota.remaining <= 1) {
      var reset = new Date(quota.reset);
      var time = pad2(reset.getHours()) + ':' + pad2(reset.getMinutes());
      text += ' · ' + HH.t('quotaReset', { time: time });
    }
    els.quota.textContent = text;
    els.quota.classList.toggle('is-empty', quota.remaining <= 0);
    els.quota.setAttribute('role', 'status');
    els.quota.setAttribute('aria-live', 'polite');
  }

  function bindFollowup() {
    if (!els.followup) return;
    els.followupInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        sendFollowup(els.followupInput.value);
      }
    });
    els.followupSubmit.addEventListener('click', function () {
      sendFollowup(els.followupInput.value);
    });
  }

  function reset() {
    state = {
      step: 0,
      phase: 'steps',
      answers: emptyAnswers(),
      feedback: loadFeedback(),
      log: [],
      nodes: [],
      asked: {},
      questionIndex: {},
      ideas: null,
      ideasLang: null,
      ideasSource: null,
      ideasLogIndex: 0,
      seed: Math.floor(Date.now() % 9973),
      busy: false,
      clarified: false,
      clarifyData: null
    };
    state.answers.feedback = state.feedback;
    dom.clear(els.log);
    if (els.followup) els.followup.hidden = true;
    push({ from: 'bot', text: null, key: 'intro', fn: function () { return HH.tr(holiday.intro); } });
    state.questionIndex[0] = state.log.length;
    goStep(0);
    renderQuota();
  }

  function relocalize() {
    if (!state) return;
    var phase = state.phase;
    var step = state.step;
    var previousLog = state.log.slice();
    dom.clear(els.log);
    state.nodes = [];
    previousLog.forEach(function (entry) {
      if (entry.type === 'ideas') {
        if (state.ideas) {
          els.log.appendChild(messageNode(entry));
          state.nodes.push(els.log.lastChild);
        }
      } else {
        els.log.appendChild(messageNode(entry));
        state.nodes.push(els.log.lastChild);
      }
    });
    if (els.followup && !els.followup.hidden) {
      dom.qsa('.chip', els.followupChips).forEach(function (chip, index) { });
      renderFollowup();
    }
    if (phase === 'steps') renderWidget();
    else if (phase === 'clarify') renderClarifyWidget();
    else if (phase === 'results') {
      var followupLabel = dom.qs('.followup__label');
      if (followupLabel) followupLabel.textContent = HH.t('followupTitle');
      if (els.followupInput) els.followupInput.placeholder = HH.t('followupPlaceholder');
    }
    renderQuota();
  }

  function refreshMode() {
    HH.ai.probe(true).then(function () {
      renderQuota();
      if (state && state.phase === 'results' && state.ideasSource === 'demo') {
        /* даём шанс пересобрать подборку на сервере без повторного прохода */
        renderFollowup();
      }
    });
  }

  var chat = {
    init: function (holidayId) {
      dom = HH.dom;
      holiday = HH.HOLIDAYS[holidayId] || HH.HOLIDAYS.newyear;
      els.log = dom.qs('#log');
      els.step = dom.qs('#step');
      els.progress = dom.qs('#progress');
      els.quota = dom.qs('#aiQuota');
      els.followup = dom.qs('#followup');
      els.followupChips = dom.qs('#followupChips');
      els.followupInput = dom.qs('#followupInput');
      els.followupSubmit = dom.qs('#followupSubmit');
      bindFollowup();
      document.addEventListener('hh:quota-changed', renderQuota);
      HH.ai.probe(false).then(function () {
        renderQuota();
        if (HH.applyI18n) { /* статические подписи уже применены */ }
      });
      reset();
    },
    relocalize: relocalize,
    refreshMode: refreshMode
  };

  HH.chat = chat;
})(window.HH);

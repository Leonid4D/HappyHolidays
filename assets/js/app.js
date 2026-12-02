/* HappyHolidays — общий слой: локализация, настройки ИИ, «Мои идеи»,
   отсчёт до праздника на главной, переключение языка и запуск страниц. */
(function (HH) {
  'use strict';

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------------------------------------------------------------- DOM */
  var dom = {
    qs: function (sel, root) { return (root || document).querySelector(sel); },
    qsa: function (sel, root) {
      return Array.prototype.slice.call((root || document).querySelectorAll(sel));
    },
    el: function (tag, className, attrs) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (attrs) {
        Object.keys(attrs).forEach(function (key) {
          if (key === 'text') node.textContent = attrs[key];
          else if (key === 'html') node.innerHTML = attrs[key];
          else node.setAttribute(key, attrs[key]);
        });
      }
      return node;
    },
    clear: function (node) {
      while (node && node.firstChild) node.removeChild(node.firstChild);
    },
    icon: function (name) {
      var paths = {
        gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06A2 2 0 1 1 7.03 4.14l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        left: '<path d="M15 5l-7 7 7 7"/>',
        right: '<path d="M9 5l7 7-7 7"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/>',
        check: '<path d="M4 12.5l5 5L20 6.5"/>',
        bookmark: '<path d="M6 4h12v17l-6-4.2L6 21Z"/>',
        spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
        trash: '<path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/>',
        calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
        share: '<path d="M12 16V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/>',
        like: '<path d="M7 11v9H4.5A1.5 1.5 0 0 1 3 18.5v-6A1.5 1.5 0 0 1 4.5 11H7Z"/><path d="M7 11l4-7a2 2 0 0 1 3.6 1.2V9h4.1a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17.5 19H7"/>'
      };
      return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
        (paths[name] || '') + '</svg>';
    }
  };
  HH.dom = dom;

  /* --------------------------------------------------------------- язык */
  function refreshLangButtons() {
    var lang = HH.lang();
    dom.qsa('[data-lang-btn]').forEach(function (btn) {
      var value = btn.getAttribute('data-lang-btn');
      var on = value === lang;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('is-on', on);
    });
  }

  function applyTitles() {
    var key = document.body.getAttribute('data-title-key');
    if (key) document.title = HH.t(key);
    var desc = document.body.getAttribute('data-desc-key');
    var meta = dom.qs('meta[name="description"]');
    if (desc && meta) meta.setAttribute('content', HH.t(desc));
  }

  function applyI18n() {
    dom.qsa('[data-i18n]').forEach(function (node) {
      node.textContent = HH.t(node.getAttribute('data-i18n'));
    });
    dom.qsa('[data-i18n-ph]').forEach(function (node) {
      node.setAttribute('placeholder', HH.t(node.getAttribute('data-i18n-ph')));
    });
    dom.qsa('[data-i18n-aria]').forEach(function (node) {
      node.setAttribute('aria-label', HH.t(node.getAttribute('data-i18n-aria')));
    });
    applyTitles();
    refreshLangButtons();
  }
  HH.applyI18n = applyI18n;

  function applyIcons() {
    dom.qsa('[data-icon]').forEach(function (node) {
      if (node.querySelector('svg')) return;
      var mount = document.createElement('span');
      mount.className = 'ico-mount';
      mount.innerHTML = dom.icon(node.getAttribute('data-icon'));
      node.insertBefore(mount.firstChild, node.firstChild);
    });
  }

  function switchLang(lang) {
    if (lang === HH.lang()) return;
    HH.setLang(lang);
    applyI18n();
    HH.saved.render();
    refreshAiBadge();
    updateServerStatus();
    if (HH.chat) HH.chat.relocalize();
    if (HH.hub) HH.hub.render();
    if (HH.track) HH.track('lang_switched', { lang: lang });
  }
  HH.switchLang = switchLang;

  /* -------------------------------------------------------------- тосты */
  var toastTimer = null;
  HH.toast = function (message) {
    var node = dom.qs('#toast');
    if (!node) {
      node = dom.el('div', 'toast');
      node.id = 'toast';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove('is-shown'); }, 2600);
  };

  HH.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  };

  function legacyCopy(text) {
    var area = dom.el('textarea', 'sr-only');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(area);
  }

  /* ------------------------------------------------------- «Мои идеи» */
  var SAVED_KEY = 'hh.saved';

  function savedList() {
    try {
      var raw = localStorage.getItem(SAVED_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function persistSaved(list) {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 60))); } catch (e) { /* ignore */ }
  }

  function titleOf(idea) {
    if (!idea) return '';
    var t = idea.t;
    if (typeof t === 'string') return t;
    return (t && (t.ru || t.en)) || '';
  }

  function keyOf(idea, holidayId) {
    return (holidayId || '') + '|' + titleOf(idea).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  var saved = {
    all: savedList,
    has: function (idea, holidayId) {
      var list = savedList();
      var key = keyOf(idea, holidayId);
      return list.some(function (item) { return item.key === key; });
    },
    toggle: function (idea, holidayId) {
      var list = savedList();
      var key = keyOf(idea, holidayId);
      var index = -1;
      list.forEach(function (item, i) { if (item.key === key) index = i; });
      var added;
      if (index >= 0) {
        list.splice(index, 1);
        added = false;
      } else {
        list.unshift({
          key: key,
          holiday: holidayId,
          idea: {
            t: idea.t,
            why: idea.why || idea.d,
            tip: idea.tip || '',
            priceText: idea.priceText || '',
            b: idea.b,
            kind: idea.kind,
            tags: idea.tags || [],
            source: idea.source,
            lang: idea.lang || ''
          }
        });
        added = true;
      }
      persistSaved(list);
      saved.render();
      HH.toast(HH.t(added ? 'savedToast' : 'removedToast'));
      document.dispatchEvent(new CustomEvent('hh:saved-changed', { detail: { added: added, key: key } }));
      return added;
    },
    remove: function (key) {
      var list = savedList().filter(function (item) { return item.key !== key; });
      persistSaved(list);
      saved.render();
      document.dispatchEvent(new CustomEvent('hh:saved-changed'));
    },
    count: function () { return savedList().length; },
    render: function () {
      var list = savedList();
      var count = dom.qs('#savedCount');
      var items = dom.qs('#savedList');
      var empty = dom.qs('#savedEmpty');
      var clear = dom.qs('#savedClear');
      if (count) {
        count.textContent = list.length ? String(list.length) : '';
        count.hidden = !list.length;
      }
      var badge = dom.qs('#savedBadge');
      if (badge) {
        badge.textContent = list.length ? String(list.length) : '';
        badge.hidden = !list.length;
      }
      if (!items) return;
      dom.clear(items);
      if (!list.length) {
        if (empty) empty.hidden = false;
        if (clear) clear.hidden = true;
        return;
      }
      if (empty) empty.hidden = true;
      if (clear) clear.hidden = false;
      list.forEach(function (item) {
        var card = dom.el('article', 'saved__item');
        var head = dom.el('div', 'saved__head');
        var holiday = HH.HOLIDAYS[item.holiday];
        var tag = dom.el('span', 'saved__tag', { text: holiday ? HH.tr(holiday.name) : '' });
        var title = dom.el('h3', 'saved__title', { text: titleOf(item.idea) });
        head.appendChild(title);
        head.appendChild(tag);
        var meta = dom.el('p', 'saved__meta');
        var price = item.idea.priceText || (typeof item.idea.b === 'number' ? HH.BUDGET_LABEL(item.idea.b) : '');
        meta.textContent = [HH.tr(HH.KINDS[item.idea.kind] || ''), price].filter(Boolean).join(' · ');
        var why = dom.el('p', 'saved__why', { text: HH.tr(item.idea.why) });
        var remove = dom.el('button', 'linkbtn saved__remove', { type: 'button' });
        remove.innerHTML = dom.icon('trash') + '<span>' + HH.t('savedRemove') + '</span>';
        remove.addEventListener('click', function () { saved.remove(item.key); });
        card.appendChild(head);
        card.appendChild(meta);
        card.appendChild(why);
        card.appendChild(remove);
        items.appendChild(card);
      });
    }
  };
  HH.saved = saved;

  /* ------------------------------------------------------------ настройки */
  function refreshAiBadge() {
    var badge = dom.qs('#aiBadge');
    if (!badge) return;
    var settings = HH.ai.settings();
    var proxy = HH.ai.proxyState();
    var active = settings.mode !== 'demo' && ((proxy.checked && proxy.ok) || !!settings.key);
    badge.textContent = active ? 'AI' : HH.t('demoBadge');
    badge.classList.toggle('is-api', active);
    badge.setAttribute('title', HH.t(active ? 'serverOn' : 'serverOff'));
  }

  function updateServerStatus() {
    var row = dom.qs('#aiServerStatus');
    var text = dom.qs('#aiServerText');
    if (!row || !text) return;
    var proxy = HH.ai.proxyState();
    var on = !!(proxy.checked && proxy.ok);
    row.classList.toggle('is-on', on);
    if (!proxy.checked) {
      text.textContent = '…';
    } else if (on) {
      var quota = HH.ai.quota();
      text.textContent = HH.t('serverOn') +
        (quota.remaining == null ? '' : ' · ' + HH.t('quotaShort', { n: quota.remaining, m: quota.limit }));
    } else {
      text.textContent = HH.t('serverOff');
    }
  }
  HH.updateServerStatus = updateServerStatus;

  function fillModels(models, selected) {
    var list = dom.qs('#aiModelList');
    if (!list) return;
    dom.clear(list);
    models.forEach(function (id) {
      var option = document.createElement('option');
      option.value = id;
      list.appendChild(option);
    });
    if (selected) {
      var input = dom.qs('#aiModel');
      if (input && !input.value) input.value = selected;
    }
  }

  function initSettings() {
    var dialog = dom.qs('#settingsDialog');
    if (!dialog) return;
    var form = dom.qs('#settingsForm');
    var keyInput = dom.qs('#aiKey');
    var modelInput = dom.qs('#aiModel');
    var remember = dom.qs('#aiRemember');
    var status = dom.qs('#aiStatus');
    var checkBtn = dom.qs('#aiCheck');
    var modeRadios = dom.qsa('input[name="aiMode"]');

    function fillFromSettings() {
      var settings = HH.ai.settings();
      modeRadios.forEach(function (radio) { radio.checked = radio.value === settings.mode; });
      if (keyInput) keyInput.value = settings.key || '';
      if (modelInput) modelInput.value = settings.model || 'deepseek-flash';
      if (remember) remember.checked = settings.remember !== false;
      if (status) { status.textContent = ''; status.className = 'settings__status'; }
      refreshAiBadge();
    }

    dom.qsa('[data-open-settings]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        fillFromSettings();
        if (HH.track) HH.track('settings_opened');
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      });
    });

    dom.qsa('[data-close-settings]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      });
    });

    if (checkBtn) {
      checkBtn.addEventListener('click', function () {
        var key = (keyInput.value || '').trim();
        if (!key) {
          status.textContent = HH.t('keyEmpty');
          status.className = 'settings__status is-error';
          return;
        }
        checkBtn.disabled = true;
        var label = checkBtn.textContent;
        checkBtn.textContent = HH.t('checking');
        status.textContent = '';
        HH.ai.listModels(key).then(function (models) {
          fillModels(models, models[0]);
          status.textContent = HH.t('keyOk', { n: models.length });
          status.className = 'settings__status is-ok';
          if (modelInput && !modelInput.value) modelInput.value = models[0];
        }).catch(function (error) {
          status.textContent = HH.t('keyFail', { msg: error.message });
          status.className = 'settings__status is-error';
        }).then(function () {
          checkBtn.disabled = false;
          checkBtn.textContent = label;
        });
      });
    }

    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var mode = 'demo';
        modeRadios.forEach(function (radio) { if (radio.checked) mode = radio.value; });
        var key = (keyInput.value || '').trim();
        if (mode === 'api' && !key) {
          status.textContent = HH.t('keyEmpty');
          status.className = 'settings__status is-error';
          mode = 'demo';
          modeRadios.forEach(function (radio) { radio.checked = radio.value === 'demo'; });
        }
        HH.ai.save({
          mode: mode,
          key: key,
          model: (modelInput.value || 'deepseek-flash').trim(),
          remember: !!(remember && remember.checked)
        });
        refreshAiBadge();
        HH.ai.probe(true).then(function () {
          updateServerStatus();
          refreshAiBadge();
          if (HH.chat) HH.chat.refreshMode();
        });
        if (HH.chat) HH.chat.refreshMode();
        if (typeof dialog.close === 'function') dialog.close();
        HH.toast(HH.t('settingsSaved'));
      });
    }

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog && typeof dialog.close === 'function') dialog.close();
    });
  }

  /* -------------------------------------------------------------- хаб */
  function startOfToday() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function lastSundayOfNovember(year) {
    var last = new Date(year, 10, 30);
    return new Date(year, 10, 30 - last.getDay());
  }

  function nextOccurrence(holiday, today) {
    if (holiday.rule === 'last-sunday-november') {
      var sunday = lastSundayOfNovember(today.getFullYear());
      if (sunday < today) sunday = lastSundayOfNovember(today.getFullYear() + 1);
      return sunday;
    }
    if (!holiday.date) return null;
    var date = new Date(today.getFullYear(), holiday.date.month - 1, holiday.date.day);
    if (date < today) date = new Date(today.getFullYear() + 1, holiday.date.month - 1, holiday.date.day);
    return date;
  }

  function holidayPlan() {
    var today = startOfToday();
    return HH.HOLIDAY_ORDER.map(function (id, index) {
      var holiday = HH.HOLIDAYS[id];
      var date = nextOccurrence(holiday, today);
      return {
        holiday: holiday,
        index: index,
        date: date,
        days: date ? Math.round((date - today) / 86400000) : Infinity
      };
    });
  }

  function renderDoors(plan) {
    var nav = dom.qs('#doors');
    if (!nav) return;
    dom.clear(nav);
    var ordered = plan.slice().sort(function (a, b) {
      var da = a.days === Infinity ? 1e9 : a.days;
      var db = b.days === Infinity ? 1e9 : b.days;
      if (da !== db) return da - db;
      return a.index - b.index;
    });
    ordered.forEach(function (item) {
      var holiday = item.holiday;
      var door = dom.el('a', 'door door--' + holiday.theme, { href: holiday.file });
      door.setAttribute('aria-label', HH.tr(holiday.name) + ' · ' + HH.tr(holiday.plateDate));
      var frame = dom.el('span', 'door__frame');
      frame.appendChild(dom.el('span', 'door__spill'));
      var panel = dom.el('span', 'door__panel');
      panel.appendChild(dom.el('span', 'door__window'));
      panel.appendChild(dom.el('span', 'door__note', { text: HH.tr(holiday.doorNote) }));
      var plate = dom.el('span', 'door__plate');
      plate.appendChild(dom.el('span', 'door__name', { text: HH.tr(holiday.name) }));
      plate.appendChild(dom.el('span', 'door__date', { text: HH.tr(holiday.plateDate) }));
      panel.appendChild(plate);
      var go = dom.el('span', 'door__go');
      go.innerHTML = '<span>' + HH.t('openDoor') + '</span> →';
      panel.appendChild(go);
      frame.appendChild(panel);
      door.appendChild(frame);
      door.appendChild(dom.el('span', 'door__pool'));
      nav.appendChild(door);
    });
  }

  function initHub() {
    var host = dom.qs('.hub');
    if (!host) return;

    function render() {
      var plan = holidayPlan();
      renderDoors(plan);
      var upcoming = plan.filter(function (item) { return item.date; })
        .sort(function (a, b) { return a.days - b.days; });
      var nearest = upcoming[0] || null;
      var daysNode = dom.qs('#hubDays');
      var textNode = dom.qs('#hubCountdownText');
      var dateNode = dom.qs('#hubToday');
      if (daysNode && nearest) {
        daysNode.textContent = nearest.days === 0 ? '0' : String(nearest.days);
        daysNode.classList.toggle('is-today', nearest.days === 0);
      }
      if (textNode && nearest) {
        textNode.textContent = nearest.days === 0
          ? HH.t('countdownToday', { holiday: HH.tr(nearest.holiday.name) })
          : HH.t('daysTo', { word: HH.daysWord(nearest.days), holiday: HH.tr(nearest.holiday.nameGen) });
      }
      if (dateNode) {
        var locale = HH.lang() === 'ru' ? 'ru-RU' : 'en-GB';
        dateNode.textContent = HH.t('today') + ' — ' +
          new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date());
      }
    }

    HH.hub = { render: render };
    render();

    /* Параллакс дверей: один авторский момент первого экрана. */
    if (!reduceMotion) {
      var raf = null;
      var target = { x: 0, y: 0 };
      host.addEventListener('pointermove', function (event) {
        var doors = dom.qs('#doors');
        if (!doors) return;
        var rect = host.getBoundingClientRect();
        target.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        target.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        if (!raf) {
          raf = requestAnimationFrame(function () {
            raf = null;
            doors.style.setProperty('--px', (target.x * 7).toFixed(2) + 'px');
            doors.style.setProperty('--py', (target.y * 5).toFixed(2) + 'px');
          });
        }
      });
      host.addEventListener('pointerleave', function () {
        var doors = dom.qs('#doors');
        if (doors) {
          doors.style.setProperty('--px', '0px');
          doors.style.setProperty('--py', '0px');
        }
      });
    }
  }

  /* --------------------------------------------------------------- boot */
  function boot() {
    HH.setLang(HH.lang());
    applyIcons();
    applyI18n();
    refreshLangButtons();
    initSettings();
    refreshAiBadge();
    saved.render();

    document.addEventListener('hh:quota-changed', function () {
      updateServerStatus();
      refreshAiBadge();
    });
    HH.ai.probe(false).then(function () {
      updateServerStatus();
      refreshAiBadge();
    });

    dom.qsa('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchLang(btn.getAttribute('data-lang-btn'));
      });
    });

    var clearSaved = dom.qs('#savedClear');
    if (clearSaved) {
      clearSaved.addEventListener('click', function () {
        try { localStorage.removeItem(SAVED_KEY); } catch (e) { /* ignore */ }
        saved.render();
        HH.toast(HH.t('savedEmpty'));
      });
    }

    if (document.body.hasAttribute('data-holiday')) {
      if (HH.chat) HH.chat.init(document.body.getAttribute('data-holiday'));
    } else {
      initHub();
    }

    if (HH.fx) HH.fx.init(document.body.getAttribute('data-holiday'));
  }

  HH.boot = boot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HH);

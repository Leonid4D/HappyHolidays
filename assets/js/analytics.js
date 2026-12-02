/* HappyHolidays — приватная аналитика: без cookies, без персональных данных.
   Считает просмотры страниц и события (начало опроса, подборка, сохранение,
   покупка/календарь/поделиться, ошибки ИИ). Сервер — netlify/functions/track.js. */
(function (HH) {
  'use strict';

  var config = window.HH_CONFIG || {};
  var http = location.protocol === 'http:' || location.protocol === 'https:';
  var endpoint = config.trackUrl || (http ? 'api/track' : '');
  var sent = {};

  function send(event, extra) {
    if (!endpoint) return;
    try {
      var payload = {
        event: String(event || '').slice(0, 32),
        page: location.pathname.slice(0, 80),
        lang: document.documentElement.lang || 'ru'
      };
      if (extra && typeof extra === 'object') {
        Object.keys(extra).forEach(function (key) {
          var value = extra[key];
          if (typeof value === 'string') payload[key] = value.slice(0, 80);
          else if (typeof value === 'number' || typeof value === 'boolean') payload[key] = value;
        });
      }
      fetch(endpoint, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(function () { /* аналитика не должна ломать сайт */ });
    } catch (error) { /* ignore */ }
  }

  HH.track = send;

  /* Просмотр страницы — один раз за загрузку. */
  send('view');

  /* Клики по внешним ссылкам (купить) и по кнопкам «поделиться» ловим здесь,
     чтобы не дублировать вызовы в каждом модуле. */
  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[data-track]') : null;
    if (link) {
      var key = 'click:' + link.getAttribute('data-track');
      if (!sent[key]) { sent[key] = true; send(link.getAttribute('data-track')); }
    }
  }, true);
})(window.HH = window.HH || {});

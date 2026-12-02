/* HappyHolidays — эффекты: снег за окном (Новый год), конфетти (день рождения),
   свечи на торте. prefers-reduced-motion отключает движение. */
(function (HH) {
  'use strict';

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var current = 'hub';
  var canvas = null;
  var ctx = null;
  var flakes = [];
  var rafId = 0;
  var confetti = [];
  var confettiRaf = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  function ensureCanvas(className) {
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    canvas.className = 'fx ' + (className || '');
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext('2d');
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);
    return canvas;
  }

  function sizeCanvas() {
    if (!canvas) return;
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ------------------------------------------------------------- снег */
  function makeFlakes() {
    flakes = [];
    var count = Math.min(110, Math.round(window.innerWidth / 14));
    for (var i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.7 + Math.random() * 2.1,
        vy: 0.25 + Math.random() * 0.75,
        vx: -0.18 + Math.random() * 0.36,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.004 + Math.random() * 0.008,
        alpha: 0.25 + Math.random() * 0.6
      });
    }
  }

  function drawSnow(animate) {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.fillStyle = '#eaf4ff';
    for (var i = 0; i < flakes.length; i++) {
      var flake = flakes[i];
      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
      if (animate) {
        flake.sway += flake.swaySpeed;
        flake.y += flake.vy * (document.body.classList.contains('is-busy') ? 1.9 : 1);
        flake.x += flake.vx + Math.sin(flake.sway) * 0.6;
        if (flake.y - flake.r > window.innerHeight) {
          flake.y = -6;
          flake.x = Math.random() * window.innerWidth;
        }
        if (flake.x < -10) flake.x = window.innerWidth + 10;
        if (flake.x > window.innerWidth + 10) flake.x = -10;
      }
    }
    ctx.globalAlpha = 1;
  }

  function snowLoop() {
    drawSnow(true);
    rafId = requestAnimationFrame(snowLoop);
  }

  function startSnow() {
    ensureCanvas('fx--snow');
    makeFlakes();
    if (reduceMotion) {
      drawSnow(false);
      return;
    }
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(snowLoop);
  }

  /* ---------------------------------------------------------- конфетти */
  function burstConfetti() {
    if (!document.body.classList.contains('theme-birthday')) return;
    if (reduceMotion) return;
    if (!canvas) ensureCanvas('fx--confetti');
    else canvas.classList.add('fx--confetti');

    var colors = ['#e23b22', '#1f4ce0', '#f2b324', '#1a1613', '#f5efe2', '#2f7d5a'];
    for (var i = 0; i < 130; i++) {
      confetti.push({
        x: window.innerWidth * (0.25 + Math.random() * 0.5),
        y: window.innerHeight * 0.18,
        vx: (-3.4 + Math.random() * 6.8) * 2.1,
        vy: (-7.5 + Math.random() * 3.6) * 1.9,
        w: 5 + Math.random() * 7,
        h: 7 + Math.random() * 9,
        rot: Math.random() * Math.PI * 2,
        vr: -0.22 + Math.random() * 0.44,
        color: colors[i % colors.length],
        life: 1
      });
    }
    if (!confettiRaf) confettiLoop();
  }

  function confettiLoop() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = confetti.length - 1; i >= 0; i--) {
      var piece = confetti[i];
      piece.vy += 0.22;
      piece.vx *= 0.995;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.rot += piece.vr;
      piece.life -= 0.006;
      if (piece.y > window.innerHeight + 40 || piece.life <= 0) {
        confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.fillStyle = piece.color;
      var squeeze = Math.abs(Math.cos(piece.rot * 1.7));
      ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h * (0.35 + squeeze * 0.65));
      ctx.restore();
    }
    if (confetti.length) {
      confettiRaf = requestAnimationFrame(confettiLoop);
    } else {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  /* ----------------------------------------------------------- свечи */
  function setCandles(n) {
    var candles = document.querySelectorAll('.cake__candle');
    if (!candles.length) return;
    Array.prototype.forEach.call(candles, function (candle, index) {
      candle.classList.toggle('is-lit', index < n);
    });
  }

  function blowCandles() {
    var candles = document.querySelectorAll('.cake__candle');
    if (!candles.length) return;
    Array.prototype.forEach.call(candles, function (candle, index) {
      setTimeout(function () {
        candle.classList.remove('is-lit');
        candle.classList.add('is-blown');
        setTimeout(function () { candle.classList.remove('is-blown'); }, 1600);
      }, index * 120);
    });
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (current === 'newyear' && !reduceMotion && !rafId) {
      snowLoop();
    }
  }

  HH.fx = {
    init: function (holiday) {
      current = holiday || 'hub';
      if (current === 'newyear') startSnow();
      document.addEventListener('visibilitychange', onVisibility);
    },
    onStep: function (n) { setCandles(Math.max(1, n)); },
    onThinkStart: function () { document.body.classList.add('is-busy'); setCandles(5); },
    onThinkEnd: function () { document.body.classList.remove('is-busy'); },
    onResults: function () {
      blowCandles();
      burstConfetti();
    }
  };
})(window.HH);

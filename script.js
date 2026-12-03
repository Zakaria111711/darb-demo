/* Page script (vanilla, no libraries). One passive scroll handler (rAF-throttled, positions cached) drives header, bottom bar,
   hero word drift, pinned story and parallax frames. Animates transform/opacity/clip-path only. Reduced motion: only header,
   anchor highlight and the (instant) filter run; everything else stays static and readable. */
(function () {
  var d = document, root = d.documentElement, w = window;
  var still = w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || d).querySelectorAll(s)); };
  var top = $('.top'), bar = $('.bar'), hero = $('#top');
  var wide = w.matchMedia ? matchMedia('(min-width: 48em)') : { matches: true };
  var rtl = root.getAttribute('dir') === 'rtl';

  /* ---------- scroll-linked state (cached geometry) ---------- */
  var word = $('.hero-word-i'), pin = $('[data-pin]'), stage = pin && $('.pin-stage', pin);
  var steps = pin ? $$('.step', pin) : [], prog = pin && $('.pin-progress', pin), curStep = -1;
  var frames = $$('[data-px]').map(function (el) { return { el: el, box: el.parentNode, sp: parseFloat(el.getAttribute('data-px')) || 0.1, top: 0, h: 0 }; });
  var pinTop = 0, pinH = 0, stageH = 0, navH = 0, heroH = 0, vh = 0, ticking = false, motion = false;

  function measure() {
    var y = w.scrollY; vh = w.innerHeight;
    navH = top ? top.offsetHeight : 0; heroH = hero ? hero.offsetHeight : 0;
    if (pin) { pinTop = pin.getBoundingClientRect().top + y; pinH = pin.offsetHeight; stageH = stage ? stage.offsetHeight : 0; }
    frames.forEach(function (f) { var r = f.box.getBoundingClientRect(); f.top = r.top + y; f.h = r.height; });
  }
  function setStep(i) {
    if (i === curStep) return; curStep = i;
    steps.forEach(function (s, k) { s.classList.toggle('on', k === i); });  /* inactive steps are only transparent, never aria-hidden: all four texts stay readable to screen readers */
  }
  function update() {
    ticking = false;
    var y = w.scrollY;
    if (top) top.classList.toggle('scrolled', y > 80);
    if (bar) bar.classList.toggle('on', y > heroH * 0.6);
    if (!motion) return;
    if (word && wide.matches && y < vh * 1.2) {
      var p = Math.min(1, y / vh);
      word.style.transform = 'translate3d(' + ((rtl ? -1 : 1) * p * w.innerWidth * 0.06).toFixed(1) + 'px,0,0)';
    }
    if (pin && root.classList.contains('pin-on')) {
      var run = Math.max(1, pinH - stageH), q = Math.max(0, Math.min(1, (y - (pinTop - navH)) / run));
      setStep(Math.min(steps.length - 1, Math.floor(q * steps.length)));
      if (prog) prog.style.setProperty('--p', q.toFixed(4));
    }
    var k = wide.matches ? 1 : 0.55;
    frames.forEach(function (f) {
      var rel = (y + vh / 2 - (f.top + f.h / 2)) / (vh / 2 + f.h / 2);
      if (rel < -1.1 || rel > 1.1) return;
      f.el.style.setProperty('--py', (-Math.max(-1, Math.min(1, rel)) * f.h * 0.08 * (f.sp / 0.15) * k).toFixed(1) + 'px');
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  measure(); update();
  w.addEventListener('scroll', onScroll, { passive: true });
  w.addEventListener('resize', function () { measure(); onScroll(); });
  w.addEventListener('load', function () { measure(); onScroll(); });

  /* ---------- mobile menu: close after a tap or Escape ---------- */
  var menu = $('.menu');
  if (menu) {
    menu.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.menu-panel a')) menu.removeAttribute('open'); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu.removeAttribute('open'); });
  }

  /* ---------- active anchor ---------- */
  var links = $$('.nav a'), map = {};
  links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in w) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        if (map[e.target.id]) map[e.target.id].setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    Object.keys(map).forEach(function (id) { var el = d.getElementById(id); if (el) spy.observe(el); });
  }

  /* ---------- category filter (client-side; fade out, swap, staggered enter) ---------- */
  var chipsBox = $('.chips'), grid = $('#car-grid'), cnt = $('#car-count');
  if (chipsBox && grid) {
    var chips = $$('.chip', chipsBox), cards = $$('.car', grid), tpl = chipsBox.getAttribute('data-tpl') || '{n}', total = chipsBox.getAttribute('data-total') || cards.length;
    var timer = 0;
    var match = function (c, key) { return key === 'all' || (' ' + c.getAttribute('data-cats') + ' ').indexOf(' ' + key + ' ') > -1; };
    var label = function (n) { if (cnt) cnt.textContent = tpl.replace('{n}', n).replace('{t}', total); };
    var ms = function (v, d) { var n = parseFloat(getComputedStyle(root).getPropertyValue(v)); return isFinite(n) ? n : d; };
    var ease = (getComputedStyle(root).getPropertyValue('--ease') || '').trim() || 'ease';
    /* FLIP: cards that stay slide from their old grid cell to the new one (transform only); new cards fade/rise in */
    var show = function (key, anim) {
      var n = 0, i = 0, first = [];
      if (anim) cards.forEach(function (c) { if (!c.hidden && match(c, key)) first.push([c, c.getBoundingClientRect()]); });
      var stay = first.map(function (f) { return f[0]; });
      cards.forEach(function (c) {
        var ok = match(c, key); c.classList.remove('out', 'enter'); c.hidden = !ok;
        if (ok) { n++; if (anim && stay.indexOf(c) < 0) { c.style.setProperty('--i', Math.min(i, 8)); void c.offsetWidth; c.classList.add('enter'); i++; } }
      });
      first.forEach(function (f) {
        var r = f[1], l = f[0].getBoundingClientRect(), dx = r.left - l.left, dy = r.top - l.top;
        if ((dx || dy) && f[0].animate) f[0].animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: ms('--t-hover', 600), easing: ease });
      });
      label(n);
    };
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-filter');
        if (b.getAttribute('aria-pressed') === 'true') return;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        clearTimeout(timer);
        if (still) { show(key, false); return; }
        cards.forEach(function (c) { if (!c.hidden && !match(c, key)) c.classList.add('out'); });
        timer = setTimeout(function () { show(key, true); }, 180);
      });
    });
    chips[0].setAttribute('aria-pressed', 'true'); label(cards.length);
  }

  if (still || !('IntersectionObserver' in w)) return;
  root.classList.add('js'); motion = true;
  if (pin) { root.classList.add('pin-on'); setStep(0); }
  measure(); update();

  /* ---------- reveal, mask lines, count-up ---------- */
  function count(el) {
    var n = $('.n', el), end = parseFloat(el.getAttribute('data-count')), t0 = null, dur = 900;
    if (!n || !isFinite(end) || end === 0) return;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      n.textContent = Math.round(end * e).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    }
    n.textContent = '0'; requestAnimationFrame(step);
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
      if (e.target.hasAttribute('data-count')) count(e.target);
    });
  }, { threshold: 0.4 });
  var rvIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.numbers .num').forEach(function (el) { io.observe(el); });
  $$('.mask').forEach(function (el) { rvIO.observe(el); });
  [['.head .lead', 0], ['.why-item', 1], ['.buy-step', 1], ['.rev', 1], ['.svc-row', 0], ['.split-body', 0], ['.faq-list', 0], ['.signoff .btn', 0], ['.chips', 0], ['.poster', 1]].forEach(function (pair) {
    $$(pair[0]).forEach(function (el, i) {
      el.classList.add('rv'); if (pair[1]) el.style.setProperty('--i', Math.min(i % 4, 4)); rvIO.observe(el);
    });
  });

  /* ---------- WhatsApp teaser chip (desktop, once) ---------- */
  var tip = $('.wa-tip');
  if (tip && wide.matches) {
    var hide = function () { tip.classList.remove('on'); setTimeout(function () { tip.hidden = true; }, 400); };
    var shown = false;
    var offer = function () {   /* appears once, after the hero has scrolled away, so it never covers the hero buttons */
      if (shown || w.scrollY < heroH) return; shown = true; w.removeEventListener('scroll', offer);
      setTimeout(function () { tip.hidden = false; requestAnimationFrame(function () { tip.classList.add('on'); }); setTimeout(hide, 8000); }, 600);
    };
    w.addEventListener('scroll', offer, { passive: true });
    $('button', tip).addEventListener('click', hide);
  }
})();

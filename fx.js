/* Slate · FX — animasi GSAP untuk tema Liquid Glass.
   Dimuat sebelum app.js. Jika GSAP gagal dimuat atau pengguna memilih
   "kurangi gerakan", semua fungsi menjadi no-op dan aplikasi tetap normal. */
(function () {
  const g = window.gsap;
  const noop = () => {};
  const NOOP = { boot: noop, empty: noop, bubble: noop, dots: noop, list: noop, send: noop, pulse: noop };
  if (!g || matchMedia('(prefers-reduced-motion: reduce)').matches) { window.FX = NOOP; return; }

  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const R = (a, b) => a + Math.random() * (b - a);
  const GLASS = '#nav,.cbox,.pbox,.m,#exs .chip,#hbtn,#clr';
  const JELLY = '.chip,.ic,.mode,.sbi,.prof,.mi,.pi,.hit,.acts button,.cp,#go';
  const lq = () => window.LQ && window.LQ.pulse;
  const pulse = (el, k) => { if (el && lq()) window.LQ.pulse(el, k); };
  const mobile = () => innerWidth <= 760;

  g.config({ nullTargetWarn: false });
  g.ticker.lagSmoothing(500, 33);

  /* ============ 1. Latar cair: orb melayang, cincin kaustik, lensa kursor ============ */
  const bg = g.timeline();
  function startBackground() {
    const orbs = $$('.orb');
    if (!orbs.length) return;
    // gerak berputar lambat seluruh lapisan = kesan cairan yang berputar
    bg.to('.orbs', { rotation: 360, duration: 110, ease: 'none', repeat: -1, transformOrigin: '50% 50%' }, 0);
    orbs.forEach(o => {
      const drift = () => g.to(o, {
        x: () => R(-.28, .28) * innerWidth, y: () => R(-.28, .28) * innerHeight,
        scale: R(.75, 1.3), duration: R(7, 13), ease: 'sine.inOut', onComplete: drift
      });
      bg.add(drift(), 0);
    });
    $$('.ring').forEach((r, i) => bg.to(r, { rotation: i ? -360 : 360, duration: 38 + i * 22, ease: 'none', repeat: -1 }, 0));
    bg.to('.ring', { scale: 1.12, duration: 5, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 1.7 }, 0);
    // lensa cahaya yang mengikuti kursor / jari
    const lens = $('.lens');
    if (lens) {
      g.set(lens, { xPercent: -50, yPercent: -50, x: innerWidth / 2, y: innerHeight * .35 });
      const qx = g.quickTo(lens, 'x', { duration: .7, ease: 'power3.out' }), qy = g.quickTo(lens, 'y', { duration: .7, ease: 'power3.out' });
      const qo = g.quickTo('.orbs', 'x', { duration: 1.6, ease: 'power2.out' }), qp = g.quickTo('.orbs', 'y', { duration: 1.6, ease: 'power2.out' });
      addEventListener('pointermove', e => {
        qx(e.clientX); qy(e.clientY);
        qo((e.clientX / innerWidth - .5) * -50); qp((e.clientY / innerHeight - .5) * -50);
      }, { passive: true });
    }
  }

  // penjaga performa: kalau FPS rendah (WebView lawas), latar dibekukan agar kaca tetap mulus
  (function fpsGuard() {
    let n = 0, t0 = performance.now(), low = 0;
    g.ticker.add(() => {
      if (++n < 90) return;
      const fps = n * 1000 / (performance.now() - t0); n = 0; t0 = performance.now();
      if (document.hidden) return;
      low = fps < 36 ? low + 1 : 0;
      if (low === 2) { bg.pause(); g.to(bg, { timeScale: 0, duration: 1 }); document.documentElement.classList.add('fx-lite'); }
    });
  })();

  /* ============ 2. Cahaya spekular mengikuti pointer + kilau menyapu ============ */
  let hov = null;
  const setHv = (el, v) => { if (!el) return; g.to(el, { '--hv': v, duration: v ? .25 : .6, ease: 'power2.out', overwrite: 'auto' }); };
  function track(e) {
    const el = e.target.closest && e.target.closest(GLASS);
    if (el !== hov) { setHv(hov, 0); hov = el; setHv(hov, 1); }
    if (el) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', (e.clientX - r.left) + 'px'); el.style.setProperty('--py', (e.clientY - r.top) + 'px');
    }
  }
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', track, { passive: true });
  document.addEventListener('pointerleave', () => { setHv(hov, 0); hov = null; });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') { setHv(hov, 0); hov = null; } }, { passive: true });

  const sweep = (el, d = 0) => { if (el) g.fromTo(el, { '--sh': '-30%' }, { '--sh': '135%', duration: 1.7, delay: d, ease: 'power2.inOut', overwrite: 'auto' }); };
  g.delayedCall(4, function loop() {
    if (!document.hidden) { sweep($('#nav')); sweep($('.cbox'), .35); $$('.m').slice(-2).forEach((m, i) => sweep(m, .6 + i * .3)); }
    g.delayedCall(R(5, 8), loop);
  });

  /* ============ 3. Kenyal (jelly) saat ditekan ============ */
  let pressed = null;
  addEventListener('pointerdown', e => {
    const big = e.target.closest && e.target.closest('.cbox,#nav');
    if (big) pulse(big, 1.9);
    const el = e.target.closest && e.target.closest(JELLY); if (!el) return;
    pressed = el; g.to(el, { scale: .9, duration: .14, ease: 'power2.out', overwrite: 'auto' });
  }, { passive: true });
  const release = () => { if (!pressed) return; const el = pressed; pressed = null; g.to(el, { scale: 1, duration: 1, ease: 'elastic.out(1.15,.32)', overwrite: 'auto', clearProps: 'transform' }); };
  addEventListener('pointerup', release, { passive: true }); addEventListener('pointercancel', release, { passive: true });
  addEventListener('dragend', release);

  /* ============ 4. Pembuka: panel kaca "mencair" masuk ============ */
  let booted = false;
  function boot() {
    startBackground();
    const tl = g.timeline({ defaults: { overwrite: 'auto' } });
    tl.from('.orb', { scale: 0, opacity: 0, duration: 2.2, ease: 'expo.out', stagger: .18 }, 0)
      .from('.ring', { scale: .3, opacity: 0, duration: 2.4, ease: 'expo.out', stagger: .25 }, .2)
      .from('.grid', { opacity: 0, duration: 2 }, .3);
    if (!mobile()) tl.from('#nav', { x: -70, scale: .86, opacity: 0, transformOrigin: '0% 50%', duration: 1.3, ease: 'elastic.out(1,.6)', clearProps: 'transform,opacity' }, .35);
    tl.from('header', { y: -40, opacity: 0, duration: .8, ease: 'power3.out', clearProps: 'transform,opacity' }, .5)
      .from('.bar', { y: 110, scale: .88, opacity: 0, transformOrigin: '50% 100%', duration: 1.4, ease: 'elastic.out(1,.55)', clearProps: 'transform,opacity' }, .6)
      .add(() => { pulse($('.cbox'), 3.2); pulse($('#nav'), 2.6); sweep($('.cbox'), .1); sweep($('#nav'), .3); }, .75);
    booted = true;
  }

  /* ============ 5. Layar sambutan: logo jatuh, huruf menetes, chip menyembur ============ */
  let first = true;
  function empty() {
    const logo = $('.empty .logo'), hi = $('.empty .hi');
    if (!logo || !hi) return;
    // pecah teks menjadi kata > huruf
    const text = hi.textContent; hi.setAttribute('aria-label', text); hi.textContent = '';
    text.split(' ').forEach((w, wi, arr) => {
      const word = document.createElement('span'); word.setAttribute('aria-hidden', 'true'); word.style.cssText = 'display:inline-block;white-space:nowrap';
      [...w].forEach(c => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.display = 'inline-block'; word.appendChild(s); });
      hi.appendChild(word); if (wi < arr.length - 1) hi.appendChild(document.createTextNode(' '));
    });
    const chars = hi.querySelectorAll('.ch'), chips = $$('#exs .chip');
    g.killTweensOf([logo, chars, chips]);
    const d = first ? .9 : 0, tl = g.timeline({ delay: d });
    if (first) {
      tl.from(logo, { y: -260, rotation: -35, scale: .3, opacity: 0, duration: 1.8, ease: 'elastic.out(1,.42)' }, 0)
        .from(chars, { y: 90, rotationX: -90, opacity: 0, scale: .4, transformOrigin: '50% 100%', duration: 1.1, ease: 'back.out(2.2)', stagger: { each: .035, from: 'start' } }, .25)
        .fromTo(chars, { textShadow: '0 0 0 rgba(160,190,255,0)' }, { textShadow: '0 0 28px rgba(160,190,255,.9)', duration: .5, stagger: { each: .035, yoyo: true, repeat: 1 }, ease: 'sine.inOut' }, .5)
        .from(chips, { y: 60, scale: .6, opacity: 0, duration: 1, ease: 'back.out(2)', stagger: .09, clearProps: 'transform,opacity' }, .8);
    } else {
      tl.from(logo, { scale: .6, opacity: 0, rotation: -12, duration: 1, ease: 'elastic.out(1,.5)' }, 0)
        .from(chars, { y: 30, opacity: 0, duration: .5, ease: 'power3.out', stagger: .02 }, .1)
        .from(chips, { y: 24, opacity: 0, duration: .5, ease: 'power3.out', stagger: .06, clearProps: 'transform,opacity' }, .2);
    }
    // logo mengambang tanpa henti
    tl.add(() => g.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } })
      .fromTo(logo, { y: 0, rotation: -2 }, { y: -12, rotation: 3, duration: 2.6 }), first ? 1.9 : 1);
    first = false;
  }

  /* ============ 6. Gelembung pesan: melesat & memantul ============ */
  let nB = 0, rst = null;
  function bubble(el, role) {
    const delay = Math.min(nB++, 8) * .06; if (!rst) rst = g.delayedCall(.06, () => { nB = 0; rst = null; });
    const u = role === 'user';
    g.from(el, { x: u ? 70 : -70, y: 26, scale: .45, opacity: 0, transformOrigin: u ? '100% 100%' : '0% 100%', duration: 1, delay, ease: 'elastic.out(1,.6)', clearProps: 'transform,opacity' });
    sweep(el, delay + .2);
  }

  // tiga titik "berpikir" bergelombang
  function dots(el) {
    const s = el.querySelectorAll('.dots span'); if (!s.length) return;
    const tl = g.timeline({ repeat: -1, onRepeat() { if (!document.contains(s[0])) this.kill(); } });
    tl.to(s, { y: -10, scale: 1.4, duration: .28, ease: 'power2.out', stagger: .11 })
      .to(s, { y: 0, scale: 1, duration: .5, ease: 'bounce.out', stagger: .11 }, .28);
    const t = el.querySelector('.think');
    if (t) g.fromTo(t, { opacity: .45 }, { opacity: 1, duration: .9, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }

  // riwayat: baris baru muncul bergantian
  const seen = new Set();
  function list(hl) {
    const fresh = [...hl.querySelectorAll('.hit')].filter(h => { const id = h.dataset.id; if (seen.has(id)) return false; seen.add(id); return true; });
    if (fresh.length) g.from(fresh, { x: -30, opacity: 0, scale: .92, duration: .7, ease: 'back.out(2)', stagger: .05, clearProps: 'transform,opacity' });
  }

  // kirim: komposer berdenyut
  function send() { const c = $('.cbox'); pulse(c, 2.8); sweep(c); g.fromTo(c, { y: 0 }, { y: -6, duration: .12, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' }); }

  /* ============ 7. Panel melayang: menu, palet, toast, sidebar ============ */
  function watch(sel, fn) {
    const el = $(sel); if (!el) return;
    let was = el.classList.contains('on');
    new MutationObserver(() => { const now = el.classList.contains('on'); if (now && !was) fn(el); was = now; }).observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  watch('#mm', el => {
    g.fromTo(el, { scale: .55, y: 26, opacity: 0, transformOrigin: '100% 100%' }, { scale: 1, y: 0, opacity: 1, duration: 1, ease: 'elastic.out(1,.55)', clearProps: 'transform,opacity', overwrite: 'auto' });
    g.from(el.querySelectorAll('.mi'), { y: 14, opacity: 0, duration: .45, ease: 'power3.out', stagger: .025, delay: .06, clearProps: 'transform,opacity' });
    pulse(el, 2.4);
  });
  watch('#pal', el => {
    const box = el.querySelector('.pbox');
    g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .3, clearProps: 'opacity', overwrite: 'auto' });
    g.fromTo(box, { scale: .6, y: -50, opacity: 0, transformOrigin: '50% 0%' }, { scale: 1, y: 0, opacity: 1, duration: 1.1, ease: 'elastic.out(1,.6)', clearProps: 'transform,opacity', overwrite: 'auto' });
    g.from(el.querySelectorAll('.pi'), { y: 16, opacity: 0, duration: .45, ease: 'power3.out', stagger: .03, delay: .12, clearProps: 'transform,opacity' });
    pulse(box, 2.8); sweep(box, .15);
  });
  watch('#toast', el => g.fromTo(el, { y: 34, scale: .5, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .9, ease: 'elastic.out(1,.5)', clearProps: 'transform,opacity', overwrite: 'auto' }));

  const body = document.body; let nav0 = body.classList.contains('nav-open'), sb0 = body.classList.contains('nosb');
  new MutationObserver(() => {
    const no = body.classList.contains('nav-open'), sb = body.classList.contains('nosb'), nv = $('#nav');
    if (no && !nav0 && mobile()) {
      g.fromTo(nv, { xPercent: -118, scale: .9, transformOrigin: '0% 50%' }, { xPercent: 0, scale: 1, duration: 1.1, ease: 'elastic.out(1,.62)', clearProps: 'transform', overwrite: 'auto' });
      g.fromTo('#scrim', { opacity: 0 }, { opacity: 1, duration: .4, clearProps: 'opacity' });
      g.from(nv.querySelectorAll('.sbi,.srch,.hit,.prof'), { x: -24, opacity: 0, duration: .5, ease: 'power3.out', stagger: .035, delay: .12, clearProps: 'transform,opacity' });
      pulse(nv, 2.4);
    } else if (!no && nav0) g.set(nv, { clearProps: 'transform' });
    if (!sb && sb0 && !mobile()) {
      g.fromTo(nv, { scale: .88, opacity: 0, x: -50, transformOrigin: '0% 50%' }, { scale: 1, opacity: 1, x: 0, duration: 1.1, ease: 'elastic.out(1,.6)', clearProps: 'transform,opacity', overwrite: 'auto' });
      g.from(nv.querySelectorAll('.sbi,.srch,.hit,.prof'), { x: -24, opacity: 0, duration: .5, ease: 'power3.out', stagger: .035, delay: .1, clearProps: 'transform,opacity' });
      pulse(nv, 2.6);
    }
    nav0 = no; sb0 = sb;
  }).observe(body, { attributes: true, attributeFilter: ['class'] });

  window.FX = { boot, empty, bubble, dots, list, send, pulse };
})();

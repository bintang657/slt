/* Slate · FX — animasi GSAP halus untuk tema Liquid Glass.
   Prinsip: easing lembut (power/expo), tanpa pantulan berlebihan, hanya transform & opacity
   (ramah GPU). Jika GSAP gagal dimuat, semua fungsi no-op dan app tetap normal. */
(function () {
  const g = window.gsap;
  const NOOP = { boot() {}, empty() {}, bubble() {}, dots() {}, list() {}, send() {}, pulse() {} };
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compactScreen = window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const lowMemory = Number(navigator.deviceMemory || 0) > 0 && Number(navigator.deviceMemory) <= 4;
  const lowCore = Number(navigator.hardwareConcurrency || 0) > 0 && Number(navigator.hardwareConcurrency) <= 4;
  if (!g || reducedMotion || compactScreen || saveData || lowMemory || lowCore) {
    document.documentElement.classList.add('fx-lite');
    if (!g) document.documentElement.classList.add('nogsap');
    /* CSS-only motion: short, one-shot transforms and opacity; no pointer tracking,
       no continuously-running background timelines, and no perpetual logo float. */
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fxRise { from { opacity:0; transform:translate3d(0,12px,0) scale(.985) } to { opacity:1; transform:translate3d(0,0,0) scale(1) } }
      @keyframes fxPop { 0% { opacity:0; transform:scale(.96) translate3d(0,6px,0) } 70% { opacity:1; transform:scale(1.008) } 100% { transform:scale(1) } }
      @keyframes fxGlow { 0%,100% { box-shadow:var(--rim) } 50% { box-shadow:var(--rim),0 0 22px rgba(255,255,255,.12) } }
      .fx-lite .bg::before,.fx-lite .bg::after { animation:none!important; filter:none!important; will-change:auto!important }
      .fx-lite .fx-rise { animation:fxRise .38s cubic-bezier(.2,.75,.25,1) both }
      .fx-lite .fx-pop { animation:fxPop .42s cubic-bezier(.2,.75,.25,1) both }
      .fx-lite .fx-glow { animation:fxGlow .65s ease-out both }
      .fx-lite .fx-dot { animation:fxRise .55s ease-in-out infinite alternate; }
      .fx-lite .fx-dot:nth-child(2) { animation-delay:.12s }
      .fx-lite .fx-dot:nth-child(3) { animation-delay:.24s }
      @media(prefers-reduced-motion:reduce) { .fx-lite .fx-rise,.fx-lite .fx-pop,.fx-lite .fx-glow,.fx-lite .fx-dot { animation:none!important } }
    `;
    document.head.appendChild(style);
    const add = (el, cls, delay) => {
      if (!el) return;
      el.classList.remove(cls); void el.offsetWidth;
      if (delay) el.style.animationDelay = delay + 'ms';
      el.classList.add(cls);
      el.addEventListener('animationend', () => { el.classList.remove(cls); el.style.animationDelay=''; }, { once:true });
    };
    const many = (els, cls, step=45) => els.forEach((el,i) => add(el,cls,i*step));
    window.FX = {
      boot() { document.body.classList.add('fx-lite-ready'); add(document.querySelector('header'),'fx-rise'); add(document.querySelector('.bar'),'fx-pop'); },
      empty() { const logo=document.querySelector('.empty .logo'), hi=document.querySelector('.empty .hi'); add(logo,'fx-pop'); add(hi,'fx-rise',70); many([...document.querySelectorAll('#exs .chip')],'fx-rise',45); },
      bubble(el) { add(el,'fx-rise'); },
      dots(el) { el.querySelectorAll('.dots span').forEach(x=>x.classList.add('fx-dot')); },
      list(el) { many([...el.querySelectorAll('.hit')].slice(0,8),'fx-rise',28); },
      send() { add(document.querySelector('.cbox'),'fx-glow'); },
      pulse(el) { add(el,'fx-glow'); }
    };
    return;
  }

  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const R = (a, b) => a + Math.random() * (b - a);
  const GLASS = '#nav,.cbox,.pbox';
  const PRESS = '.chip,.ic,.mode,.sbi,.prof,.mi,.pi,.hit,.acts button,#go';
  const mobile = () => innerWidth <= 760;
  const SOFT = 'power3.out', SMOOTH = 'expo.out';
  const pulse = (el, k) => { if (el && window.LQ && window.LQ.pulse) window.LQ.pulse(el, k); };
  const CLR = 'transform,opacity';

  g.config({ nullTargetWarn: false });
  g.ticker.lagSmoothing(500, 33);

  /* ---------- 1. Latar: gumpalan cahaya melayang pelan ---------- */
  const bg = g.timeline();
  function startBackground() {
    $$('.orb').forEach((o, i) => {
      const drift = () => g.to(o, {
        x: R(-.14, .14) * innerWidth, y: R(-.14, .14) * innerHeight, scale: R(.85, 1.2),
        duration: R(11, 18), ease: 'sine.inOut', onComplete: drift
      });
      bg.add(drift(), 0);
    });
    const lens = $('.lens');
    if (lens) {
      g.set(lens, { xPercent: -50, yPercent: -50, x: innerWidth / 2, y: innerHeight * .4 });
      const qx = g.quickTo(lens, 'x', { duration: 1, ease: 'power3.out' }), qy = g.quickTo(lens, 'y', { duration: 1, ease: 'power3.out' });
      const px = g.quickTo('.orbs', 'x', { duration: 2, ease: 'power2.out' }), py = g.quickTo('.orbs', 'y', { duration: 2, ease: 'power2.out' });
      addEventListener('pointermove', e => {
        qx(e.clientX); qy(e.clientY);
        px((e.clientX / innerWidth - .5) * -28); py((e.clientY / innerHeight - .5) * -28);
      }, { passive: true });
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.documentElement.classList.contains('fx-lite')) return; document.hidden ? bg.pause() : bg.resume(); });
  // penjaga performa: FPS rendah -> latar berhenti, kaca tetap mulus
  (function () {
    let n = 0, t0 = performance.now(), low = 0;
    g.ticker.add(() => {
      if (++n < 90) return;
      const fps = n * 1000 / (performance.now() - t0); n = 0; t0 = performance.now();
      if (document.hidden) return;
      low = fps < 36 ? low + 1 : 0;
      if (low === 2) { bg.pause(); document.documentElement.classList.add('fx-lite'); }
    });
  })();

  /* ---------- 2. Cahaya halus mengikuti pointer di permukaan kaca ---------- */
  let hov = null;
  const setHv = (el, v) => el && g.to(el, { '--hv': v, duration: v ? .35 : .7, ease: 'power2.out', overwrite: 'auto' });
  let tk = 0, te = null;
  function track(e) { // dibatasi 1x per frame agar ringan
    te = e; if (tk) return;
    tk = requestAnimationFrame(() => {
      tk = 0; const el = te.target.closest && te.target.closest(GLASS);
      if (el !== hov) { setHv(hov, 0); hov = el; setHv(hov, 1); }
      if (el) { const r = el.getBoundingClientRect(); el.style.setProperty('--px', (te.clientX - r.left) + 'px'); el.style.setProperty('--py', (te.clientY - r.top) + 'px'); }
    });
  }
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', track, { passive: true });
  document.addEventListener('pointerleave', () => { setHv(hov, 0); hov = null; });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') { setHv(hov, 0); hov = null; } }, { passive: true });
  const sweep = (el, d = 0) => el && g.fromTo(el, { '--sh': '-30%' }, { '--sh': '135%', duration: 1.6, delay: d, ease: 'power2.inOut', overwrite: 'auto' });

  /* ---------- 3. Tekan: mengecil sedikit, kembali lembut ---------- */
  let pressed = null;
  addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest(PRESS); if (!el) return;
    pressed = el; g.to(el, { scale: .96, duration: .18, ease: 'power2.out', overwrite: 'auto' });
  }, { passive: true });
  const release = () => { if (!pressed) return; const el = pressed; pressed = null; g.to(el, { scale: 1, duration: .6, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }); };
  addEventListener('pointerup', release, { passive: true }); addEventListener('pointercancel', release, { passive: true }); addEventListener('dragend', release);

  /* ---------- 4. Pembuka: semua muncul berurutan, tenang ---------- */
  function boot() {
    startBackground();
    const tl = g.timeline({ defaults: { ease: SMOOTH, overwrite: 'auto' } });
    tl.from('.orb', { opacity: 0, scale: .6, duration: 2.4, stagger: .15 }, 0);
    if (!mobile()) tl.from('#nav', { x: -24, opacity: 0, duration: 1.1, clearProps: CLR }, .1);
    tl.from('header', { y: -14, opacity: 0, duration: .9, clearProps: CLR }, .2)
      .from('.bar', { y: 34, opacity: 0, duration: 1.1, clearProps: CLR }, .3)
      .add(() => { pulse($('.cbox'), 1.5); pulse($('#nav'), 1.4); sweep($('.cbox'), .1); sweep($('#nav'), .25); }, .6);
  }

  /* ---------- 5. Sambutan: logo & kata naik pelan, chip menyusul ---------- */
  let first = true, floatTw = null;
  const stopFloat = () => { if (floatTw) { floatTw.kill(); floatTw = null; } };
  function empty() {
    const logo = $('.empty .logo'), hi = $('.empty .hi'); if (!logo || !hi) return;
    const text = hi.textContent; hi.setAttribute('aria-label', text); hi.textContent = '';
    text.split(' ').forEach((w, i, a) => {
      const s = document.createElement('span'); s.className = 'wd'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'display:inline-block'; s.textContent = w; hi.appendChild(s);
      if (i < a.length - 1) hi.appendChild(document.createTextNode(' '));
    });
    const words = hi.querySelectorAll('.wd'), chips = $$('#exs .chip');
    stopFloat(); g.killTweensOf([logo, words, chips]);
    const tl = g.timeline({ delay: first ? .5 : 0, defaults: { ease: SMOOTH } });
    tl.from(logo, { y: 22, scale: .9, opacity: 0, duration: 1.3 }, 0)
      .from(words, { y: 18, opacity: 0, duration: 1, stagger: .09 }, .15)
      .from(chips, { y: 16, opacity: 0, duration: .9, stagger: .07, clearProps: CLR }, .4);
    // logo mengambang sangat pelan
    tl.add(() => { if (document.contains(logo)) floatTw = g.to(logo, { y: -7, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }); }, 1.4);
    first = false;
  }

  /* ---------- 6. Pesan: naik & muncul lembut ---------- */
  let nB = 0, rst = null;
  function bubble(el, role) {
    stopFloat(); // layar sambutan sudah diganti pesan: hentikan animasi logo yang berulang tanpa henti
    const delay = Math.min(nB++, 6) * .05; if (!rst) rst = g.delayedCall(.06, () => { nB = 0; rst = null; });
    g.from(el, { y: 18, x: role === 'user' ? 10 : -10, scale: .97, opacity: 0, transformOrigin: role === 'user' ? '100% 100%' : '0% 100%', duration: .7, delay, ease: SMOOTH, clearProps: CLR });
  }
  function dots(el) {
    const s = el.querySelectorAll('.dots span'); if (!s.length) return;
    const tl = g.timeline({ repeat: -1, onRepeat() { if (!document.contains(s[0])) this.kill(); } });
    tl.to(s, { y: -5, opacity: 1, duration: .35, ease: 'sine.out', stagger: .12 }).to(s, { y: 0, opacity: .45, duration: .45, ease: 'sine.inOut', stagger: .12 }, .35);
    g.set(s, { opacity: .45 });
  }
  const seen = new Set();
  function list(hl) {
    const fresh = [...hl.querySelectorAll('.hit')].filter(h => !seen.has(h.dataset.id) && seen.add(h.dataset.id));
    if (fresh.length) g.from(fresh, { x: -14, opacity: 0, duration: .6, ease: SOFT, stagger: .04, clearProps: CLR });
  }
  const send = () => { const c = $('.cbox'); pulse(c, 1.5); sweep(c); };

  /* ---------- 7. Panel melayang: menu, palet, toast, sidebar ---------- */
  function watch(sel, fn) {
    const el = $(sel); if (!el) return; let was = el.classList.contains('on');
    new MutationObserver(() => { const now = el.classList.contains('on'); if (now && !was) fn(el); was = now; }).observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  watch('#mm', el => {
    g.fromTo(el, { scale: .94, y: 10, opacity: 0, transformOrigin: '100% 100%' }, { scale: 1, y: 0, opacity: 1, duration: .45, ease: 'power3.out', clearProps: CLR, overwrite: 'auto' });
    g.from(el.querySelectorAll('.mi'), { y: 8, opacity: 0, duration: .4, ease: SOFT, stagger: .02, delay: .05, clearProps: CLR });
    pulse(el, 1.4);
  });
  watch('#pal', el => {
    const box = el.querySelector('.pbox');
    g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .3, clearProps: 'opacity', overwrite: 'auto' });
    g.fromTo(box, { scale: .94, y: -14, opacity: 0, transformOrigin: '50% 0%' }, { scale: 1, y: 0, opacity: 1, duration: .55, ease: SMOOTH, clearProps: CLR, overwrite: 'auto' });
    g.from(el.querySelectorAll('.pi'), { y: 10, opacity: 0, duration: .4, ease: SOFT, stagger: .025, delay: .08, clearProps: CLR });
    pulse(box, 1.5);
  });
  watch('#toast', el => g.fromTo(el, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: SOFT, clearProps: CLR, overwrite: 'auto' }));

  const body = document.body; let nav0 = body.classList.contains('nav-open'), sb0 = body.classList.contains('nosb');
  new MutationObserver(() => {
    const no = body.classList.contains('nav-open'), sb = body.classList.contains('nosb'), nv = $('#nav');
    const items = () => g.from(nv.querySelectorAll('.sbi,.srch,.hit,.prof'), { x: -12, opacity: 0, duration: .5, ease: SOFT, stagger: .03, delay: .1, clearProps: CLR });
    if (no && !nav0 && mobile()) {
      g.fromTo(nv, { xPercent: -108 }, { xPercent: 0, duration: .65, ease: 'expo.out', clearProps: 'transform', overwrite: 'auto' });
      g.fromTo('#scrim', { opacity: 0 }, { opacity: 1, duration: .4, clearProps: 'opacity' });
      items(); pulse(nv, 1.4);
    } else if (!no && nav0) g.set(nv, { clearProps: 'transform' });
    if (!sb && sb0 && !mobile()) {
      g.fromTo(nv, { x: -28, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: SMOOTH, clearProps: CLR, overwrite: 'auto' });
      items(); pulse(nv, 1.4);
    }
    nav0 = no; sb0 = sb;
  }).observe(body, { attributes: true, attributeFilter: ['class'] });

  window.FX = { boot, empty, bubble, dots, list, send, pulse };
})();

/* Slate · pemberitahuan dari admin (kartu kaca, banner & layar maintenance) */
(() => {
  const SEEN = 'slate_seen', css = document.createElement('style');
  css.textContent = `.nt{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translate(-50%,-140%);width:min(420px,calc(100vw - 24px));z-index:90;padding:16px 18px;border-radius:24px;background:var(--surf);box-shadow:var(--rim),var(--drop);-webkit-backdrop-filter:var(--lqb);backdrop-filter:var(--lqb);transition:transform .55s cubic-bezier(.2,.9,.2,1);font-family:Onest,sans-serif;color:var(--ink)}
.nt.on{transform:translate(-50%,0)}.nt b{display:block;font:700 15px Sora,sans-serif;margin:0 30px 4px 0}.nt span{display:block;font-size:14px;line-height:1.6;color:var(--mute);white-space:pre-wrap;word-break:break-word}
.nt button{position:absolute;top:10px;right:10px;width:28px;height:28px;border:0;border-radius:50%;background:var(--ctl);box-shadow:var(--rim);color:#fff;cursor:pointer}
.nt.warn{box-shadow:var(--rim),var(--drop),inset 0 0 0 1px rgba(255,209,102,.7)}.nt.ok{box-shadow:var(--rim),var(--drop),inset 0 0 0 1px rgba(110,231,160,.6)}
.mb{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(520px,calc(100vw - 24px));z-index:89;padding:11px 16px;border-radius:999px;text-align:center;font:600 13px Onest,sans-serif;background:var(--surf);box-shadow:var(--rim),var(--drop),inset 0 0 0 1px rgba(255,209,102,.7);-webkit-backdrop-filter:var(--lqb);backdrop-filter:var(--lqb);color:var(--ink)}
.mo{position:fixed;inset:0;z-index:95;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.82);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);text-align:center;color:var(--ink);font-family:Onest,sans-serif}
.mo div{max-width:380px;padding:28px 24px;border-radius:30px;background:var(--surf);box-shadow:var(--rim),var(--drop)}.mo img{width:96px;height:96px;margin-bottom:8px}.mo b{display:block;font:800 22px Sora,sans-serif;margin-bottom:8px}.mo span{font-size:14.5px;line-height:1.65;color:var(--mute);white-space:pre-wrap}`;
  document.head.appendChild(css);
  const el = (c, h) => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; document.body.appendChild(e); return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || 'null'); } catch { return null; } };
  const mark = id => { try { const a = seen() || []; a.push(id); localStorage.setItem(SEEN, JSON.stringify(a.slice(-40))); } catch {} };
  let queue = [], showing = 0, mbar = null, mover = null, mv = '';
  function next() {
    if (showing || !queue.length) return; showing = 1;
    const n = queue.shift(), c = el('nt ' + n.kind, `<button aria-label="Tutup">✕</button>${n.title ? '<b>' + esc(n.title) + '</b>' : ''}<span>${esc(n.body)}</span>`);
    const done = () => { c.classList.remove('on'); mark(n.id); setTimeout(() => { c.remove(); showing = 0; next(); }, 600); };
    c.querySelector('button').onclick = done; requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('on'))); setTimeout(done, 14000);
  }
  function maint(m) {
    const key = (m.mode || 'off') + '|' + (m.v || 0) + '|' + (m.msg || '');
    if (key === mv) return; mv = key;
    mbar && mbar.remove(); mover && mover.remove(); mbar = mover = null;
    const when = m.at ? ' · ' + new Date(m.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    if (m.mode === 'soon') mbar = el('mb', 'Akan ada maintenance' + esc(when) + (m.msg ? ' — ' + esc(m.msg) : ''));
    if (m.mode === 'on') mover = el('mo', `<div><img src="assets/icon.png" alt=""><b>Sedang maintenance</b><span>${esc(m.msg || 'Slate sedang diperbarui. Silakan kembali sebentar lagi.')}</span></div>`);
  }
  async function poll() {
    try {
      const r = await fetch('/api/notice', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json();
      maint(j.maint || {});
      let s = seen();
      if (!s) { s = j.notices.filter(n => Date.now() - n.ts > 864e5).map(n => n.id); localStorage.setItem(SEEN, JSON.stringify(s)); } // pengunjung baru: hanya yang <24 jam
      j.notices.slice().reverse().forEach(n => { if (!s.includes(n.id) && !queue.some(q => q.id === n.id)) queue.push(n); });
      next();
    } catch {}
  }
  poll(); setInterval(poll, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
})();

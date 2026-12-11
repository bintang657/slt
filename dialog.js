/* Slate · dialog kustom (pengganti alert / confirm / prompt bawaan browser) */
(() => {
  const css = document.createElement('style');
  css.textContent = `.dg{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.62);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);opacity:0;transition:opacity .22s}.dg.on{opacity:1}
.dg-card{width:min(380px,100%);box-sizing:border-box;padding:22px 22px 18px;border-radius:28px;background:var(--surf);box-shadow:var(--rim),var(--drop);-webkit-backdrop-filter:var(--lqb);backdrop-filter:var(--lqb);color:var(--ink);font-family:Onest,sans-serif;transform:translateY(14px) scale(.96);transition:transform .32s cubic-bezier(.2,.9,.2,1)}.dg.on .dg-card{transform:none}
.dg-card b{display:block;font:700 18px Sora,sans-serif;margin-bottom:6px}.dg-card p{margin:0;font-size:14.5px;line-height:1.6;color:var(--mute);white-space:pre-wrap;word-break:break-word}
.dg-in{display:block;width:100%;box-sizing:border-box;margin-top:14px;border:0;outline:0;border-radius:16px;background:rgba(255,255,255,.1);box-shadow:inset 0 1px 1px rgba(255,255,255,.2);padding:13px 16px;font:15px Onest,sans-serif;color:var(--ink)}.dg-in:focus{background:rgba(255,255,255,.16)}
.dg-err{min-height:18px;margin-top:8px;font-size:12.5px;color:#ffb4ad}.dg-act{display:flex;gap:10px;justify-content:flex-end;margin-top:14px}
.dg-act button{border:0;cursor:pointer;border-radius:999px;padding:11px 20px;font:600 14px Onest,sans-serif;color:#fff;background:var(--ctl);box-shadow:var(--rim)}.dg-act .ok{background:rgba(255,255,255,.94);color:#111112}.dg-act .ok.bad{background:#ff8a80}`;
  document.head.appendChild(css);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const queue = []; let busy = false;
  const open = o => new Promise(res => { queue.push([o, res]); next(); });
  function next() {
    if (busy || !queue.length) return; busy = true;
    const [o, res] = queue.shift(), prev = document.activeElement, el = document.createElement('div');
    el.className = 'dg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="dg-card">' + (o.title ? '<b>' + esc(o.title) + '</b>' : '') + '<p>' + esc(o.msg) + '</p>' +
      (o.input ? '<input class="dg-in" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(o.value) + '" placeholder="' + esc(o.placeholder) + '" maxlength="' + (o.maxlength || 200) + '"><div class="dg-err"></div>' : '') +
      '<div class="dg-act">' + (o.cancel === false ? '' : '<button data-c type="button">' + esc(o.cancel || 'Batal') + '</button>') + '<button class="ok' + (o.danger ? ' bad' : '') + '" data-o type="button">' + esc(o.ok || 'OK') + '</button></div></div>';
    document.body.appendChild(el);
    const inp = el.querySelector('.dg-in'), er = el.querySelector('.dg-err');
    const done = v => { el.classList.remove('on'); setTimeout(() => { el.remove(); busy = false; try { prev && prev.focus && prev.focus(); } catch {} res(v); next(); }, 220); };
    const cancel = () => done(o.input ? null : o.cancel === false ? undefined : false);
    const submit = () => {
      if (!inp) return done(o.cancel === false ? undefined : true);
      const v = inp.value, bad = o.validate && o.validate(v); if (bad) { er.textContent = bad; inp.focus(); return; } done(v);
    };
    el.addEventListener('click', e => { if (e.target === el) cancel(); else if (e.target.closest('[data-c]')) cancel(); else if (e.target.closest('[data-o]')) submit(); });
    el.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
      else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); submit(); }
      else if (e.key === 'Tab') { const f = [...el.querySelectorAll('input,button')]; if (!f.length) return; const i = f.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length; e.preventDefault(); f[n].focus(); }
    });
    requestAnimationFrame(() => { el.classList.add('on'); (inp || el.querySelector('[data-o]')).focus(); if (inp) inp.select(); });
  }
  window.sdlg = {
    alert: (m, o) => open({ msg: m, cancel: false, ...o }).then(() => {}),
    confirm: (m, o) => open({ msg: m, ...o }),
    prompt: (m, o) => open({ msg: m, input: 1, ...o })
  };
  window.alert = m => { open({ msg: m, cancel: false }); };
})();

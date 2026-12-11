/* Slate · Agent Mode — AI agentic khusus code.
   Agent membaca file Code Editor, bekerja multi-step di server (/api/agent),
   lalu perubahan file bisa diterapkan langsung ke Editor. */
(() => {
  const $ = s => document.querySelector(s);
  const MODE_KEY = 'slate:agent-mode';
  let mode = 'chat';
  try { mode = localStorage.getItem(MODE_KEY) || 'chat'; } catch (_) {}
  let running = false, ac = null, lastChanges = [], applied = new Set();

  const toast = t => { const e = $('#toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---------- CSS (gaya kaca, mengikuti panel Plugins/Code Editor) ----------
  const css = h('style'); css.textContent = `
.agent-panel{width:min(860px,100%)!important}
.agent-task{display:flex;gap:8px;padding:0 22px 12px}
.agent-task textarea{flex:1;min-height:56px;max-height:140px;resize:vertical;border-radius:16px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.26);outline:none;color:var(--ink);font:14px/1.5 Onest,sans-serif;padding:12px 14px}
.agent-task textarea:focus{border-color:rgba(255,255,255,.55)}
.agent-run{flex:none;width:48px;border:0;border-radius:16px;background:rgba(255,255,255,.94);color:#111112;display:grid;place-items:center;cursor:pointer;font-size:18px}
.agent-run[disabled]{background:rgba(255,255,255,.14);color:var(--mute);cursor:default}
.agent-run svg{width:20px;height:20px}
.agent-body{flex:1;min-height:0;overflow:auto;padding:4px 22px 22px}
.agent-empty{text-align:center;color:var(--mute);font-size:13.5px;line-height:1.7;padding:28px 12px}
.agent-plan{margin:4px 0 14px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1)}
.agent-plan b{font:600 12px Onest,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
.agent-plan ol{margin:8px 0 0;padding-left:20px;font-size:13.5px;line-height:1.7;color:#ebebed}
.agent-step{display:flex;gap:11px;padding:9px 12px;border-radius:14px;margin-bottom:6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:13px;line-height:1.5}
.agent-step .n{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.14);font:600 11px Onest,sans-serif}
.agent-step .t{flex:1;min-width:0}
.agent-step .t b{font-weight:600}
.agent-step .t small{display:block;color:var(--mute);font-size:12px;margin-top:2px;word-break:break-word}
.agent-step.err{border-color:rgba(255,120,110,.5)}
.agent-step.err .n{background:rgba(255,120,110,.25)}
.agent-step .spin{display:inline-block;width:12px;height:12px;border-radius:50%;border:2px solid rgba(255,255,255,.25);border-top-color:#fff;animation:plgspin .8s linear infinite;vertical-align:-2px;margin-right:6px}
.agent-files{margin:14px 0 6px}
.agent-files h3{font:600 12px Onest,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:0 0 8px}
.agent-file{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);margin-bottom:6px;font-size:13px}
.agent-file .badge{flex:none;padding:3px 9px;border-radius:999px;font:600 10.5px Onest,sans-serif;letter-spacing:.04em;text-transform:uppercase}
.agent-file .badge.create{background:rgba(155,231,176,.2);color:#9be7b0}
.agent-file .badge.edit,.agent-file .badge.write{background:rgba(143,208,255,.2);color:#8fd0ff}
.agent-file .badge.delete{background:rgba(255,120,110,.2);color:#ffb4ad}
.agent-file .p{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.agent-file .p small{display:block;font-weight:400;color:var(--mute);font-size:11.5px}
.agent-file button{flex:none;border:0;background:rgba(255,255,255,.92);color:#111112;border-radius:999px;padding:7px 14px;font:600 12px Onest,sans-serif;cursor:pointer}
.agent-file button[disabled]{background:rgba(255,255,255,.14);color:var(--mute);cursor:default}
.agent-answer{margin-top:14px;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);font-size:14px;line-height:1.7;white-space:pre-wrap;word-break:break-word}
.agent-applyall{width:100%;margin-top:12px;border:0;border-radius:14px;background:rgba(255,255,255,.94);color:#111112;padding:13px;font:600 14px Onest,sans-serif;cursor:pointer}
.agent-applyall[disabled]{background:rgba(255,255,255,.14);color:var(--mute);cursor:default}
@media(max-width:640px){.agent-task,.agent-body{padding-left:16px;padding-right:16px}}`;
  document.head.appendChild(css);

  // ---------- Panel ----------
  const layer = h('section', 'skills-layer'); layer.id = 'agent-layer'; layer.setAttribute('aria-label', 'Agent');
  layer.innerHTML = '<div class="skills-panel agent-panel" role="dialog" aria-modal="true" aria-labelledby="agent-title">' +
    '<div class="skills-head"><div class="sh-copy"><h2 id="agent-title">Agent</h2></div><button class="ic" id="agent-close" aria-label="Tutup">×</button></div>' +
    '<div class="agent-task"><textarea id="agent-q" placeholder="Tulis tugas coding… mis. \"Buatkan halaman login dengan validasi\" atau \"Perbaiki error di script.js\"" aria-label="Tugas agent"></textarea>' +
    '<button class="agent-run" id="agent-run" aria-label="Jalankan agent"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg></button></div>' +
    '<div class="agent-body" id="agent-body"><div class="agent-empty">Agent bekerja di file Code Editor kamu.<br>Buka Code Editor, tulis tugas, lalu tekan ▶. Perubahan bisa diterapkan langsung ke Editor.</div></div></div>';
  document.body.appendChild(layer);
  const body = $('#agent-body'), qIn = $('#agent-q'), runBtn = $('#agent-run');

  const open = () => { layer.classList.add('open'); setTimeout(() => qIn.focus(), 50); };
  const close = () => layer.classList.remove('open');
  $('#agent-close').onclick = close;
  layer.addEventListener('click', e => { if (e.target === layer) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('open')) close(); });

  const TOOL_LABEL = { list_files: 'Daftar file', read_file: 'Baca file', write_file: 'Tulis file', edit_file: 'Edit file', delete_file: 'Hapus file', search_code: 'Cari kode', analyze_file: 'Analisis file', plan: 'Buat rencana', finish: 'Selesai' };
  const ACT_LABEL = { create: 'Baru', edit: 'Edit', write: 'Tulis', delete: 'Hapus' };

  function stepEl(n, tool, args) {
    const d = h('div', 'agent-step');
    const detail = args && args.path ? args.path : args && args.pattern ? '"' + args.pattern + '"' : args && args.chars ? args.chars + ' karakter' : '';
    d.innerHTML = '<span class="n">' + n + '</span><div class="t"><b>' + esc(TOOL_LABEL[tool] || tool) + '</b><small><span class="spin"></span>' + esc(detail) + '</small></div>';
    return d;
  }

  function getFiles() {
    if (window.IDE && typeof window.IDE.getFiles === 'function') return window.IDE.getFiles();
    return null;
  }

  function applyChange(c) {
    if (!window.IDE) { toast('Code Editor belum tersedia'); return false; }
    const files = window.IDE.getFiles() || {};
    if (c.action === 'delete') delete files[c.path];
    else files[c.path] = c.content;
    window.IDE.setFiles(files, c.path);
    applied.add(c.path);
    return true;
  }

  function renderChanges() {
    const old = body.querySelector('.agent-files'); if (old) old.remove();
    const oldBtn = body.querySelector('.agent-applyall'); if (oldBtn) oldBtn.remove();
    if (!lastChanges.length) return;
    const wrap = h('div', 'agent-files');
    wrap.append(h('h3', '', 'Perubahan file (' + lastChanges.length + ')'));
    lastChanges.forEach(c => {
      const d = h('div', 'agent-file');
      const sz = c.content == null ? '' : (c.content.length < 1024 ? c.content.length + ' B' : Math.round(c.content.length / 1024) + ' KB');
      d.innerHTML = '<span class="badge ' + esc(c.action) + '">' + esc(ACT_LABEL[c.action] || c.action) + '</span>' +
        '<span class="p">' + esc(c.path) + '<small>' + esc(sz) + '</small></span>';
      const b = h('button', '', applied.has(c.path) ? '✓ Diterapkan' : 'Terapkan');
      if (applied.has(c.path)) b.disabled = true;
      b.onclick = () => { if (applyChange(c)) { b.disabled = true; b.textContent = '✓ Diterapkan'; toast('Diterapkan ke Editor'); } };
      d.append(b); wrap.append(d);
    });
    body.append(wrap);
    const all = h('button', 'agent-applyall', 'Terapkan semua ke Code Editor');
    all.onclick = () => {
      let n = 0;
      lastChanges.forEach(c => { if (!applied.has(c.path) && applyChange(c)) n++; });
      renderChanges();
      toast(n ? n + ' file diterapkan' : 'Semua sudah diterapkan');
      if (window.IDE && window.IDE.open) window.IDE.open();
    };
    body.append(all);
  }

  async function run(task) {
    task = String(task || '').trim();
    if (!task) return toast('Tulis tugas dulu');
    if (running) return;
    const files = getFiles();
    if (!files || !Object.keys(files).length) { toast('Buka Code Editor dulu — agent bekerja di file Editor'); return; }
    running = true; ac = new AbortController(); lastChanges = []; applied = new Set();
    runBtn.disabled = true;
    body.innerHTML = '';
    const ans = h('div', 'agent-answer'); ans.style.display = 'none'; body.append(ans);
    let curStep = null, answerText = '';
    try {
      const r = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal, body: JSON.stringify({ task, files }) });
      if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Kode ' + r.status); }
      const rd = r.body.getReader(), dc = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dc.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!chunk.startsWith('data:')) continue;
          let ev; try { ev = JSON.parse(chunk.slice(5).trim()); } catch (_) { continue; }
          if (ev.type === 'plan' && Array.isArray(ev.steps)) {
            const p = h('div', 'agent-plan'); p.innerHTML = '<b>Rencana</b><ol>' + ev.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
            body.insertBefore(p, ans);
          } else if (ev.type === 'step') {
            curStep = stepEl(ev.step, ev.tool, ev.args); body.insertBefore(curStep, ans);
          } else if (ev.type === 'result') {
            if (curStep) {
              curStep.classList.toggle('err', !ev.ok);
              const sm = curStep.querySelector('small');
              sm.innerHTML = esc(ev.summary || '');
              curStep = null;
            }
          } else if (ev.type === 'token') {
            answerText += ev.text; ans.style.display = ''; ans.textContent = answerText;
          } else if (ev.type === 'done') {
            lastChanges = Array.isArray(ev.changes) ? ev.changes : [];
            if (Array.isArray(ev.plan) && ev.plan.length && !body.querySelector('.agent-plan')) {
              const p = h('div', 'agent-plan'); p.innerHTML = '<b>Rencana</b><ol>' + ev.plan.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
              body.insertBefore(p, ans);
            }
            renderChanges();
          } else if (ev.type === 'error') {
            throw new Error(ev.message || 'Agent gagal');
          }
          body.scrollTop = body.scrollHeight;
        }
      }
      if (!answerText && !lastChanges.length) toast('Agent selesai tanpa perubahan');
    } catch (e) {
      if (e.name === 'AbortError') toast('Agent dihentikan');
      else { const d = h('div', 'agent-step err'); d.innerHTML = '<span class="n">!</span><div class="t"><b>Gagal</b><small>' + esc(e.message) + '</small></div>'; body.insertBefore(d, ans); }
    } finally {
      running = false; runBtn.disabled = false;
    }
  }

  runBtn.onclick = () => running ? ac.abort() : run(qIn.value);
  qIn.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(qIn.value); } });

  // ---------- Mode toggle di komposer ----------
  function setMode(m) {
    mode = m === 'agent' ? 'agent' : 'chat';
    try { localStorage.setItem(MODE_KEY, mode); } catch (_) {}
    document.querySelectorAll('.agent-mode-btn').forEach(b => {
      const on = b.dataset.m === mode;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    const lbl = document.querySelector('.mode-label');
    if (lbl) lbl.textContent = mode === 'agent' ? 'Agent' : 'Code';
    const q = $('#q'); if (q) q.placeholder = mode === 'agent' ? 'Tulis tugas untuk Agent… (bekerja di file Code Editor)' : 'Tulis pesan atau lampirkan file…';
  }
  window.AGENT = {
    isAgentMode: () => mode === 'agent',
    setMode, run, open, close,
    get running() { return running; }
  };

  // Pasang toggle + tombol sidebar (setelah DOM siap)
  function mount() {
    const lbl = document.querySelector('.mode-label');
    if (lbl && !document.querySelector('.agent-mode-btn')) {
      const wrap = document.createElement('span');
      wrap.style.cssText = 'display:inline-flex;gap:4px;margin-right:auto;align-items:center';
      lbl.style.marginRight = '0';
      const mk = (m, t) => { const b = h('button', 'chip agent-mode-btn', t); b.type = 'button'; b.dataset.m = m; b.setAttribute('aria-pressed', 'false'); b.onclick = () => setMode(m); return b; };
      wrap.append(mk('chat', 'Chat'), mk('agent', 'Agent'));
      lbl.replaceWith(wrap);
      const st = document.createElement('style');
      st.textContent = '.agent-mode-btn{padding:5px 11px;font-size:12px}.agent-mode-btn.on{background:rgba(255,255,255,.92);color:#111112;font-weight:600}';
      document.head.appendChild(st);
    }
    const sk = $('#nc2');
    if (sk && !$('#agent-nav')) {
      const b = document.createElement('button'); b.className = sk.className; b.id = 'agent-nav';
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/></svg>Agent';
      b.onclick = open;
      const ideBtn = $('#ide-nav');
      if (ideBtn) ideBtn.after(b); else sk.after(b);
    }
    setMode(mode);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

/* Slate · Code Editor — edit & jalankan HTML/CSS/JS secara real time (tanpa library luar) */
(() => {
  const KEY = 'slate_ide', ext = n => (n.split('.').pop() || '').toLowerCase();
  const DEF = {
    'index.html': '<!DOCTYPE html>\n<html lang="id">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Halo, Slate</h1>\n  <button id="btn">Klik: 0</button>\n  <script src="script.js"></script>\n</body>\n</html>\n',
    'style.css': 'body {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-content: center;\n  gap: 14px;\n  text-align: center;\n  font-family: system-ui, sans-serif;\n  background: #0b0b12;\n  color: #fff;\n}\nbutton {\n  padding: 12px 24px;\n  border: 0;\n  border-radius: 99px;\n  font-size: 16px;\n}\n',
    'script.js': 'let n = 0;\nbtn.onclick = () => {\n  btn.textContent = "Klik: " + ++n;\n  console.log("klik", n);\n};\n'
  };
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  if (!st || !st.files || !Object.keys(st.files).length) st = { files: { ...DEF }, active: 'index.html' };
  if (st.files[st.active] == null) st.active = Object.keys(st.files)[0];
  let live = true, cons = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const deb = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sp = (c, m) => '<span class="ix' + c + '">' + m + '</span>';
  const KW = 'const|let|var|function|return|if|else|for|while|do|new|class|extends|import|export|from|default|async|await|try|catch|finally|throw|switch|case|break|continue|typeof|instanceof|of|in|this|true|false|null|undefined';
  const RX = {
    js: [new RegExp('(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|\\b(' + KW + ')\\b|\\b(\\d+\\.?\\d*)\\b', 'g'), ['c', 's', 'k', 'n']],
    css: [/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([\w-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|-?\d+\.?\d*(?:px|em|rem|%|vh|vw|s|ms|deg)?)|(@[\w-]+)/g, ['c', 's', 'p', 'n', 'k']],
    html: [/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([\w-]+)|("[^"\n]*"|'[^'\n]*')|\b([\w-]+)(?==)/g, null]
  };
  function hl(text, lang) {
    const t = esc(text), r = RX[lang === 'json' ? 'js' : lang]; if (!r) return t;
    if (lang === 'html') return t.replace(r[0], (m, c, b, tg, s, a) => c ? sp('c', m) : b ? b + sp('t', tg) : s ? sp('s', m) : sp('a', m));
    return t.replace(r[0], (m, ...g) => { const i = g.findIndex((x, k) => k < r[1].length && x !== undefined); return i < 0 ? m : sp(r[1][i], m); });
  }
  const BOOT = '<script>(()=>{const s=(t,a)=>parent.postMessage({__ide:1,t,m:a.map(x=>{try{return typeof x==="object"?JSON.stringify(x):String(x)}catch{return String(x)}}).join(" ")},"*");["log","info","warn","error"].forEach(k=>{const o=console[k];console[k]=(...a)=>{s(k==="warn"?"warn":k==="error"?"err":"log",a);o.apply(console,a)}});addEventListener("error",e=>s("err",[e.message+" (baris "+e.lineno+")"]));addEventListener("unhandledrejection",e=>s("err",[String(e.reason)]))})()<\/script>';
  function build() {
    const F = st.files, hn = F['index.html'] != null ? 'index.html' : Object.keys(F).find(n => ext(n) === 'html');
    let h = hn ? F[hn] : '<!DOCTYPE html><html><body></body></html>', used = {};
    h = h.replace(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, n) => F[n] != null && ext(n) === 'css' ? (used[n] = 1, '<style>' + F[n] + '</style>') : m);
    h = h.replace(/<script([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi, (m, a, n) => F[n] != null && ext(n) === 'js' ? (used[n] = 1, '<script>' + F[n].replace(/<\/script/gi, '<\\/script') + '<\/script>') : m);
    let extra = '';
    Object.keys(F).forEach(n => { if (used[n] || h.includes(n)) return; if (ext(n) === 'css') extra += '<style>' + F[n] + '</style>'; else if (ext(n) === 'js') extra += '<script>' + F[n].replace(/<\/script/gi, '<\\/script') + '<\/script>'; });
    if (extra) h = /<\/body>/i.test(h) ? h.replace(/<\/body>/i, m => extra + m) : h + extra;
    return /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + BOOT) : BOOT + h;
  }
  // ---------- UI ----------
  const css = document.createElement('style');
  css.textContent = `.ide-panel{width:min(1240px,100%)!important;height:min(880px,calc(100dvh - 28px))}.ide-panel .skills-head{padding:16px 20px}.ide-panel .skills-head h2{font-size:26px!important}
.ide-bar{display:flex;gap:8px;padding:10px 16px 0;overflow-x:auto;flex:none;scrollbar-width:none}.ide-bar::-webkit-scrollbar{display:none}.ide-bar>*{flex:none}
.ide-bar .chip{padding:8px 14px;border-radius:999px;font:500 13px Onest,sans-serif;color:var(--ink);cursor:pointer;border:0}.ide-bar .chip.on{background:rgba(255,255,255,.94);color:#12143a;font-weight:600}
.ide-main{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px 16px 12px}
.ide-ed,.ide-pv{min-width:0;min-height:0;border-radius:18px;background:rgba(0,0,0,.5);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);overflow:hidden;display:flex}.ide-ed{flex-direction:row}.ide-pv{flex-direction:column;background:rgba(255,255,255,.04)}
.ide-ln,.ide-hl,.ide-ta{margin:0;border:0;padding:12px;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;tab-size:2;white-space:pre;letter-spacing:0}
.ide-ln{flex:none;width:46px;box-sizing:border-box;text-align:right;color:var(--mute);overflow:hidden;padding-left:4px;padding-right:8px;user-select:none;opacity:.7}
.ide-wrap{position:relative;flex:1;min-width:0}.ide-hl,.ide-ta{position:absolute;inset:0;width:100%;height:100%;box-sizing:border-box}
.ide-hl{overflow:hidden;pointer-events:none;color:#e8eaf6}.ide-ta{background:transparent;-webkit-text-fill-color:transparent;color:transparent;caret-color:#fff;resize:none;outline:0;overflow:auto}.ide-ta::selection{background:rgba(120,140,255,.45)}
.ixc{color:#7d8399;font-style:italic}.ixs{color:#9be7b0}.ixk{color:#c9b6ff}.ixn{color:#ffcf8a}.ixt{color:#8fd0ff}.ixa{color:#ffb3c7}.ixp{color:#8fd0ff}
.ide-pv iframe{flex:1;min-height:0;width:100%;border:0;background:#fff}.ide-con{flex:none;height:96px;overflow:auto;padding:8px 12px;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:var(--mute);border-top:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.5);white-space:pre-wrap;word-break:break-word}.ide-con .e{color:#ff9a90}.ide-con .w{color:#ffd166}
.ide-vt{display:none}.ide-keys .chip{min-width:38px;text-align:center;font-family:ui-monospace,Menlo,monospace!important}
.cp.ed{right:62px}.skills-bulk.on{background:rgba(255,255,255,.94);color:#12143a}
@media(max-width:800px){.ide-main{grid-template-columns:1fr;padding:10px 10px 10px}.ide-main[data-v=code] .ide-pv,.ide-main[data-v=pre] .ide-ed{display:none}.ide-vt{display:flex}.ide-bar{padding:10px 10px 0}}`;
  document.head.appendChild(css);
  const layer = document.createElement('div'); layer.className = 'skills-layer'; layer.id = 'ide'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<div class="skills-panel ide-panel"><div class="skills-head"><div class="sh-copy"><h2>Code Editor</h2></div><button class="ic" id="ide-x" aria-label="Tutup">×</button></div>' +
    '<div class="ide-bar ide-vt" id="ide-vt"><button class="chip on" data-v="code">Kode</button><button class="chip" data-v="pre">Pratinjau</button></div>' +
    '<div class="ide-bar" id="ide-tabs"></div>' +
    '<div class="ide-bar"><button class="skills-bulk" id="ide-add">+ File</button><button class="skills-bulk" id="ide-del">Hapus</button><button class="skills-bulk" id="ide-dl">Unduh</button><button class="skills-bulk" id="ide-ask">Tanya AI</button><button class="skills-bulk on" id="ide-live">Live: ON</button><button class="skills-bulk" id="ide-run">Jalankan</button><button class="skills-bulk" id="ide-rst">Reset</button></div>' +
    '<div class="ide-bar ide-keys" id="ide-keys"></div>' +
    '<div class="ide-main" id="ide-main" data-v="code"><div class="ide-ed"><pre class="ide-ln" id="ide-ln"></pre><div class="ide-wrap"><pre class="ide-hl" id="ide-hl"></pre><textarea class="ide-ta" id="ide-ta" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Editor kode"></textarea></div></div>' +
    '<div class="ide-pv"><iframe id="ide-fr" sandbox="allow-scripts allow-modals allow-forms" title="Pratinjau"></iframe><div class="ide-con" id="ide-con"></div></div></div></div>';
  document.body.appendChild(layer);
  const $ = s => layer.querySelector(s), ta = $('#ide-ta'), hlEl = $('#ide-hl'), ln = $('#ide-ln'), fr = $('#ide-fr'), con = $('#ide-con'), main = $('#ide-main');
  const toast = t => { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2000); };
  function paint() {
    const v = ta.value; hlEl.innerHTML = hl(v, ext(st.active)) + '\n';
    const n = v.split('\n').length; if (ln.dataset.n != n) { ln.dataset.n = n; ln.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
    hlEl.scrollTop = ln.scrollTop = ta.scrollTop; hlEl.scrollLeft = ta.scrollLeft;
  }
  function tabs() {
    $('#ide-tabs').innerHTML = Object.keys(st.files).map(n => '<button class="chip' + (n === st.active ? ' on' : '') + '" data-f="' + esc(n) + '">' + esc(n) + '</button>').join('');
  }
  function show(n) { st.active = n; ta.value = st.files[n]; tabs(); paint(); save(); }
  function clog(t, m) { cons.push([t, m]); if (cons.length > 80) cons.shift(); con.innerHTML = cons.map(c => '<div class="' + (c[0] === 'err' ? 'e' : c[0] === 'warn' ? 'w' : '') + '">' + (c[0] === 'err' ? '✕ ' : '› ') + esc(c[1]) + '</div>').join(''); con.scrollTop = 1e9; }
  function run() { cons = []; con.innerHTML = ''; fr.srcdoc = build(); }
  const runD = deb(run, 350), saveD = deb(save, 400);
  window.addEventListener('message', e => { if (e.source === fr.contentWindow && e.data && e.data.__ide) clog(e.data.t, e.data.m); });
  const upd = () => { st.files[st.active] = ta.value; paint(); saveD(); if (live) runD(); };
  ta.addEventListener('input', upd);
  ta.addEventListener('scroll', () => { hlEl.scrollTop = ln.scrollTop = ta.scrollTop; hlEl.scrollLeft = ta.scrollLeft; }, { passive: true });
  const ins = (t, back = 0) => { ta.focus(); if (!document.execCommand('insertText', false, t)) ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back); upd(); };
  ta.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, pr = v[a - 1] || '', nx = v[b] || '';
    if (e.key === 'Tab') { e.preventDefault(); ins('  '); return; }
    if (e.key === 'Enter') {
      e.preventDefault(); const ind = (v.slice(v.lastIndexOf('\n', a - 1) + 1, a).match(/^\s*/) || [''])[0], open = '{(['.includes(pr), close = '})]'.includes(nx) && nx;
      if (open && close) ins('\n' + ind + '  \n' + ind, ind.length + 1); else ins('\n' + ind + (open ? '  ' : '')); return;
    }
    const P = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
    if (P[e.key] && a === b) {
      const q = /["'`]/.test(e.key);
      if (q && nx === e.key) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); return; }
      if (q && /\w/.test(pr)) return; e.preventDefault(); ins(e.key + P[e.key], 1); return;
    }
    if (')]}'.includes(e.key) && a === b && nx === e.key) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); return; }
    if (e.key === 'Backspace' && a === b && P[pr] && P[pr] === nx) { e.preventDefault(); ta.setSelectionRange(a - 1, a + 1); document.execCommand('delete'); upd(); }
  });
  const KEYS = [['⇥', '  ', 0], ['{}', '{}', 1], ['()', '()', 1], ['[]', '[]', 1], ['<>', '<>', 1], ['"', '""', 1], ["'", "''", 1], ['`', '``', 1], [';', ';', 0], [':', ':', 0], ['=', '=', 0], ['/', '/', 0], ['.', '.', 0]];
  $('#ide-keys').innerHTML = KEYS.map((k, i) => '<button class="chip" data-k="' + i + '">' + esc(k[0]) + '</button>').join('');
  $('#ide-keys').addEventListener('mousedown', e => e.preventDefault());
  $('#ide-keys').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { const k = KEYS[+b.dataset.k]; ins(k[1], k[2]); } };
  $('#ide-tabs').onclick = e => { const b = e.target.closest('[data-f]'); if (b) show(b.dataset.f); };
  $('#ide-vt').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; main.dataset.v = b.dataset.v; $('#ide-vt').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); if (b.dataset.v === 'pre') run(); };
  $('#ide-add').onclick = async () => {
    const n = await sdlg.prompt('Gunakan ekstensi .html .css .js .json atau .txt', { title: 'File baru', placeholder: 'mis. app.js atau tema.css', ok: 'Buat', maxlength: 40,
      validate: v => { v = v.trim(); return !/^[\w.-]{1,40}\.(html|css|js|json|txt)$/i.test(v) ? 'Nama tidak valid' : st.files[v] != null ? 'File sudah ada' : ''; } });
    if (n == null) return; st.files[n.trim()] = ''; show(n.trim()); ta.focus();
  };
  $('#ide-del').onclick = async () => {
    if (Object.keys(st.files).length < 2) return toast('Minimal satu file');
    if (!await sdlg.confirm('File ' + st.active + ' akan dihapus dari editor.', { title: 'Hapus file?', ok: 'Hapus', danger: true })) return;
    delete st.files[st.active]; show(Object.keys(st.files)[0]); run();
  };
  $('#ide-dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })); a.download = st.active; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('#ide-ask').onclick = () => {
    const q = document.getElementById('q'); if (!q) return; close();
    q.value = 'Bantu perbaiki dan kembangkan kode ' + st.active + ' berikut:\n```\n' + ta.value + '\n```\n'; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus();
  };
  $('#ide-live').onclick = e => { live = !live; e.currentTarget.textContent = 'Live: ' + (live ? 'ON' : 'OFF'); e.currentTarget.classList.toggle('on', live); if (live) run(); };
  $('#ide-run').onclick = () => { run(); if (matchMedia('(max-width:800px)').matches) $('#ide-vt [data-v=pre]').click(); };
  $('#ide-rst').onclick = async () => { if (!await sdlg.confirm('Semua file akan diganti dengan contoh awal.', { title: 'Reset editor?', ok: 'Reset', danger: true })) return; st = { files: { ...DEF }, active: 'index.html' }; show('index.html'); run(); };
  function open() { layer.classList.add('open'); layer.setAttribute('aria-hidden', 'false'); show(st.active); run(); }
  function close() { layer.classList.remove('open'); layer.setAttribute('aria-hidden', 'true'); fr.srcdoc = ''; save(); }
  $('#ide-x').onclick = close; layer.addEventListener('click', e => { if (e.target === layer) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('open')) close(); });
  // Tombol di sidebar
  const sk = document.getElementById('skill-nav');
  if (sk) { const b = document.createElement('button'); b.className = sk.className; b.id = 'ide-nav'; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>Code'; b.onclick = open; sk.after(b); }
  // Tombol "Editor" pada blok kode di chat
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (!b) return;
    const code = b.parentElement.querySelector('code').textContent, c = code.trim();
    const lang = /^<(!doctype|html|head|body|div|section|main|h\d|p|a|ul|button|form|svg|script|style)\b/i.test(c) ? 'html' : (/[{;]/.test(c) && /^[\s\S]*?[\w.#@*\[\]>:-]+\s*\{[^}]*:[^}]*\}/.test(c) && !/\b(function|const|let|var|=>)\b/.test(c)) ? 'css' : 'js';
    const f = lang === 'html' ? 'index.html' : lang === 'css' ? 'style.css' : 'script.js';
    st.files[f] = code; st.active = f; open();
  });
})();

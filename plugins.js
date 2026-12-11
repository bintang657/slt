/* Slate · Plugins: cari (GitHub/npm/Hacker News/web), pasang, dan pakai plugin (skill, command, agent).
   Plugin disimpan di browser (localStorage). Hanya teks; tidak ada kode plugin yang dijalankan. */
(() => {
  const KEY = 'slate:plugins:v1', MAX = 30;
  const $ = s => document.querySelector(s);
  let installed = [];
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); installed = (Array.isArray(v) ? v : []).filter(p => p && typeof p.id === 'string' && Array.isArray(p.items)); } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(installed)); return true; } catch (_) { toast('Penyimpanan browser penuh. Hapus plugin lain dulu.'); return false; } };
  let tt = 0;
  const toast = t => { const e = $('#toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2400); };
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ago = iso => { const d = (Date.now() - Date.parse(iso)) / 864e5; if (!(d >= 0)) return ''; return d < 1 ? 'hari ini' : d < 30 ? Math.floor(d) + ' hari lalu' : d < 365 ? Math.floor(d / 30) + ' bln lalu' : Math.floor(d / 365) + ' thn lalu'; };
  const safeUrl = u => /^https:\/\//i.test(u) ? u : '';

  // ---------- Pencocokan ke chat (dipakai app.js) ----------
  const STOP = new Set('yang dan atau untuk dari dengan pada dalam ke di ini itu saya kamu tolong buat bikin ubah tambahkan tambah skill plugin code coding project aplikasi sistem fitur'.split(' '));
  const tokens = v => String(v || '').toLowerCase().match(/[a-z0-9][a-z0-9+#.-]{1,}/g) || [];
  function score(it, words) {
    const name = it.name.toLowerCase(), desc = String(it.description || '').toLowerCase(); let s = 0;
    for (const w of words) { if (name.includes(w)) s += w.length > 4 ? 5 : 3; else if (desc.includes(w)) s += w.length > 4 ? 1.5 : .5; }
    if (name.split(/[-_ :]/).some(x => x.length > 3 && words.includes(x))) s += 2;
    return s;
  }
  const short = p => p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  function pack(text) {
    text = String(text || '').trim(); const on = installed.filter(p => p.enabled);
    if (!text || !on.length) return null;
    const m = text.match(/^\/([\w:.-]+)(?:\s+([\s\S]*))?$/);
    if (m) {
      const want = m[1].toLowerCase(), hit = [];
      for (const p of on) for (const it of p.items) if (it.type === 'command' && (it.name === want || short(p) + ':' + it.name === want)) hit.push(it);
      if (hit.length === 1) {
        const args = (m[2] || '').trim(); let c = hit[0].content;
        c = /\$\{?ARGUMENTS\}?/.test(c) ? c.replace(/\$\{?ARGUMENTS\}?/g, args) : c + (args ? '\n\nArgumen pengguna: ' + args : '');
        return { type: 'command', name: hit[0].name, explicit: true, content: c.slice(0, 18000) };
      }
    }
    const words = [...new Set(tokens(text).filter(w => !STOP.has(w)))]; if (!words.length) return null;
    let best = null, bs = 0;
    for (const p of on) for (const it of p.items) { if (it.type === 'command') continue; const s = score(it, words); if (s > bs) { best = it; bs = s; } }
    return best && bs >= 5 ? { type: best.type, name: best.name, explicit: false, content: best.content } : null;
  }
  window.PLG = { pack, list: () => installed.slice() };

  // ---------- UI ----------
  const css = h('style'); css.textContent = `
#plugins-layer .plg-tabs{display:flex;gap:8px;padding:12px 24px 0}
.plg-tab{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--mute);padding:8px 14px;border-radius:999px;font:600 12px Onest,sans-serif;cursor:pointer}
.plg-tab.on{background:rgba(255,255,255,.92);color:#111112;border-color:#fff}
.plg-chips{display:flex;gap:7px;flex-wrap:wrap;padding:0 24px 8px}
.plg-chip{border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.2);color:var(--mute);padding:5px 11px;border-radius:999px;font:600 11px Onest,sans-serif;cursor:pointer}
.plg-chip.on{background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.4)}
.plg-chip.off{opacity:.45}
.plg-status{padding:0 24px 8px;font-size:11px;color:var(--mute);min-height:14px}
.plg-meta{display:block;margin-top:3px;font-size:10.5px;color:var(--mute);opacity:.85}
.plg-btn{flex:none;border:1px solid rgba(255,255,255,.2);border-radius:999px;padding:7px 12px;background:rgba(255,255,255,.92);color:#111112;font:600 11px Onest,sans-serif;cursor:pointer;text-decoration:none;white-space:nowrap}
.plg-btn.ghost{background:rgba(0,0,0,.2);color:var(--mute)}.plg-btn[disabled]{opacity:.5;cursor:default}
.plg-acts{display:flex;flex-direction:column;gap:6px;align-items:stretch}
#plugins-layer .skills-list .skill-card{cursor:default}
@media(max-width:640px){#plugins-layer .skills-list{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  const layer = h('section', 'skills-layer'); layer.id = 'plugins-layer'; layer.setAttribute('aria-label', 'Plugins');
  layer.innerHTML = '<div class="skills-panel" role="dialog" aria-modal="true" aria-labelledby="plg-title">' +
    '<div class="skills-head"><div class="sh-copy"><h2 id="plg-title">Plugins</h2></div><button class="ic" id="plg-close" aria-label="Tutup">×</button></div>' +
    '<div class="plg-tabs"><button class="plg-tab on" data-t="browse" type="button">Jelajahi</button><button class="plg-tab" data-t="mine" type="button">Terpasang <span id="plg-n">0</span></button></div>' +
    '<div class="skills-tools"><input class="skills-search" id="plg-q" placeholder="Cari plugin, atau tempel owner/repo / URL GitHub…" autocomplete="off"><button class="skills-bulk" id="plg-go" type="button">Cari</button></div>' +
    '<div class="plg-chips" id="plg-chips"></div><div class="plg-status" id="plg-status"></div>' +
    '<div class="skills-list" id="plg-list"></div></div>';
  document.body.appendChild(layer);
  const list = $('#plg-list'), qIn = $('#plg-q'), status = $('#plg-status');
  let tab = 'browse', busy = false, sub = null; const src = { github: 1, npm: 1, hn: 1, reddit: 1, web: 1 }, off = {};
  const NAMES = { github: 'GitHub', npm: 'npm', hn: 'Hacker News', reddit: 'Reddit', web: 'Web & sosial' };

  const chips = $('#plg-chips');
  function drawChips() {
    chips.textContent = '';
    for (const k of Object.keys(src)) {
      const c = h('button', 'plg-chip' + (src[k] ? ' on' : '') + (off[k] ? ' off' : ''), NAMES[k]); c.type = 'button';
      if (off[k]) c.title = 'Opsional: isi BRAVE_API_KEY di Vercel (berbayar/kartu) untuk pencarian web luas';
      c.onclick = () => { src[k] = src[k] ? 0 : 1; drawChips(); }; chips.appendChild(c);
    }
  }
  const myRepo = r => installed.some(p => p.source && p.source.repo.toLowerCase() === String(r || '').toLowerCase() && !p.source.path);
  const card = (title, desc, meta, actions) => {
    const c = h('article', 'skill-card'), info = h('div', 'skill-info');
    info.append(h('b', '', title), h('small', 'skill-description', desc || 'Tanpa deskripsi.')); if (meta) info.append(h('small', 'plg-meta', meta));
    const a = h('div', 'plg-acts'); actions.forEach(x => a.append(x)); c.append(info, a); return c;
  };
  const btn = (t, fn, ghost) => { const b = h('button', 'plg-btn' + (ghost ? ' ghost' : ''), t); b.type = 'button'; b.onclick = fn; return b; };
  const empty = t => { list.textContent = ''; list.append(h('div', 'skills-empty', t)); };

  function drawResults(rs) {
    list.textContent = ''; if (!rs.length) return empty('Tidak ada hasil. Coba kata kunci lain atau tempel URL GitHub langsung.');
    for (const r of rs) {
      const meta = [NAMES[r.source] + (r.via && r.via !== NAMES[r.source] ? ' · ' + r.via : ''), r.stars ? (r.source === 'hn' || r.source === 'reddit' ? r.stars + ' poin' : '★ ' + r.stars) : '', r.updated ? ago(r.updated) : ''].filter(Boolean).join(' · ');
      const acts = [];
      if (r.installable) { const done = myRepo(r.repo); const b = btn(done ? 'Terpasang' : 'Pasang', () => install(r.repo)); if (done) b.disabled = true; acts.push(b); }
      const u = safeUrl(r.url); if (u) { const a = h('a', 'plg-btn ghost', 'Buka ↗'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; acts.push(a); }
      list.append(card(r.title, r.description, meta, acts));
    }
  }
  function drawMarket(d) {
    list.textContent = ''; list.append(card('← Kembali', 'Marketplace ' + d.name + ' berisi ' + d.plugins.length + ' plugin. Pilih satu untuk dipasang.', '', [btn('Kembali', () => { sub = null; render(); }, true)]));
    for (const p of d.plugins) list.append(card(p.name, p.description, p.repo || d.repo, [btn('Pasang', () => p.repo ? install(p.repo) : install(d.repo, p.path, d.ref))]));
  }
  function drawMine() {
    list.textContent = ''; if (!installed.length) return empty('Belum ada plugin terpasang. Buka tab Jelajahi untuk mencari.');
    for (const p of installed) {
      const n = t => p.items.filter(i => i.type === t).length, cmds = p.items.filter(i => i.type === 'command').slice(0, 4).map(i => '/' + i.name).join(' ');
      const meta = [p.source.repo + (p.source.path ? '/' + p.source.path : ''), n('skill') + ' skill', n('command') + ' command', n('agent') + ' agent'].join(' · ') + (cmds ? '  ' + cmds : '');
      const tg = h('button', 'skill-toggle', p.enabled ? 'ON' : 'OFF'); tg.type = 'button'; tg.setAttribute('aria-pressed', String(!!p.enabled));
      tg.onclick = () => { p.enabled = !p.enabled; save(); drawMine(); };
      const del = btn('Hapus', async () => { if (await ask('Hapus plugin "' + p.name + '"?', 'Hapus plugin', 'Hapus', true)) { installed = installed.filter(x => x !== p); save(); counts(); drawMine(); } }, true);
      const c = card(p.name, p.description, meta, [tg, del]); if (p.enabled) c.classList.add('on'); list.append(c);
    }
  }
  const ask = (msg, title, ok, danger) => window.sdlg ? sdlg.confirm(msg, { title, ok, danger }) : Promise.resolve(confirm(msg));
  const counts = () => { $('#plg-n').textContent = installed.length; };

  function render() {
    document.querySelectorAll('.plg-tab').forEach(t => t.classList.toggle('on', t.dataset.t === tab));
    const mine = tab === 'mine';
    layer.querySelector('.skills-tools').style.display = chips.style.display = mine ? 'none' : '';
    status.textContent = ''; counts();
    if (mine) drawMine(); else if (sub) drawMarket(sub); else if (lastResults) drawResults(lastResults); else find();
  }
  let lastResults = null;
  async function find() {
    const raw = qIn.value.trim();
    if (/github\.com\//i.test(raw) || /^[\w.-]+\/[\w.-]+$/.test(raw)) return install(raw);
    const on = Object.keys(src).filter(k => src[k]); if (!on.length) return toast('Pilih minimal satu sumber');
    empty('Mencari di ' + on.map(k => NAMES[k]).join(', ') + '…'); status.textContent = '';
    try {
      const r = await fetch('/api/plugins?q=' + encodeURIComponent(raw) + '&sources=' + on.join(',')); const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Kode ' + r.status);
      lastResults = d.results || []; sub = null; if (tab === 'browse') drawResults(lastResults);
      const bad = Object.entries(d.status || {}).filter(([, v]) => !v.ok);
      for (const [k, v] of bad) if (v.disabled) { off[k] = 1; src[k] = 0; } drawChips();
      status.textContent = bad.length ? bad.map(([k, v]) => NAMES[k] + ': ' + (v.disabled ? 'belum diaktifkan' : v.error)).join(' · ') : '';
    } catch (e) { empty('Gagal mencari: ' + e.message); }
  }
  async function install(ref, path, branch) {
    if (busy) return; busy = true; toast('Membaca plugin…');
    try {
      const r = await fetch('/api/plugins?action=resolve&ref=' + encodeURIComponent(ref) + (path ? '&path=' + encodeURIComponent(path) : '') + (branch ? '&branch=' + encodeURIComponent(branch) : ''));
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Kode ' + r.status);
      if (d.kind === 'marketplace') { if (!d.plugins.length) throw new Error('Marketplace kosong'); sub = d; tab = 'browse'; render(); return; }
      if (d.kind !== 'plugin') throw new Error('Tidak ada skill, command, atau agent yang ditemukan di sana.');
      const n = t => d.items.filter(i => i.type === t).length;
      const msg = [d.name + (d.version ? ' v' + d.version : ''), 'Sumber: ' + d.source.repo + (d.source.path ? '/' + d.source.path : '') + (d.stars ? ' · ★ ' + d.stars : '') + (d.license ? ' · ' + d.license : ''),
        'Berisi: ' + n('skill') + ' skill, ' + n('command') + ' command, ' + n('agent') + ' agent',
        d.skipped.length ? 'Tidak dijalankan: ' + d.skipped.join(', ') : '', d.warnings.length ? 'Peringatan:\n- ' + d.warnings.join('\n- ') : '',
        'Plugin adalah teks pihak ketiga yang memengaruhi jawaban AI. Pasang hanya dari sumber yang kamu percaya.'].filter(Boolean).join('\n');
      if (!(await ask(msg, 'Pasang plugin?', 'Pasang'))) return;
      if (installed.length >= MAX && !installed.some(p => p.id === d.id)) throw new Error('Maksimal ' + MAX + ' plugin. Hapus yang lain dulu.');
      const prev = installed.slice(), rec = Object.assign({}, d, { enabled: true, installedAt: Date.now() }); delete rec.kind;
      installed = installed.filter(p => p.id !== d.id).concat(rec);
      if (!save()) { installed = prev; return; }
      toast('Plugin "' + d.name + '" terpasang'); sub = null; counts(); render();
    } catch (e) { toast('Gagal: ' + e.message); } finally { busy = false; }
  }

  const open = () => { layer.classList.add('open'); render(); if (tab === 'browse') qIn.focus(); };
  const close = () => layer.classList.remove('open');
  $('#plg-close').onclick = close;
  layer.addEventListener('click', e => { if (e.target === layer) close(); });
  layer.querySelectorAll('.plg-tab').forEach(t => t.onclick = () => { tab = t.dataset.t; render(); });
  $('#plg-go').onclick = () => { lastResults = null; sub = null; find(); };
  qIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#plg-go').click(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('open') && !document.querySelector('.dg')) close(); });
  const nav = $('#plugin-nav'); if (nav) nav.onclick = open;
  drawChips(); counts();
})();

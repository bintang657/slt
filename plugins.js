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
  const I = {
    puzzle: '<path d="M10 4a2 2 0 1 1 4 0v1h3a1 1 0 0 1 1 1v3h-1a2 2 0 1 0 0 4h1v3a1 1 0 0 1-1 1h-3v-1a2 2 0 1 0-4 0v1H7a1 1 0 0 1-1-1v-3h1a2 2 0 1 0 0-4H6V6a1 1 0 0 1 1-1h3V4Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', ext: '<path d="M7 17 17 7M8 7h9v9"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/>', check: '<path d="m5 12 5 5 9-10"/>', back: '<path d="M15 6l-6 6 6 6"/>'
  };
  const svg = (k, w) => { const e = document.createElementNS ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : h('span'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('fill', 'none'); e.setAttribute('stroke', 'currentColor'); e.setAttribute('stroke-width', w || 1.8); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('stroke-linejoin', 'round'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = I[k]; return e; };
  const css = h('style'); css.textContent = `
#plugins-layer .skills-head{padding:22px 22px 16px}
.plg-tabs{display:flex;gap:4px;margin:14px 22px 0;padding:4px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08)}
.plg-tab{flex:1;border:0;background:none;color:var(--mute);padding:10px 12px;border-radius:12px;font:600 13px Onest,sans-serif;cursor:pointer;transition:background .2s,color .2s}
.plg-tab.on{background:rgba(255,255,255,.92);color:#111112}.plg-tab em{font-style:normal;opacity:.6;margin-left:4px}
.plg-searchbar{position:relative;margin:14px 22px 0}
.plg-searchbar>svg{position:absolute;left:15px;top:50%;width:18px;height:18px;margin-top:-9px;color:var(--mute);pointer-events:none}
.plg-input{width:100%;box-sizing:border-box;height:48px;padding:0 54px 0 44px;border-radius:16px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.26);outline:none;color:var(--ink);font:15px Onest,sans-serif}
.plg-input:focus{border-color:rgba(255,255,255,.55);box-shadow:0 0 0 3px rgba(255,255,255,.07)}
.plg-go{position:absolute;right:6px;top:6px;width:36px;height:36px;border:0;border-radius:12px;background:rgba(255,255,255,.92);color:#111112;display:grid;place-items:center;cursor:pointer}
.plg-go svg{width:17px;height:17px}
.plg-chips{display:flex;gap:7px;padding:12px 22px 4px;overflow-x:auto;scrollbar-width:none}.plg-chips::-webkit-scrollbar{display:none}
.plg-chip{flex:none;border:1px solid rgba(255,255,255,.14);background:transparent;color:var(--mute);padding:6px 12px;border-radius:999px;font:600 12px Onest,sans-serif;cursor:pointer;transition:all .2s}
.plg-chip.on{background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.38)}
#plugins-layer .skills-list{padding:12px 22px 22px;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}
.plg-card{display:flex;gap:12px;min-width:0;padding:14px;border-radius:20px;border:1px solid rgba(255,255,255,.12);background:linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.03));transition:border-color .2s,background .2s}
.plg-card:hover{border-color:rgba(255,255,255,.24)}.plg-card.on{border-color:rgba(255,255,255,.36);background:linear-gradient(145deg,rgba(255,255,255,.17),rgba(255,255,255,.05))}
.plg-card .skill-mark{width:38px;height:38px;border-radius:12px}
.plg-body{flex:1;min-width:0;display:flex;flex-direction:column}
.plg-name{font:600 14px Onest,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.plg-desc{margin:4px 0 0;font-size:12.5px;line-height:1.5;color:var(--mute);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.plg-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:11px}
.plg-meta{min-width:0;font-size:11px;line-height:1.4;color:var(--mute);opacity:.85;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.plg-acts{display:flex;align-items:center;gap:7px;flex:none}
.plg-btn{height:34px;padding:0 15px;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:#111112;font:600 12px Onest,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.plg-btn svg{width:14px;height:14px}.plg-btn[disabled]{background:rgba(255,255,255,.12);color:var(--mute);cursor:default}
.plg-ico{width:34px;height:34px;border:1px solid rgba(255,255,255,.16);border-radius:50%;background:rgba(0,0,0,.2);color:var(--mute);display:inline-grid;place-items:center;cursor:pointer;text-decoration:none}
.plg-ico:hover{color:#fff;border-color:rgba(255,255,255,.4)}.plg-ico svg{width:15px;height:15px}
.plg-sw{position:relative;width:42px;height:24px;border:0;border-radius:999px;background:rgba(255,255,255,.18);cursor:pointer;transition:background .2s}
.plg-sw::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
.plg-sw[aria-checked=true]{background:#fff}.plg-sw[aria-checked=true]::after{background:#111112;transform:translateX(18px)}
.plg-empty{white-space:pre-line;grid-column:1/-1;text-align:center;padding:44px 16px;color:var(--mute);font-size:13px;line-height:1.6}
.plg-load{display:inline-block;width:18px;height:18px;margin-bottom:10px;border-radius:50%;border:2px solid rgba(255,255,255,.2);border-top-color:#fff;animation:plgspin .8s linear infinite}@keyframes plgspin{to{transform:rotate(360deg)}}
@media(max-width:640px){#plugins-layer .skills-head{padding:18px 16px 12px}.plg-tabs,.plg-searchbar{margin-left:16px;margin-right:16px}.plg-chips{padding-left:16px;padding-right:16px}#plugins-layer .skills-list{padding:12px 16px 18px;grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  const layer = h('section', 'skills-layer'); layer.id = 'plugins-layer'; layer.setAttribute('aria-label', 'Plugins');
  layer.innerHTML = '<div class="skills-panel" role="dialog" aria-modal="true" aria-labelledby="plg-title">' +
    '<div class="skills-head"><div class="sh-copy"><h2 id="plg-title">Plugins</h2></div><button class="ic" id="plg-close" aria-label="Tutup">×</button></div>' +
    '<div class="plg-tabs" role="tablist"><button class="plg-tab on" data-t="browse" type="button" role="tab">Jelajahi</button><button class="plg-tab" data-t="mine" type="button" role="tab">Terpasang<em id="plg-n">0</em></button></div>' +
    '<div class="plg-searchbar"><input class="plg-input" id="plg-q" type="search" placeholder="Cari plugin" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Cari plugin"><button class="plg-go" id="plg-go" type="button" aria-label="Cari"></button></div>' +
    '<div class="plg-chips" id="plg-chips"></div><div class="skills-list" id="plg-list"></div></div>';
  document.body.appendChild(layer);
  const bar = layer.querySelector('.plg-searchbar'); bar.insertBefore(svg('search'), bar.firstChild); $('#plg-go').appendChild(svg('search', 2.2));
  const list = $('#plg-list'), qIn = $('#plg-q'), chips = $('#plg-chips');
  let tab = 'browse', busy = false, sub = null, lastResults = null; const src = { github: 1, npm: 1, hn: 1, reddit: 1 }, avail = {}, off = {};
  const NAMES = { github: 'GitHub', npm: 'npm', hn: 'Hacker News', reddit: 'Reddit', web: 'Web & sosial' };
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '') + 'k' : String(n);
  const ask = (msg, title, ok, danger) => window.sdlg ? sdlg.confirm(msg, { title, ok, danger }) : Promise.resolve(confirm(msg));
  const counts = () => { $('#plg-n').textContent = installed.length; };
  const myRepo = r => installed.some(p => p.source && p.source.repo.toLowerCase() === String(r || '').toLowerCase() && !p.source.path);

  function drawChips() {
    chips.textContent = '';
    for (const k of Object.keys(src)) {
      if (k === 'web' && !avail.web) continue; // chip web hanya muncul bila sumbernya benar-benar aktif
      const c = h('button', 'plg-chip' + (src[k] ? ' on' : ''), NAMES[k]); c.type = 'button'; c.setAttribute('aria-pressed', String(!!src[k]));
      c.onclick = () => { src[k] = src[k] ? 0 : 1; drawChips(); }; chips.appendChild(c);
    }
  }
  const btn = (t, fn, icon) => { const b = h('button', 'plg-btn'); b.type = 'button'; if (icon) b.append(svg(icon, 2.2)); b.append(document.createTextNode(t)); b.onclick = fn; return b; };
  const ico = (k, label, fn) => { const b = h('button', 'plg-ico'); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.append(svg(k)); b.onclick = fn; return b; };
  const card = (title, desc, meta, acts, on) => {
    const c = h('article', 'plg-card' + (on ? ' on' : '')), mark = h('span', 'skill-mark'), body = h('div', 'plg-body'), foot = h('div', 'plg-foot'), a = h('div', 'plg-acts');
    mark.append(svg('puzzle')); acts.forEach(x => a.append(x)); foot.append(h('span', 'plg-meta', meta || ''), a);
    body.append(h('div', 'plg-name', title), h('p', 'plg-desc', desc || 'Tanpa deskripsi.'), foot); c.append(mark, body); return c;
  };
  const empty = (t, spin) => { list.textContent = ''; const e = h('div', 'plg-empty'); if (spin) { e.append(h('div', 'plg-load')); e.append(h('div', '', t)); } else e.textContent = t; list.append(e); };

  function drawResults(rs, partial) {
    list.textContent = ''; if (!rs.length) return empty(partial ? 'Tidak ada hasil. Sebagian sumber sedang tidak bisa diakses, coba lagi sebentar lagi.' : 'Tidak ada hasil. Coba kata kunci lain.');
    for (const r of rs) {
      const meta = [r.via && r.via !== NAMES[r.source] ? r.via : NAMES[r.source], r.stars ? (r.source === 'hn' || r.source === 'reddit' ? r.stars + ' poin' : '★ ' + fmt(r.stars)) : '', r.updated ? ago(r.updated) : ''].filter(Boolean).join(' · ');
      const acts = [], u = safeUrl(r.url);
      if (u) { const a = h('a', 'plg-ico'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Buka sumber'); a.title = 'Buka sumber'; a.append(svg('ext')); acts.push(a); }
      if (r.installable) { const done = myRepo(r.repo), b = done ? btn('Terpasang', null, 'check') : btn('Pasang', () => install(r.repo)); if (done) b.disabled = true; acts.push(b); }
      list.append(card(r.title, r.description, meta, acts));
    }
  }
  function drawMarket(d) {
    list.textContent = '';
    const back = h('button', 'plg-btn'); back.type = 'button'; back.append(svg('back', 2.2), document.createTextNode('Kembali')); back.onclick = () => { sub = null; render(); };
    const top = h('div', 'plg-empty'); top.style.padding = '4px 0 6px'; top.style.textAlign = 'left'; top.append(back, h('div', '', d.name + ' · ' + d.plugins.length + ' plugin. Pilih satu untuk dipasang.')); top.lastChild.style.marginTop = '10px'; list.append(top);
    for (const p of d.plugins) list.append(card(p.name, p.description, p.repo || d.repo, [btn('Pasang', () => p.repo ? install(p.repo) : install(d.repo, p.path, d.ref))]));
  }
  function drawMine() {
    list.textContent = ''; if (!installed.length) return empty('Belum ada plugin terpasang.\nCari di tab Jelajahi lalu tekan Pasang.');
    for (const p of installed) {
      const n = t => p.items.filter(i => i.type === t).length, cmds = p.items.filter(i => i.type === 'command').slice(0, 3).map(i => '/' + i.name).join(' ');
      const meta = [n('skill') && n('skill') + ' skill', n('command') && n('command') + ' command', n('agent') && n('agent') + ' agent'].filter(Boolean).join(' · ');
      const sw = h('button', 'plg-sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(!!p.enabled)); sw.setAttribute('aria-label', 'Aktifkan ' + p.name);
      sw.onclick = () => { p.enabled = !p.enabled; save(); drawMine(); };
      const del = ico('trash', 'Hapus plugin', async () => { if (await ask('Hapus plugin "' + p.name + '"?', 'Hapus plugin', 'Hapus', true)) { installed = installed.filter(x => x !== p); save(); counts(); drawMine(); } });
      list.append(card(p.name, p.description || p.source.repo, meta + (cmds ? ' · ' + cmds : ''), [del, sw], p.enabled));
    }
  }

  function render() {
    document.querySelectorAll('.plg-tab').forEach(t => { const on = t.dataset.t === tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
    const mine = tab === 'mine'; bar.style.display = chips.style.display = mine ? 'none' : ''; counts();
    if (mine) drawMine(); else if (sub) drawMarket(sub); else if (lastResults) drawResults(lastResults.rs, lastResults.partial); else find();
  }
  async function find() {
    const raw = qIn.value.trim();
    if (/github\.com\//i.test(raw) || /^[\w.-]+\/[\w.-]+$/.test(raw)) return install(raw);
    const on = Object.keys(src).filter(k => src[k]); if (!on.length) return toast('Pilih minimal satu sumber');
    if (!off.web && !on.includes('web')) on.push('web'); // dicoba diam-diam; chip baru muncul bila aktif
    empty('Mencari plugin…', true);
    try {
      const r = await fetch('/api/plugins?q=' + encodeURIComponent(raw) + '&sources=' + on.join(',')); const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Kode ' + r.status);
      const st = d.status || {}; if (st.web) { if (st.web.disabled) off.web = 1; else if (st.web.ok) avail.web = 1; if (avail.web && src.web === undefined) src.web = 1; }
      lastResults = { rs: d.results || [], partial: Object.values(st).some(v => !v.ok && !v.disabled) }; sub = null; drawChips();
      if (tab === 'browse') drawResults(lastResults.rs, lastResults.partial);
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

  const open = () => { layer.classList.add('open'); render(); };
  const close = () => layer.classList.remove('open');
  $('#plg-close').onclick = close;
  layer.addEventListener('click', e => { if (e.target === layer) close(); });
  layer.querySelectorAll('.plg-tab').forEach(t => t.onclick = () => { tab = t.dataset.t; render(); });
  $('#plg-go').onclick = () => { lastResults = null; sub = null; find(); };
  qIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); qIn.blur(); $('#plg-go').click(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('open') && !document.querySelector('.dg')) close(); });
  const nav = $('#plugin-nav'); if (nav) nav.onclick = open;

  // Skill pilihan dimuat sebagai teks dan tetap nonaktif sampai pengguna menyalakannya.
  const CURATED_SKILLS = [
    { ref: 'DietrichGebert/ponytail/skills', label: 'Ponytail' },
    { ref: 'blader/humanizer/skills/humanizer', label: 'Humanizer' },
    { ref: 'rand/cc-polymath/skills/anti-slop', label: 'Anti-Slop' },
    { ref: 'Leonxlnx/taste-skill/skills/taste-skill', label: 'Taste Skill' },
    { ref: 'cursor/plugins/cursor-team-kit/skills/deslop', label: 'Unslop' },
    { ref: 'mattpocock/skills/skills/productivity/grill-me', label: 'Grill Me' },
    { ref: 'JuliusBrussee/caveman/skills/caveman', label: 'Caveman' },
    { ref: 'obra/superpowers/skills', label: 'Superpowers' },
    { ref: 'cloudflare/security-audit-skill/skills/security-audit', label: 'Cloudflare Security Audit' }
  ];
  async function seedCuratedSkills() {
    const pending = CURATED_SKILLS.filter(x => !installed.some(p => p.source && (x.ref.startsWith(p.source.repo + '/') || x.ref === p.source.repo)));
    if (!pending.length || installed.length >= MAX) return;
    const before = installed.slice();
    for (let i = 0; i < pending.length; i += 3) {
      const batch = await Promise.all(pending.slice(i, i + 3).map(async x => {
        try {
          const r = await fetch('/api/plugins?action=resolve&ref=' + encodeURIComponent(x.ref));
          const d = await r.json();
          return r.ok && d.kind === 'plugin' && Array.isArray(d.items) ? d : null;
        } catch (_) { return null; }
      }));
      for (const d of batch) {
        if (!d || installed.some(p => p.id === d.id) || installed.length >= MAX) continue;
        const rec = Object.assign({}, d, { enabled: false, installedAt: Date.now(), curated: true });
        delete rec.kind;
        installed.push(rec);
      }
    }
    if (installed.length !== before.length && !save()) installed = before;
    counts();
  }
  drawChips(); counts();
  seedCuratedSkills();

})();

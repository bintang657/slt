(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const q = $('#q'), msgs = $('#msgs'), view = $('#view');
  const OLD = 'slate:v2'; // kunci lama (sebelum ada akun), dipindahkan ke akun saat pertama masuk
  let KEY = '', user = null;
  let chats = [], cur = null, mode = 'chat', style = '', ac = null, busy = false;
  const dirty = new Set(); let pushT = 0, pushing = false;
  const api = (url, opt) => fetch(url, Object.assign({ credentials: 'same-origin' }, opt)).then(async r => {
    let j = null; try { j = await r.json(); } catch (_) {}
    if (!r.ok) { const e = new Error((j && j.error) || 'Kode ' + r.status); e.status = r.status; throw e; }
    return j;
  });
  const post = (url, body) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || d); } catch (e) { return JSON.parse(d); } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const cache = () => { if (KEY) { lsSet(KEY, chats.slice(0, 50)); lsSet(KEY + ':p', [...dirty]); } };
  // simpan lokal (cadangan offline) + antre kirim ke server
  const save = c => { cache(); if (c && user) { dirty.add(c.id); cache(); clearTimeout(pushT); pushT = setTimeout(push, 700); } };
  async function push() {
    clearTimeout(pushT); if (!user || pushing || !dirty.size) return; pushing = true;
    try {
      while (dirty.size) {
        const ids = [...dirty].slice(0, 30), batch = chats.filter(c => ids.includes(c.id));
        ids.forEach(i => { if (!batch.some(c => c.id === i)) dirty.delete(i); }); // sudah dihapus
        if (batch.length) await api('/api/chats', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chats: batch.map(c => ({ id: c.id, t: c.t, m: c.m })) }) });
        batch.forEach(c => dirty.delete(c.id)); cache();
      }
    } catch (e) { if (e.status === 401) showAuth('Sesi berakhir, silakan masuk lagi'); else { clearTimeout(pushT); pushT = setTimeout(push, 15000); } }
    pushing = false;
  }
  addEventListener('pagehide', push); document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
  const copy = t => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Tersalin'), () => toast('Gagal menyalin'));
  const inl = s => s.replace(/(^|[^`])`([^`\n]+)`/g, '$1<code>$2</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const isRow = l => /^\s*\|.+\|\s*$/.test(l);
  function md(t) {
    return esc(t).split(/(```[\s\S]*?(?:```|$))/).map(p => {
      if (p.startsWith('```')) return '<pre><button class="cp" data-cp>Salin</button><code>' + p.replace(/^```\w*\n?/, '').replace(/```$/, '') + '</code></pre>';
      const L = p.split('\n'), o = [];
      for (let i = 0; i < L.length; i++) {
        if (isRow(L[i])) {
          let r = []; while (i < L.length && isRow(L[i])) r.push(L[i++]); i--;
          r = r.filter(x => !/^\s*\|[\s:|-]+\|\s*$/.test(x));
          o.push('<div class="tw"><table>' + r.map((x, k) => '<tr>' + x.trim().slice(1, -1).split('|').map(c => '<' + (k ? 'td' : 'th') + '>' + inl(c.trim()) + '</' + (k ? 'td' : 'th') + '>').join('') + '</tr>').join('') + '</table></div>');
          continue;
        }
        o.push(inl(L[i].replace(/^#{1,3}\s+(.*)$/, '<b class="h">$1</b>').replace(/^\s*[-*]\s+/, '\u2022 ')));
      }
      return o.join('\n');
    }).join('');
  }
  const SV = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    rg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  };
  const greet = () => { const h = new Date().getHours(); return 'Selamat ' + (h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam') + ', aku Slate'; };
  const EX = ['Jelaskan blockchain dengan sederhana', 'Buatkan jadwal belajar 1 minggu', 'Beri 5 tips fokus kerja'];

  function bubble(role, html) { const d = document.createElement('div'); d.className = 'm ' + (role === 'user' ? 'u' : 'a'); d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; }
  function actions(el, text, last) {
    el.querySelector('.acts')?.remove();
    const a = document.createElement('div'); a.className = 'acts';
    a.innerHTML = '<button data-a="copy" aria-label="Salin">' + SV.copy + '</button><button data-a="spk" aria-label="Bacakan">' + SV.spk + '</button>' +
      (last ? '<button class="rg" data-last data-a="rg" aria-label="Ulangi">' + SV.rg + '</button><button data-last data-a="Lanjutkan">Lanjutkan</button><button data-last data-a="Lebih singkat">Lebih singkat</button><button data-last data-a="Beri contoh">Beri contoh</button><button data-last data-a="edit">Edit pesan</button><button data-last data-a="share">Bagikan</button>' : '');
    a.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.a;
      if (k === 'copy') copy(text);
      else if (k === 'spk') { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[*`#]/g, '')); u.lang = 'id-ID'; speechSynthesis.speak(u); }
      else if (k === 'rg') regen();
      else if (k === 'edit') editLast();
      else if (k === 'share') share();
      else send(k);
    };
    el.appendChild(a);
  }
  function render() {
    msgs.innerHTML = ''; const m = cur ? cur.m : [];
    view.classList.toggle('fresh', !m.length);
    $('#ttl').textContent = cur ? cur.t : '';
    if (!m.length) {
      msgs.innerHTML = '<div class="empty"><div class="eh"><div class="logo"><img src="assets/icon.png?v=8" alt="" class="lg"></div><b class="hi">' + greet() + '</b></div></div>';
      $('#exs').innerHTML = mode === 'chat' ? EX.map(t => '<button class="chip">' + t + '</button>').join('') : '';
    } else {
      $('#exs').innerHTML = '';
      m.forEach((x, i) => { const el = bubble(x.r, x.r === 'user' ? esc(x.c) : md(x.c)); if (x.r !== 'user') actions(el, x.c, i === m.length - 1); });
    }
    list();
  }
  function list() {
    const f = ($('#hq').value || '').toLowerCase(), hl = $('#hl');
    const items = chats.filter(c => c.t.toLowerCase().includes(f));
    if (!items.length) { hl.innerHTML = '<p class="note">' + (chats.length ? 'Tidak ditemukan.' : 'Belum ada riwayat. Mulai chat dan percakapan akan tersimpan di sini.') + '</p>'; return; }
    hl.innerHTML = '';
    items.forEach(c => {
      const d = document.createElement('div'); d.className = 'hit' + (cur && cur.id === c.id ? ' on' : ''); d.style.setProperty('--i', Math.min(items.indexOf(c), 12));
      d.innerHTML = '<span class="e">' + SV.chat + '</span><div><b></b></div><span class="ha"><button aria-label="Hapus">' + SV.x + '</button></span>';
      d.querySelector('b').textContent = c.t;
      d.onclick = e => { if (e.target.closest('.ha')) { chats = chats.filter(z => z.id !== c.id); dirty.delete(c.id); cache(); api('/api/chats?id=' + c.id, { method: 'DELETE' }).catch(() => toast('Gagal menghapus di server')); if (cur && cur.id === c.id) cur = null; render(); return; } if (busy) return; cur = c; render(); nav(false); };
      hl.appendChild(d);
    });
  }
  function nav(open) { if (innerWidth <= 760) document.body.classList.toggle('nav-open', open); else document.body.classList.toggle('nosb', !open); }
  function newChat() { if (ac) ac.abort(); cur = null; q.value = ''; render(); nav(false); }

  async function ask() {
    const el = bubble('a', '<div class="think">Slate sedang berpikir\u2026</div><div class="dots"><span></span><span></span><span></span></div>');
    busy = true; document.body.classList.add('busy'); ac = new AbortController(); let out = '', tm = 0, dirty = false;
    const near = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 140;
    const paint = () => { tm = 0; if (!dirty) return; dirty = false; const s = near(); el.innerHTML = md(out); if (s) msgs.scrollTop = msgs.scrollHeight; };
    const sched = () => { dirty = true; if (!tm) tm = setTimeout(() => requestAnimationFrame(paint), 50); };
    const flush = () => { clearTimeout(tm); paint(); };
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal,
        body: JSON.stringify({ mode, style, messages: cur.m.map(x => ({ role: x.r === 'user' ? 'user' : 'assistant', content: x.c })) }) });
      if (r.status === 401) showAuth('Sesi berakhir, silakan masuk lagi');
      if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Kode ' + r.status); }
      const rd = r.body.getReader(), dc = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dc.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!ln.startsWith('data:')) continue; const d = ln.slice(5).trim(); if (d === '[DONE]') continue;
          try { const t = JSON.parse(d).choices[0].delta.content; if (t) { out += t; sched(); } } catch (_) {}
        }
      }
      flush();
      if (!out) throw new Error('Jawaban kosong');
    } catch (e) {
      if (e.name === 'AbortError') { flush(); if (!out) el.remove(); }
      else { clearTimeout(tm); dirty = false; out = out || 'Gagal: ' + e.message; el.innerHTML = esc(out); }
    }
    busy = false; document.body.classList.remove('busy');
    if (out && cur) { cur.m.push({ r: 'a', c: out }); save(cur); actions(el, out, true); }
  }
  function send(text) {
    text = (text || '').trim(); if (!text || busy || !user) return;
    if (!cur) { cur = { id: Date.now(), t: text.slice(0, 40), m: [] }; chats.unshift(cur); }
    if (!cur.m.length) view.classList.remove('fresh');
    msgs.querySelector('.empty')?.remove(); $('#exs').innerHTML = ''; $('#ttl').textContent = cur.t;
    $$('.acts [data-last]').forEach(b => b.remove());
    cur.m.push({ r: 'user', c: text }); save(cur); bubble('user', esc(text)); q.value = ''; q.style.height = ''; list(); ask();
  }
  function regen() { if (busy || !cur) return; if (cur.m.at(-1).r !== 'user') cur.m.pop(); msgs.lastElementChild?.remove(); save(cur); ask(); }

  function editLast() {
    if (busy || !cur) return;
    while (cur.m.length && cur.m.at(-1).r !== 'user') cur.m.pop();
    const u = cur.m.pop(); if (!u) return;
    save(cur); render(); q.value = u.c; q.focus(); q.oninput();
  }
  function share() {
    if (!cur) return;
    const text = cur.t + '\n\n' + cur.m.map(x => (x.r === 'user' ? 'Saya: ' : 'Slate: ') + x.c).join('\n\n');
    if (navigator.share) navigator.share({ title: cur.t, text }).catch(() => {}); else copy(text).then(() => toast('Percakapan tersalin'));
  }
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 220) + 'px'; };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && innerWidth > 760) { e.preventDefault(); send(q.value); } };
  $('#go').onclick = () => busy ? ac.abort() : send(q.value);
  $('#nc2').onclick = $('#clr').onclick = newChat;
  $('#hbtn').onclick = () => nav(true); $('#sbc').onclick = $('#scrim').onclick = () => nav(false);
  $('#hq').oninput = list;
  $('#exs').onclick = e => { const c = e.target.closest('.chip'); if (c) send(c.textContent); };
  $('#opts').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; const on = c.classList.contains('on'); $$('#opts .chip').forEach(x => x.classList.remove('on')); if (!on) c.classList.add('on'); style = on ? '' : c.textContent; };
  $('#mode').onclick = e => { e.stopPropagation(); const o = $('#mm').classList.toggle('on'); $('#mode').setAttribute('aria-expanded', o); };
  $('#mm').onclick = e => { const b = e.target.closest('.mi'); if (!b) return; $$('.mi').forEach(x => x.classList.remove('on')); b.classList.add('on'); mode = b.dataset.id; $('#mn').textContent = b.textContent; $('#mm').classList.remove('on'); if (!cur || !cur.m.length) render(); };
  document.addEventListener('click', e => { if (!e.target.closest('.mw')) $('#mm').classList.remove('on'); const c = e.target.closest('[data-cp]'); if (c) copy(c.parentElement.querySelector('code').textContent); });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
  $('#mic').onclick = () => {
    if (!SR) return toast('Mikrofon tidak didukung di perangkat ini');
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'id-ID'; rec.interimResults = true; $('#mic').classList.add('rec');
    rec.onresult = e => { q.value = [...e.results].map(r => r[0].transcript).join(''); q.oninput(); };
    rec.onend = rec.onerror = () => { $('#mic').classList.remove('rec'); rec = null; };
    rec.start();
  };
  // cadangan untuk WebView lama tanpa @property: putar sudut lewat JS
  if (!(window.CSS && CSS.registerProperty)) {
    document.documentElement.classList.add('noprop');
    const t0 = performance.now(); (function tick(t) { document.documentElement.style.setProperty('--a', (((t - t0) / 4600) % 1 * 360).toFixed(1) + 'deg'); requestAnimationFrame(tick); })(t0);
  }
  // riak sentuhan halus pada tombol
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest('.chip,.ic,.mi,.hit,.btn'); if (!t) return;
    const r = t.getBoundingClientRect(), d = document.createElement('span'); d.className = 'rp';
    d.style.left = (e.clientX - r.left) + 'px'; d.style.top = (e.clientY - r.top) + 'px';
    t.appendChild(d); setTimeout(() => d.remove(), 800);
  }, { passive: true });
  // cahaya tepi tombol: lapisan berputar (GPU) di dalam cincin bermasker
  const EDGE = '.chip,.ic,.mode,.cbox';
  const ro = window.ResizeObserver ? new ResizeObserver(es => es.forEach(en => { const g = en.target.querySelector(':scope>.eg'); if (g) g.style.setProperty('--s', Math.ceil(Math.hypot(en.contentRect.width, en.contentRect.height) + 6) + 'px'); })) : null;
  function edge(el) { if (el.__eg) return; el.__eg = 1; const g = document.createElement('span'); g.className = 'eg'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<i class="ei"></i>'; el.appendChild(g); if (ro) ro.observe(el); else g.style.setProperty('--s', '420px'); }
  function scan(r) { if (r.matches && r.matches(EDGE)) edge(r); if (r.querySelectorAll) r.querySelectorAll(EDGE).forEach(edge); }
  scan(document.body);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
  // palet "Cari alat" (Ctrl K)
  const pal = $('#pal'), pq = $('#pq'), pl = $('#pl'); let pi = 0, pItems = [];
  function palRender() {
    const f = pq.value.trim().toLowerCase(); pItems = $$('#mm .mi').filter(b => b.textContent.trim().toLowerCase().includes(f));
    pi = Math.min(pi, Math.max(0, pItems.length - 1)); pl.innerHTML = '';
    if (!pItems.length) { pl.innerHTML = '<p class="note">Alat tidak ditemukan.</p>'; return; }
    pItems.forEach((b, i) => { const d = document.createElement('button'); d.className = 'pi' + (i === pi ? ' on' : ''); d.innerHTML = '<span class="e">' + b.querySelector('.e').innerHTML + '</span><div><b></b><small>Pindah ke mode ini</small></div>'; d.querySelector('b').textContent = b.textContent.trim(); d.onclick = () => palPick(b); pl.appendChild(d); });
  }
  function palOpen() { if (innerWidth <= 760) nav(false); pal.classList.add('on'); pq.value = ''; pi = 0; palRender(); setTimeout(() => pq.focus(), 60); }
  function palClose() { pal.classList.remove('on'); pq.blur(); }
  function palPick(b) { palClose(); b.click(); q.focus(); }
  pq.oninput = () => { pi = 0; palRender(); };
  pq.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (pItems.length) { pi = (pi + (e.key === 'ArrowDown' ? 1 : -1) + pItems.length) % pItems.length; palRender(); pl.children[pi] && pl.children[pi].scrollIntoView({ block: 'nearest' }); } }
    else if (e.key === 'Enter') { e.preventDefault(); if (pItems[pi]) palPick(pItems[pi]); }
  };
  pal.onclick = e => { if (e.target === pal) palClose(); };
  $('#kb2').onclick = palOpen;
  // pintasan papan ketik
  addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); pal.classList.contains('on') ? palClose() : palOpen(); }
    else if (e.altKey && k === 'h') { e.preventDefault(); nav(innerWidth <= 760 ? !document.body.classList.contains('nav-open') : document.body.classList.contains('nosb')); }
    else if (e.altKey && k === 'n') { e.preventDefault(); newChat(); }
    else if (k === 'escape') { palClose(); $('#mm').classList.remove('on'); $('#mode').setAttribute('aria-expanded', 'false'); }
  });
  // ===== akun: masuk / daftar / profil =====
  const au = $('#auth'), acc = $('#acc'); let amode = 'login', abusy = false;
  const initial = n => (n || 'S').trim().charAt(0).toUpperCase() || 'S';
  function setName(n) { $('#pn').textContent = n || 'Pengguna'; $('#av').textContent = initial(n); }
  const netErr = e => e.status ? e.message : 'Tidak bisa terhubung ke server. Periksa koneksi internet.';
  const lget = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  function authView(m) {
    amode = m; const L = m === 'login';
    $('#anw').hidden = L; $('#apw2w').hidden = L; $('#atw').hidden = L; $('#arw').hidden = !L;
    $('#apair').classList.toggle('two', !L); $('#apw2').value = '';
    $('#att').innerHTML = L ? 'Selamat <em>Datang</em>' : 'Buat <em>Akun</em>';
    $('#aokt').textContent = L ? 'Masuk' : 'Buat akun';
    $('#apw').autocomplete = L ? 'current-password' : 'new-password'; $('#apw').placeholder = L ? 'Minimal 8 karakter' : 'Min. 8 karakter'; $('#aerr').textContent = '';
    $('#atx').textContent = L ? 'Masuk untuk melanjutkan percakapanmu di perangkat mana pun.' : 'Akunmu menyimpan riwayat chat dengan aman di server.';
    $('#aswt').textContent = L ? 'Belum punya akun?' : 'Sudah punya akun?'; $('#aswb').textContent = L ? 'Daftar' : 'Masuk'; $('#aswb').dataset.tab = L ? 'register' : 'login';
    if (L) { const em = lget('slate:em'); if (em && !$('#aem').value) $('#aem').value = em; $('#arm').checked = !!em; }
  }
  function showAuth(msg) {
    if (user) { user = null; KEY = ''; chats = []; cur = null; dirty.clear(); render(); setName(''); $('#ps').textContent = 'Atur & preferensi'; }
    vxReset(); acc.classList.remove('on'); au.classList.remove('ld'); au.classList.add('on'); authView(amode); if (msg) $('#aerr').textContent = msg;
  }
  async function start(u, offline) {
    user = u; KEY = OLD + ':' + u.id; setName(u.name); $('#ps').textContent = u.email; lsSet('slate:last', u);
    chats = lsGet(KEY, '[]'); dirty.clear(); lsGet(KEY + ':p', '[]').forEach(i => dirty.add(i));
    const legacy = lsGet(OLD, '[]'); // riwayat lama di perangkat ini (sebelum ada akun)
    legacy.forEach(c => { if (c && Array.isArray(c.m) && !chats.some(x => x.id === c.id)) { chats.push(c); dirty.add(c.id); } });
    cur = null; render();
    if (!offline) {
      try {
        const srv = (await api('/api/chats')).chats, byId = new Map(srv.map(c => [c.id, c])), extra = [];
        chats.forEach(c => {
          const sv = byId.get(c.id);
          if (!dirty.has(c.id)) return; // sudah tersinkron: versi server yang dipakai (atau sudah dihapus di perangkat lain)
          if (!sv) extra.push(c); else byId.set(c.id, c);
        });
        extra.sort((x, y) => y.id - x.id); chats = extra.concat([...byId.values()]);
        cache(); render(); await push();
        if (!dirty.size && legacy.length) { try { localStorage.removeItem(OLD); } catch (e) {} }
      } catch (e) { if (e.status === 401) { showAuth('Sesi berakhir, silakan masuk lagi'); return; } toast('Mode offline: riwayat akan disinkronkan nanti'); }
    } else toast('Mode offline');
    au.classList.remove('on');
  }
  async function boot() {
    try { await start((await api('/api/auth')).user); }
    catch (e) {
      if (e.status === 401) { try { localStorage.removeItem('slate:last'); } catch (_) {} showAuth(); return; }
      const last = lsGet('slate:last', 'null');
      if (last) start(last, true); else showAuth('Tidak bisa terhubung ke server. Periksa koneksi internet.');
    }
  }
  let tbusy = false, vxA = [];
  const PI = Math.PI, RC = 14, noMotion = () => !Element.prototype.animate || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const done = a => new Promise(r => { a.onfinish = r; a.oncancel = r; });
  function vxReset() { vxA.forEach(x => { try { x.cancel(); } catch (e) {} }); vxA = []; $('#lcard').classList.remove('vx'); tbusy = false; }
  // jalur spiral dua potongan sudut (A kiri-atas, B kanan-bawah); sisi berlawanan selalu terpisah 180 derajat
  function orbKeys(W, H, side, from, to, fn) {
    const sx = side ? W - 10 : 10, sy = side ? H - 10 : 10, dx = sx - W / 2, dy = sy - H / 2;
    const r0 = Math.hypot(dx, dy), th = Math.atan2(dy, dx), k = [], N = 56;
    for (let i = 0; i <= N; i++) {
      const t = i / N, s = fn(t), r = s.r(r0), a = th + s.phi, sc = s.sc;
      k.push({ offset: t, opacity: s.o == null ? 1 : s.o, transform: 'translate(' + (W / 2 + r * Math.cos(a) - 10) + 'px,' + (H / 2 + r * Math.sin(a) - 10) + 'px) rotate(' + (s.phi * 180 / PI + (side ? 45 : 0)) + 'deg) scale(' + sc + ')' });
    }
    return k;
  }
  // 1) potongan bereaksi (berpendar) 2) lepas & berputar spiral ke tengah, menyedot isi kartu 3) berputar menyatu di pusat
  async function vxIn() {
    const c = $('#lcard'), W = c.offsetWidth, H = c.offsetHeight, S = 1100;
    c.classList.add('vx');
    const ease = (u, p) => Math.pow(Math.min(Math.max(u, 0), 1), p);
    const f = t => {
      if (t < .16) { const u = t / .16; return { phi: 0, r: r0 => r0, sc: 1 + .55 * Math.sin(u * PI / 2) }; }
      if (t < .66) { const e = ease((t - .16) / .5, 2.2); return { phi: 2.6 * PI * e, r: r0 => r0 + (RC - r0) * e, sc: 1.55 - .65 * e }; }
      const v = (t - .66) / .34; return { phi: 2.6 * PI + 1.4 * PI * v, r: () => RC, sc: .9 + .35 * v };
    };
    const opt = { duration: S, easing: 'linear', fill: 'forwards' };
    const A = $('#lorb').animate(orbKeys(W, H, 0, 0, 0, f), opt), B = $('#lorb2').animate(orbKeys(W, H, 1, 0, 0, f), opt);
    const lc = $('#lcard .lc').animate([{ transform: 'none', opacity: 1, filter: 'blur(0px)' }, { transform: 'scale(.05) rotate(260deg)', opacity: 0, filter: 'blur(10px)' }], { duration: 760, delay: 160, easing: 'cubic-bezier(.55,0,.9,.45)', fill: 'forwards' });
    const core = $('#lcore').animate([{ opacity: 0, transform: 'scale(.1)' }, { opacity: 0, transform: 'scale(.3)', offset: .55 }, { opacity: 1, transform: 'scale(1.5)' }], { duration: S, easing: 'ease-out', fill: 'forwards' });
    vxA = [A, B, lc, core]; await done(A);
  }
  // 4) potongan & isi kartu dilepas kembali dari tengah ke posisi semula
  async function vxOutBack() {
    const c = $('#lcard'), W = c.offsetWidth, H = c.offsetHeight, R = 780;
    const f = t => { const e = 1 - Math.pow(1 - t, 3); return { phi: 2 * PI * e, r: r0 => RC + (r0 - RC) * e, sc: 1.25 - .25 * e }; };
    const opt = { duration: R, easing: 'linear', fill: 'forwards' };
    const A = $('#lorb').animate(orbKeys(W, H, 0, 0, 0, f), opt), B = $('#lorb2').animate(orbKeys(W, H, 1, 0, 0, f), opt);
    const lc = $('#lcard .lc').animate([{ transform: 'scale(.05) rotate(-260deg)', opacity: 0, filter: 'blur(10px)' }, { transform: 'none', opacity: 1, filter: 'blur(0px)' }], { duration: 760, delay: 90, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' });
    const core = $('#lcore').animate([{ opacity: 1, transform: 'scale(1.5)' }, { opacity: 0, transform: 'scale(.2)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
    $('#lrip').animate([{ transform: 'scale(.6)', opacity: .9 }, { transform: 'scale(24)', opacity: 0 }], { duration: 900, delay: 60, easing: 'cubic-bezier(.2,.7,.3,1)' });
    const old = vxA; vxA = [A, B, lc, core]; old.forEach(x => { try { x.cancel(); } catch (e) {} });
    await done(A);
  }
  function pulse() { ['#lcard .lct.a', '#lcard .lct.b'].forEach(s => { const e = $(s); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }); }
  async function swapView(m) {
    if (tbusy || m === amode) return; tbusy = true;
    const c = $('#lcard');
    if (noMotion()) { c.classList.add('sw'); await wait(220); authView(m); c.classList.remove('sw'); tbusy = false; return; }
    await vxIn();
    authView(m);               // isi diganti saat semuanya tersedot di tengah
    await vxOutBack();
    vxReset();
  }
  async function vxOut() { if (noMotion()) return; tbusy = true; await vxIn(); } // berhasil masuk: tersedot ke tengah lalu halaman utama tampil
  $$('#auth [data-tab]').forEach(b => b.onclick = () => swapView(b.dataset.tab));
  $$('#auth [data-eye]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye), s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.classList.toggle('on', s); b.setAttribute('aria-label', s ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); });
  $('#aform').onsubmit = async e => {
    e.preventDefault(); if (abusy) return;
    if (amode === 'register') {
      if ($('#apw').value !== $('#apw2').value) { $('#aerr').textContent = 'Konfirmasi kata sandi tidak sama'; return; }
      if (!$('#atc').checked) { $('#aerr').textContent = 'Centang persetujuan untuk melanjutkan'; return; }
    }
    abusy = true; $('#aok').disabled = true; $('#aerr').textContent = '';
    try {
      const r = await post('/api/auth', { action: amode, email: $('#aem').value, password: $('#apw').value, name: $('#anm').value });
      try { if (amode === 'login' && $('#arm').checked) localStorage.setItem('slate:em', $('#aem').value.trim().toLowerCase()); else localStorage.removeItem('slate:em'); } catch (_) {}
      $('#apw').value = ''; $('#apw2').value = ''; await vxOut(); au.classList.add('ld'); await start(r.user);
    } catch (er) { vxReset(); au.classList.remove('ld'); $('#aerr').textContent = netErr(er); pulse(); }
    abusy = false; $('#aok').disabled = false;
  };
  $('#apw').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#aform').requestSubmit(); } };
  $('#prof').onclick = () => {
    if (!user) return; if (innerWidth <= 760) nav(false);
    $('#an').textContent = user.name; $('#ae').textContent = user.email; $('#av2').textContent = initial(user.name);
    $('#anm2').value = user.name; $('#adc').hidden = true; $('#adp').value = ''; $('#amsg').textContent = ''; acc.classList.add('on');
  };
  const accClose = () => acc.classList.remove('on');
  $('#acl').onclick = accClose; acc.onclick = e => { if (e.target === acc) accClose(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') accClose(); });
  $('#asv').onclick = async () => {
    const n = $('#anm2').value.trim(); if (!n) { $('#amsg').textContent = 'Nama tidak boleh kosong'; return; }
    try { user = (await post('/api/auth', { action: 'rename', name: n })).user; lsSet('slate:last', user); setName(user.name); $('#an').textContent = user.name; $('#av2').textContent = initial(user.name); $('#amsg').textContent = ''; toast('Nama disimpan'); }
    catch (e) { if (e.status === 401) showAuth('Sesi berakhir, silakan masuk lagi'); else $('#amsg').textContent = netErr(e); }
  };
  $('#alo').onclick = async () => {
    await push();
    try { await post('/api/auth', { action: 'logout' }); } catch (e) { $('#amsg').textContent = netErr(e); return; }
    try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + ':p'); localStorage.removeItem('slate:last'); } catch (e) {}
    showAuth(); authView('login'); $('#aem').value = ''; $('#apw').value = '';
  };
  $('#adl').onclick = () => { $('#adc').hidden = false; $('#adp').focus(); };
  $('#ady').onclick = async () => {
    try { await post('/api/auth', { action: 'delete', password: $('#adp').value }); }
    catch (e) { $('#amsg').textContent = netErr(e); return; }
    try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + ':p'); localStorage.removeItem('slate:last'); } catch (e) {}
    showAuth(); toast('Akun dihapus');
  };
  if (innerWidth > 760) document.body.classList.remove('nosb');
  render();
  boot();
})();

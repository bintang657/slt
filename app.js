(function () {
  const FX = window.FX || new Proxy({}, { get: () => () => {} }); // fx.js opsional
  const ATT = window.ATT || { fl: () => '', state: () => ({ loading: 0, ok: 0, bad: 0 }), take: () => [], restore() {}, clear() {}, forget() {}, imgCount: () => 0, pack: async ms => ms.map(x => ({ role: x.r === 'user' ? 'user' : 'assistant', content: x.c })) }; // files.js opsional
  const OUT = window.OUT || { pre: t => t, post: h => h, strip: t => t }; // outfile.js opsional (kartu unduh file)
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const q = $('#q'), msgs = $('#msgs'), view = $('#view');
  const KEY = 'slate:v2';
  let chats = [], cur = null, mode = 'chat', style = '', ac = null, busy = false;
  try { chats = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { chats = []; }
  // buang entri rusak/kosong agar satu data korup tidak mematikan seluruh aplikasi saat dibuka
  chats = (Array.isArray(chats) ? chats : []).filter(c => c && c.id != null && typeof c.t === 'string' && Array.isArray(c.m))
    .map(c => { c.m = c.m.filter(x => x && typeof x.c === 'string' && (x.r === 'user' || x.r === 'a')); return c; }).filter(c => c.m.length);
  const save = () => {
    while (chats.length > 50) dropChat(chats.pop()); // batasi 50 chat; lampiran & gambar milik chat yang dibuang ikut dihapus
    try { localStorage.setItem(KEY, JSON.stringify(chats)); } catch (e) { if (!save.warned) { save.warned = 1; toast('Penyimpanan penuh: chat terbaru mungkin tidak tersimpan. Hapus beberapa chat lama.'); } }
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); // kutip ikut di-escape agar tidak bisa menyuntik atribut di href
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
  ATT.toast = toast; OUT.toast = toast;
  const copy = t => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Tersalin'), () => toast('Gagal menyalin'));
  const inl = s => s.replace(/(^|[^`])`([^`\n]+)`/g, '$1<code>$2</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const isRow = l => /^\s*\|.+\|\s*$/.test(l);
  function md(t) {
    return OUT.post(esc(OUT.pre(t)).split(/(```[\s\S]*?(?:```|$))/).map(p => {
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
    }).join(''));
  }
  const SV = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    rg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  };
  const greet = () => { const h = new Date().getHours(); return 'Selamat ' + (h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam') + ', aku Slate'; };
  const EXG = ['Kucing astronot berjalan di bulan, gaya kartun 3D', 'Pemandangan gunung saat matahari terbit, fotorealistis', 'Logo kedai kopi minimalis warna hijau tua'];
  const EX = ['Jelaskan blockchain dengan sederhana', 'Buatkan jadwal belajar 1 minggu', 'Beri 5 tips fokus kerja'];

  function bubble(role, html) { const d = document.createElement('div'); d.className = 'm ' + (role === 'user' ? 'u' : 'a'); d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; FX.bubble(d, role); return d; }
  function actions(el, text, last) {
    el.querySelector('.acts')?.remove();
    const a = document.createElement('div'); a.className = 'acts';
    a.innerHTML = '<button data-a="copy" aria-label="Salin">' + SV.copy + '</button><button data-a="spk" aria-label="Bacakan">' + SV.spk + '</button>' +
      (last ? '<button class="rg" data-last data-a="rg" aria-label="Ulangi">' + SV.rg + '</button><button data-last data-a="Lanjutkan">Lanjutkan</button><button data-last data-a="Lebih singkat">Lebih singkat</button><button data-last data-a="Beri contoh">Beri contoh</button><button data-last data-a="edit">Edit pesan</button><button data-last data-a="share">Bagikan</button>' : '');
    a.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.a;
      if (k === 'copy') copy(text);
      else if (k === 'spk') { if (!window.speechSynthesis) return toast('Pembaca suara tidak didukung di perangkat ini'); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(OUT.strip(text).replace(/[*`#]/g, '')); u.lang = 'id-ID'; speechSynthesis.speak(u); }
      else if (k === 'dl') dl(el.__g);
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
      $('#exs').innerHTML = (mode === 'chat' ? EX : mode === 'gambar' ? EXG : []).map(t => '<button class="chip">' + t + '</button>').join('');
      FX.empty();
    } else {
      $('#exs').innerHTML = '';
      m.forEach((x, i) => { const gg = x.g && safeG(x.g), el = bubble(x.r, gg ? '' : x.r === 'user' ? ATT.fl(x.f) + esc(x.c) : md(x.c)); if (gg) gShow(el, gg, i === m.length - 1); else if (x.r !== 'user') actions(el, x.c, i === m.length - 1); });
    }
    list();
  }
  function list() {
    const f = ($('#hq').value || '').toLowerCase(), hl = $('#hl');
    const items = chats.filter(c => c.t.toLowerCase().includes(f));
    if (!items.length) { hl.innerHTML = '<p class="note">' + (chats.length ? 'Tidak ditemukan.' : 'Belum ada riwayat. Mulai chat dan percakapan akan tersimpan di sini.') + '</p>'; return; }
    hl.innerHTML = '';
    items.forEach(c => {
      const d = document.createElement('div'); d.className = 'hit' + (cur && cur.id === c.id ? ' on' : ''); d.dataset.id = c.id; d.style.setProperty('--i', Math.min(items.indexOf(c), 12));
      d.innerHTML = '<span class="e">' + SV.chat + '</span><div><b></b></div><span class="ha"><button aria-label="Hapus">' + SV.x + '</button></span>';
      d.querySelector('b').textContent = c.t;
      d.onclick = e => { if (e.target.closest('.ha')) { chats = chats.filter(z => z.id !== c.id); dropChat(c); save(); if (cur && cur.id === c.id) cur = null; render(); return; } if (busy) return; if (cur && cur !== c && !cur.m.length) chats = chats.filter(z => z !== cur); cur = c; render(); nav(false); };
      hl.appendChild(d);
    });
    FX.list(hl);
  }
  function nav(open) { if (innerWidth <= 760) document.body.classList.toggle('nav-open', open); else document.body.classList.toggle('nosb', !open); }
  function newChat() { if (ac) ac.abort(); ATT.clear(); if (cur && !cur.m.length) { chats = chats.filter(c => c !== cur); save(); } cur = null; q.value = ''; render(); nav(false); }

  async function ask() {
    const el = bubble('a', '<div class="think">Slate sedang berpikir\u2026</div><div class="dots"><span></span><span></span><span></span></div>');
    FX.dots(el); busy = true; document.body.classList.add('busy'); ac = new AbortController(); let out = '', tm = 0, dirty = false;
    const near = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 140;
    const paint = () => { tm = 0; if (!dirty) return; dirty = false; const s = near(); el.innerHTML = md(out); if (s) msgs.scrollTop = msgs.scrollHeight; };
    const sched = () => { dirty = true; if (!tm) tm = setTimeout(() => requestAnimationFrame(paint), 50); };
    const flush = () => { clearTimeout(tm); paint(); };
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal,
        body: JSON.stringify({ mode, style, messages: await ATT.pack(cur.m) }) });
      if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Kode ' + r.status); }
      if (r.headers.get('x-slate-search') === '1') { const th = el.querySelector('.think'); if (th) th.textContent = 'Slate sedang mencari di web\u2026'; }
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
      else if (out) { flush(); toast('Jawaban terputus: ' + e.message); } // bagian yang sudah diterima tetap disimpan
      else { // gagal total: tampilkan pesan + tombol Ulangi, dan JANGAN simpan sebagai jawaban asisten
        clearTimeout(tm); dirty = false; el.innerHTML = esc('Gagal: ' + e.message);
        const a = document.createElement('div'); a.className = 'acts'; a.innerHTML = '<button class="rg" data-a="rg" aria-label="Ulangi">' + SV.rg + '</button>'; a.onclick = () => regen(); el.appendChild(a);
      }
    }
    busy = false; document.body.classList.remove('busy');
    if (out && cur) { cur.m.push({ r: 'a', c: out }); save(); actions(el, out, true); }
    LQ.scan(msgs);
  }
  function send(text) {
    text = (text || '').trim(); if (busy) return;
    if (text.length > 30000) toast('Pesan sangat panjang: bagian tengahnya akan dipotong. Lampirkan sebagai file bila perlu.');
    const st = ATT.state(); if (st.loading) return toast('Tunggu, file masih dibaca\u2026');
    if (!text && !st.ok) { if (st.bad) toast('File gagal dibaca'); return; }
    const files = ATT.take(); if (ATT.imgCount(files) > 4) toast('Hanya 4 gambar pertama yang dibaca');
    if (!cur) { cur = { id: Date.now(), t: (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40), m: [] }; chats.unshift(cur); }
    else if (!cur.m.length) cur.t = (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40); // chat kosong hasil edit pesan pertama: judul ikut diperbarui
    if (!cur.m.length) view.classList.remove('fresh');
    msgs.querySelector('.empty')?.remove(); $('#exs').innerHTML = ''; $('#ttl').textContent = cur.t;
    $$('.acts [data-last]').forEach(b => b.remove());
    const um = { r: 'user', c: text }; if (files.length) um.f = files; cur.m.push(um); save(); bubble('user', ATT.fl(files) + esc(text)); q.value = ''; q.style.height = ''; FX.send(); list(); (!files.length && (mode === 'gambar' || (mode === 'chat' && wantsImage(text))) ? genImage(text) : ask());
  }

  // ===== Pembuat gambar: prompt disusun setia oleh server (Groq), gambar dibuat server lewat /api/image (tanpa FLUX) =====
  const OLD_IMG = 'https://image.pollinations.ai/prompt/'; // riwayat lama (sebelum perbaikan)
  const RATIOS = { '1:1': [1024, 1024], '16:9': [1344, 768], '9:16': [768, 1344], '4:3': [1152, 864], '3:4': [864, 1152] };
  const wantsImage = t => {
    if (t.length > 400 || /\b(prompt|kode|code|html|css|svg|javascript|deskripsi|jelaskan|analisis|artikel|cerita|puisi|tabel|rumus|cara|bagaimana|apa itu|caption|cv|resume|email|surat|jadwal|posting|hashtag|lamaran|presentasi|slide|ide|nama|judul)\b/i.test(t)) return false;
    return /\b(gambarkan|lukiskan|ilustrasikan|generate (an? )?image|draw)\b/i.test(t) ||
      /\b(buat(kan|in)?|bikin(kan|in)?|generate|hasilkan|create|make)\s+(?:\S+\s+){0,2}?(gambar|foto|ilustrasi|logo|poster|wallpaper|lukisan|ikon|icon|sketsa|kartun|maskot|image|picture|photo)\b/i.test(t); // kata benda gambar harus berdekatan dengan kata kerja membuat
  };
  const guessRatio = t => /\b(hp|ponsel|story|vertikal|9:16)\b/i.test(t) ? '9:16' : /\b(banner|youtube|sampul|lanskap|landscape|16:9|laptop|desktop)\b/i.test(t) ? '16:9' : /\b(poster|potret|portrait|3:4)\b/i.test(t) ? '3:4' : '1:1';
  const safeG = g => g && typeof g.prompt === 'string' && ((typeof g.id === 'string' && /^[a-z0-9]{6,40}$/.test(g.id)) || (typeof g.url === 'string' && g.url.indexOf(OLD_IMG) === 0)) ? g : null;
  // Gambar disimpan di IndexedDB (localStorage terlalu kecil); riwayat hanya menyimpan id + prompt.
  let gdbP; // satu koneksi dipakai ulang (sebelumnya membuka koneksi baru tiap panggilan)
  const GDB = () => gdbP || (gdbP = new Promise((ok, no) => { try { const r = indexedDB.open('slate-img', 1); r.onupgradeneeded = () => r.result.createObjectStore('i'); r.onsuccess = () => ok(r.result); r.onerror = () => { gdbP = null; no(r.error); }; } catch (e) { gdbP = null; no(e); } }));
  const gDel = async id => { try { const d = await GDB(); await new Promise(ok => { const t = d.transaction('i', 'readwrite'); t.objectStore('i').delete(id); t.oncomplete = t.onerror = t.onabort = ok; }); } catch (e) {} };
  const dropChat = c => (c.m || []).forEach(x => { (x.f || []).forEach(f => ATT.forget(f.id)); if (x.g && x.g.id) gDel(x.g.id); }); // hapus lampiran & gambar milik sebuah chat
  const gPut = async (id, blob) => { try { const d = await GDB(); await new Promise(ok => { const t = d.transaction('i', 'readwrite'); t.objectStore('i').put(blob, id); t.oncomplete = t.onerror = t.onabort = ok; }); } catch (e) {} };
  const gGet = async id => { try { const d = await GDB(); return await new Promise(ok => { const q = d.transaction('i').objectStore('i').get(id); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } };
  async function fetchImg(p, wh, seed, sg) { // minta server membuat gambar; ulangi sekali bila sibuk
    let msg = 'Gagal membuat gambar';
    for (let n = 0; n < 2; n++) {
      let r; try { r = await fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: sg, body: JSON.stringify({ prompt: p, w: wh[0], h: wh[1], seed }) }); }
      catch (e) { if (e.name === 'AbortError') throw e; msg = 'Tidak bisa terhubung ke server'; continue; }
      if (r.ok && /^image\//.test(r.headers.get('content-type') || '')) return { blob: await r.blob(), model: r.headers.get('x-image-model') || '' };
      let j = null; try { j = await r.json(); } catch (e) {}
      msg = (j && j.error) || 'Server gambar error (' + r.status + ')';
      if (r.status !== 502 && r.status !== 504 && r.status !== 429) break;
      await new Promise(ok => setTimeout(ok, 4000));
    }
    throw new Error(msg);
  }
  function gShow(el, g, last) {
    el.classList.add('gm'); el.__g = g;
    el.innerHTML = '<img class="gimg" alt="Gambar buatan Slate" width="' + (+g.w || 1024) + '" height="' + (+g.h || 1024) + '">';
    const im = el.querySelector('.gimg');
    if (g.url) im.src = g.url; // riwayat lama
    else gGet(g.id).then(bl => { if (bl) { el.__u = URL.createObjectURL(bl); im.src = el.__u; } else { im.remove(); el.insertAdjacentHTML('afterbegin', '<div class="gcap">Gambar tidak tersimpan di perangkat ini. Tekan Ulangi untuk membuat lagi.</div>'); } });
    actions(el, g.prompt, last);
    const a = el.querySelector('.acts');
    ['spk', 'Lanjutkan', 'Lebih singkat', 'Beri contoh'].forEach(k => { const b = a.querySelector('[data-a="' + k + '"]'); if (b) b.remove(); });
    a.insertAdjacentHTML('afterbegin', '<button data-a="dl" aria-label="Unduh gambar">' + SV.dl + '</button>');
  }
  async function dl(g) {
    if (!g) return;
    try {
      const b = g.url ? await (await fetch(g.url)).blob() : await gGet(g.id); if (!b) throw new Error('kosong'); const ext = /png/.test(b.type) ? 'png' : /webp/.test(b.type) ? 'webp' : 'jpg';
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'slate-' + (g.seed || Date.now()) + '.' + ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Gambar diunduh');
    } catch (e) { toast('Tekan lama gambar untuk menyimpan'); }
  }
  async function genImage(text, redo) {
    const el = bubble('a', '<div class="gph" style="--ar:1"></div><div class="think">Slate sedang melukis\u2026</div>'); el.classList.add('gm');
    busy = true; document.body.classList.add('busy'); ac = new AbortController(); const sg = ac.signal; let g = null, err = '';
    try {
      let p, ratio;
      if (redo) { p = redo.prompt; ratio = redo.ratio; }
      else {
        const pv = [...cur.m].reverse().find(x => x.r === 'a'), prev = pv && pv.g ? pv.g.prompt : '';
        try {
          const r = await fetch('/api/imgprompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: sg, body: JSON.stringify({ text, prev }) });
          const j = r.ok ? await r.json() : null; if (j && j.prompt) { p = j.prompt; ratio = j.ratio; }
        } catch (e) { if (e.name === 'AbortError') throw e; }
        if (!p) p = text; // bila penyusun prompt gagal, pakai kalimat pengguna apa adanya
      }
      if (/^REFUSE\b/i.test(p)) throw new Error('Permintaan ini tidak bisa dibuat menjadi gambar. Coba deskripsi lain.');
      if (!RATIOS[ratio]) ratio = guessRatio(text || p);
      const wh = RATIOS[ratio], seed = Math.floor(Math.random() * 1e9);
      el.querySelector('.gph').style.setProperty('--ar', wh[0] + '/' + wh[1]);
      const { blob } = await fetchImg(p, wh, seed, sg);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await gPut(id, blob);
      g = { id, prompt: p, ratio, w: wh[0], h: wh[1], seed };
    } catch (e) { if (e.name === 'AbortError') el.remove(); else err = e.message || 'Gagal membuat gambar'; }
    busy = false; document.body.classList.remove('busy');
    if (g && cur) { cur.m.push({ r: 'a', c: '(Slate membuat gambar dari prompt: ' + g.prompt + ')', g }); save(); gShow(el, g, true); msgs.scrollTop = msgs.scrollHeight; }
    else if (err) { el.classList.remove('gm'); el.innerHTML = esc('Gagal: ' + err); }
  }
  msgs.addEventListener('click', e => { // ketuk gambar = tampil penuh
    const im = e.target.closest('.gimg'); if (!im) return;
    const lb = document.createElement('div'); lb.id = 'lb'; lb.innerHTML = '<img alt="" src="' + esc(im.src) + '">'; lb.onclick = () => lb.remove(); document.body.appendChild(lb);
  });
  function regen() { if (busy || !cur) return; const l = cur.m.at(-1), g = l && l.g; if (l.r !== 'user') cur.m.pop(); msgs.lastElementChild?.remove(); save(); g ? genImage('', g) : ask(); }

  function editLast() {
    if (busy || !cur) return;
    while (cur.m.length && cur.m.at(-1).r !== 'user') cur.m.pop();
    const u = cur.m.pop(); if (!u) return;
    save(); render(); ATT.restore(u.f); q.value = u.c; q.focus(); q.oninput();
  }
  function share() {
    if (!cur) return;
    const text = cur.t + '\n\n' + cur.m.map(x => (x.r === 'user' ? 'Saya: ' : 'Slate: ') + (x.f && x.f.length ? '[' + x.f.map(f => f.name).join(', ') + '] ' : '') + x.c).join('\n\n');
    if (navigator.share) navigator.share({ title: cur.t, text }).catch(() => {}); else copy(text).then(() => toast('Percakapan tersalin'));
  }
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 220) + 'px'; };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && innerWidth > 760) { e.preventDefault(); send(q.value); } };
  $('#go').onclick = () => busy ? ac.abort() : send(q.value);
  $('#nc2').onclick = $('#clr').onclick = newChat;
  $('#hbtn').onclick = () => nav(true); $('#sbc').onclick = $('#scrim').onclick = () => nav(false);
  $('#hq').oninput = list;
  $('#exs').onclick = e => { const c = e.target.closest('.chip'); if (c) send(c.textContent); };
  $('#opts').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; const on = c.classList.contains('on'); $$('#opts .chip').forEach(x => x.classList.remove('on')); if (!on) c.classList.add('on'); style = on ? '' : c.textContent; };
  $('#mode').onclick = e => { e.stopPropagation(); const o = $('#mm').classList.toggle('on'); $('#mode').setAttribute('aria-expanded', o); };
  $('#mm').onclick = e => { const b = e.target.closest('.mi'); if (!b) return; $$('.mi').forEach(x => x.classList.remove('on')); b.classList.add('on'); mode = b.dataset.id; $('#mn').textContent = b.textContent; q.placeholder = mode === 'gambar' ? 'Deskripsikan gambar yang ingin dibuat\u2026' : 'Tulis pesan atau lampirkan file\u2026'; $('#mm').classList.remove('on'); if (!cur || !cur.m.length) render(); };
  document.addEventListener('click', e => { if (!e.target.closest('.mw')) $('#mm').classList.remove('on'); const c = e.target.closest('[data-cp]'); if (c) copy(c.parentElement.querySelector('code').textContent); });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
  $('#mic').onclick = () => {
    if (!SR) return toast('Mikrofon tidak didukung di perangkat ini');
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'id-ID'; rec.interimResults = true; $('#mic').classList.add('rec');
    rec.onresult = e => { q.value = [...e.results].map(r => r[0].transcript).join(''); q.oninput(); };
    const done = () => { $('#mic').classList.remove('rec'); rec = null; };
    rec.onend = done; rec.onerror = e => { toast(e && e.error === 'not-allowed' ? 'Izin mikrofon ditolak' : e && e.error === 'no-speech' ? 'Tidak ada suara terdengar' : 'Mikrofon tidak bisa dipakai'); done(); };
    rec.start();
  };
  // ===== Liquid Glass: pembiasan SVG (feDisplacementMap) + backdrop-filter =====
  // Chromium/WebView menampilkan pembiasan penuh; browser lain memakai kaca buram (fallback CSS).
  const LQ = (function () {
    const SEL = '#nav,.cbox,.pbox'; // hanya panel besar agar ringan
    if (!/Chrome\/\d+/.test(navigator.userAgent)) return { scan() {}, pulse() {} };
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;pointer-events:none';
    const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs); document.body.appendChild(svg);
    const cache = new Map();
    function mapURL(w, h, r, b) {
      const s = Math.min(1, 280 / Math.max(w, h)), cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
      const rs = Math.min(r * s, Math.min(cw, ch) / 2), bs = Math.max(1, Math.min(b * s, Math.min(cw, ch) / 2));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d'), im = g.createImageData(cw, ch), d = im.data, hx = cw / 2, hy = ch / 2;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const X = i + .5 - hx, Y = j + .5 - hy, ax = Math.abs(X) - (hx - rs), ay = Math.abs(Y) - (hy - rs), sx = X < 0 ? -1 : 1, sy = Y < 0 ? -1 : 1;
        let nx, ny, sd;
        if (ax > 0 && ay > 0) { const l = Math.hypot(ax, ay); nx = ax / l * sx; ny = ay / l * sy; sd = l - rs; }
        else if (ax > ay) { nx = sx; ny = 0; sd = ax - rs; } else { nx = 0; ny = sy; sd = ay - rs; }
        const t = -sd / bs, k = (j * cw + i) * 4; let rr = 128, gg = 128;
        if (t < 1) { const u = 1 - Math.max(0, t), m = 1 - Math.pow(1 - u * u * u * u, .25); rr = 128 - nx * m * 127; gg = 128 - ny * m * 127; }
        d[k] = rr; d[k + 1] = gg; d[k + 2] = 128; d[k + 3] = 255;
      }
      g.putImageData(im, 0, 0); return c.toDataURL();
    }
    function filterId(w, h, r) {
      const key = w + 'x' + h + 'x' + r; if (cache.has(key)) return cache.get(key);
      const id = 'lq' + cache.size, b = Math.min(18, Math.min(w, h) / 2 * .85), S = b * 1.9, u = mapURL(w, h, r, b);
      const ch = (sc, m, n) => '<feDisplacementMap in="SourceGraphic" in2="m" scale="' + sc + '" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix type="matrix" values="' + m + '" result="' + n + '"/>';
      defs.insertAdjacentHTML('beforeend', '<filter id="' + id + '" x="0" y="0" width="' + w + '" height="' + h + '" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="' + u + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="m"/>' +
        ch(S, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'cr') + ch(S * .94, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'cg') + ch(S * .88, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'cb') +
        '<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/></filter>');
      cache.set(key, id); return id;
    }
    function apply(el) {
      if (document.body.classList.contains('busy') && el.classList.contains('a')) return; // gelembung yang sedang mengetik
      const w = el.offsetWidth, h = el.offsetHeight; if (w < 8 || h < 8) return; // offsetWidth: tidak terpengaruh transform animasi GSAP
      const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      el.style.setProperty('--lqf', 'url(#' + filterId(w, h, Math.round(rad)) + ')');
    }
    const ro = new ResizeObserver(es => es.forEach(e => apply(e.target)));
    function add(el) { if (el.__lq) return; el.__lq = 1; ro.observe(el); apply(el); }
    function scan(r) { if (r.matches && r.matches(SEL)) add(r); if (r.querySelectorAll) r.querySelectorAll(SEL).forEach(add); }
    scan(document.body);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
    // denyut pembiasan: skala displacement melonjak lalu kembali elastis (GSAP)
    function pulse(el, k) {
      const g = window.gsap, m = ((el.style.getPropertyValue('--lqf') || '').match(/#(lq\d+)/) || [])[1]; if (!g || !m) return;
      const f = svg.querySelector('#' + m); if (!f) return;
      f.querySelectorAll('feDisplacementMap').forEach(n => { const b = n.__b || (n.__b = parseFloat(n.getAttribute('scale'))); g.fromTo(n, { attr: { scale: b * k } }, { attr: { scale: b }, duration: 1.3, ease: 'power3.out', overwrite: true }); });
    }
    return { scan(r) { r.querySelectorAll(SEL).forEach(apply); }, pulse };
  })();
  window.LQ = LQ;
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
  // profil: ketuk untuk mengganti nama
  function setName(n) { $('#pn').textContent = n || 'Pengguna'; $('#av').textContent = (n || 'S').trim().charAt(0).toUpperCase() || 'S'; }
  try { const n = localStorage.getItem('slate:name'); if (n) setName(n); } catch (e) {}
  $('#prof').onclick = () => {
    const p = $('#pn'); if (p.isContentEditable) return;
    p.contentEditable = 'true'; p.focus(); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Ketik nama lalu tekan Enter');
    p.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); p.blur(); } };
    p.onblur = () => { p.contentEditable = 'false'; const n = p.textContent.trim().slice(0, 20); try { n ? localStorage.setItem('slate:name', n) : localStorage.removeItem('slate:name'); } catch (e) {} setName(n); getSelection().removeAllRanges(); };
  };
  if (innerWidth > 760) document.body.classList.remove('nosb');
  render();
  FX.boot();
})();

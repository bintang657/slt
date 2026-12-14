(function () {
  const FX = window.FX || new Proxy({}, { get: () => () => {} }); // fx.js opsional
  const ATT = window.ATT || { fl: () => '', state: () => ({ loading: 0, ok: 0, bad: 0 }), take: () => [], restore() {}, clear() {}, forget() {}, imgCount: () => 0, pack: async ms => ms.map(x => ({ role: x.r === 'user' ? 'user' : 'assistant', content: x.c })) }; // files.js opsional
  const PLG = window.PLG || { pack: () => null }; // plugins.js opsional
  const OUT = window.OUT || { pre: t => t, post: h => h, strip: t => t }; // outfile.js opsional (kartu unduh file)
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const q = $('#q'), msgs = $('#msgs'), view = $('#view');
  const KEY = 'slate:v2', SETTINGS_KEY = 'slate:settings:v1';
  let userSettings = { allowWebSearch: true, responseStyle: 'balanced', assistantMode: 'auto' };
  try { const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); userSettings = { allowWebSearch: s.allowWebSearch !== false, responseStyle: ['concise', 'balanced', 'detailed'].includes(s.responseStyle) ? s.responseStyle : 'balanced', assistantMode: ['auto', 'writing', 'learning', 'analysis', 'brainstorm', 'research', 'planning'].includes(s.assistantMode) ? s.assistantMode : 'auto' }; } catch (_) {}
  const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings)); } catch (_) {} };
  let chats = [], cur = null, ac = null, busy = false;
  try { localStorage.removeItem('slate:mode'); } catch (_) {}
  try { chats = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { chats = []; }
  // buang entri rusak/kosong agar satu data korup tidak mematikan seluruh aplikasi saat dibuka
  chats = (Array.isArray(chats) ? chats : []).filter(c => c && c.id != null && typeof c.t === 'string' && Array.isArray(c.m))
    .map(c => { c.m = c.m.filter(x => x && typeof x.c === 'string' && (x.r === 'user' || x.r === 'a')); return c; }).filter(c => c.m.length);
  const save = () => {
    while (chats.length > 50) dropChat(chats.pop()); // batasi 50 chat; lampiran & gambar milik chat yang dibuang ikut dihapus
    try { localStorage.setItem(KEY, JSON.stringify(chats)); } catch (e) { if (!save.warned) { save.warned = 1; toast('Penyimpanan penuh. Chat terbaru mungkin tidak tersimpan; coba hapus chat lama.'); } }
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); // kutip ikut di-escape agar tidak bisa menyuntik atribut di href
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
  ATT.toast = toast; OUT.toast = toast;
  const setBusy = value => {
    busy = !!value; document.body.classList.toggle('busy', busy);
    q.placeholder = busy ? 'AI sedang bekerja — pesan tetap di kolom; kirim lagi setelah selesai' : 'Tulis pesan atau lampirkan file…';
    $('#go').setAttribute('aria-label', busy ? (q.value.trim() ? 'Pesan belum dikirim' : 'Hentikan proses AI') : 'Kirim');
    $('#go').title = busy ? (q.value.trim() ? 'Pesan tetap di kolom; kirim ulang setelah AI selesai' : 'Hentikan proses AI') : 'Kirim pesan';
  };
  const copy = t => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Sudah disalin.'), () => toast('Tidak bisa menyalin.'));
  const inl = s => s.replace(/(^|[^`])`([^`\n]+)`/g, '$1<code>$2</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const isRow = l => /^\s*\|.+\|\s*$/.test(l);
  function md(t) {
    return OUT.post(esc(OUT.pre(t)).split(/(```[\s\S]*?(?:```|$))/).map(p => {
      if (p.startsWith('```')) return '<pre><button class="cp" data-cp>Salin</button><code>' + p.replace(/^```[^\n`]*\n?/, '').replace(/```$/, '') + '</code></pre>';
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
  const greet = () => 'Mau dibantu apa?';
  const EX_POOL = ["Ringkas artikel ini jadi 5 poin utama", "Bantu tulis email yang hangat tapi profesional", "Jelaskan konsep fotosintesis dengan sederhana", "Buat rencana perjalanan 3 hari yang santai", "Terjemahkan kalimat ini agar terdengar natural", "Bantu susun menu makan seminggu yang praktis", "Apa yang perlu diperhatikan sebelum menyewa rumah?", "Buat jadwal belajar bahasa Inggris 20 menit sehari", "Analisis pro dan kontra dari pilihan ini", "Beri ide hadiah untuk teman yang suka membaca", "Tolong perbaiki tata bahasa dan alur tulisan ini", "Jelaskan inflasi dengan contoh sehari-hari", "Bantu buat daftar pertanyaan untuk wawancara kerja", "Susun rencana olahraga pemula di rumah", "Buat caption promosi yang singkat dan menarik", "Bandingkan dua opsi ini secara objektif", "Bantu pecah proyek besar ini jadi langkah kecil", "Jelaskan isi dokumen yang saya lampirkan", "Apa pertanyaan penting saat konsultasi dokter?", "Buat cerita pendek tentang hujan dan harapan", "Bantu rancang anggaran bulanan sederhana", "Jelaskan berita ini dengan bahasa yang mudah", "Beri beberapa ide aktivitas akhir pekan", "Bantu saya memahami hasil survei ini", "Buat presentasi ringkas tentang energi terbarukan", "Buat situs portfolio sederhana yang elegan", "Cari ide nama untuk kedai kopi kecil", "Bantu saya menyiapkan percakapan yang sulit", "Tulis ucapan ulang tahun yang personal", "Jelaskan perbedaan tabungan dan deposito"];

  const pickEX = () => { const a = EX_POOL.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 3); };
  const codeIntent = /\b(?:buat(?:kan)?|bikin|tulis|implementasikan|tambahkan|perbaiki|debug|refactor|ubah|modifikasi|optimalkan|generate|build|create|fix|write|add|update|edit|develop|coding)\b/i;
  const codeTarget = /\b(?:kode|code|coding|program|aplikasi|app|website|web|landing\s?page|halaman|html|css|javascript|typescript|python|node(?:\.js)?|js|jsx|ts|tsx|py|java|go|rs|sql|script|fungsi|function|api|proyek|project|file|bug|error|kalkulator|calculator|todo|dashboard|login|form|database|bot|ui|ux|komponen|component|fitur|game|portfolio|widget|tema)\b/i;
  const isCodingTask = text => codeIntent.test(text || '') && codeTarget.test(text || '');

  function bubble(role, html) { const d = document.createElement('div'); d.className = 'm ' + (role === 'user' ? 'u' : 'a'); d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; FX.bubble(d, role); return d; }
  function actions(el, text, last) {
    el.querySelector('.acts')?.remove();
    const a = document.createElement('div'); a.className = 'acts';
    a.innerHTML = '<button data-a="copy" aria-label="Salin">' + SV.copy + '</button>' +
      (last ? '<button class="rg" data-last data-a="rg" aria-label="Ulangi">' + SV.rg + '</button><button data-last data-a="Lanjutkan">Lanjutkan</button><button data-last data-a="Lebih singkat">Lebih singkat</button><button data-last data-a="Beri contoh">Beri contoh</button><button data-last data-a="edit">Edit pesan</button><button data-last data-a="share">Bagikan</button>' : '');
    a.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.a;
      if (k === 'copy') copy(text);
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
    if (window.CodePreview) window.CodePreview.restore(m);
    $('#ttl').textContent = cur ? cur.t : '';
    if (!m.length) {
      msgs.innerHTML = '<div class="empty"><div class="eh"><div class="logo"><img src="assets/icon.png?v=8" alt="" class="lg"></div><b class="hi">' + greet() + '</b></div></div>';
      $('#exs').innerHTML = pickEX().map(t => '<button class="chip">' + t + '</button>').join('');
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
    if (!items.length) { hl.innerHTML = '<p class="note">' + (chats.length ? 'Tidak ditemukan.' : 'Belum ada chat.') + '</p>'; return; }
    hl.innerHTML = '';
    items.forEach(c => {
      const d = document.createElement('div'); d.className = 'hit' + (cur && cur.id === c.id ? ' on' : ''); d.dataset.id = c.id; d.style.setProperty('--i', Math.min(items.indexOf(c), 12));
      d.innerHTML = '<span class="e">' + SV.chat + '</span><div><b></b></div><span class="ha"><button aria-label="Hapus">' + SV.x + '</button></span>';
      d.querySelector('b').textContent = c.t;
      d.onclick = e => { if (busy) { toast('Tunggu sampai AI selesai agar hasilnya tersimpan sebelum berpindah atau menghapus chat.'); return; } if (e.target.closest('.ha')) { chats = chats.filter(z => z.id !== c.id); dropChat(c); save(); if (cur && cur.id === c.id) cur = null; render(); return; } if (cur && cur !== c && !cur.m.length) chats = chats.filter(z => z !== cur); cur = c; render(); nav(false); };
      hl.appendChild(d);
    });
    FX.list(hl);
  }
  function nav(open) { if (innerWidth <= 760) document.body.classList.toggle('nav-open', open); else document.body.classList.toggle('nosb', !open); }
  function newChat() {
    if (busy) { toast('AI masih mengerjakan pesan ini. Hasilnya tetap di chat; tunggu sampai selesai sebelum memulai chat baru.'); return; }
    ATT.clear(); if (cur && !cur.m.length) { chats = chats.filter(c => c !== cur); save(); } cur = null; q.value = ''; $('#web-search').checked = false; render(); nav(false);
  }

  async function ask() {
    const chat = cur;
    const lastUser = [...chat.m].reverse().find(m => m.r === 'user');
    const codeTask = !!(lastUser && lastUser.code);
    if (codeTask) window.CodePreview?.restore(chat.m);
    let lastPreviewSyncLength = 0, lastPreviewSyncAt = 0;
    const el = bubble('a', '<div class="think">Sebentar, ya\u2026</div><div class="dots"><span></span><span></span><span></span></div>');
    FX.dots(el); setBusy(true); ac = new AbortController(); let out = '', tm = 0, dirty = false;
    const near = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 140;
    const paint = () => { tm = 0; if (!dirty) return; dirty = false; const s = near(); el.innerHTML = md(out); if (s) msgs.scrollTop = msgs.scrollHeight; };
    const sched = () => { dirty = true; if (!tm) tm = setTimeout(() => requestAnimationFrame(paint), out.length > 12000 ? 140 : 85); };
    const flush = () => { clearTimeout(tm); paint(); };
    const syncLiveFiles = (source, final) => {
      if (!codeTask || !window.CodePreview || cur !== chat) return;
      window.CodePreview.update(source, !!final);
    };
    try {
      const messages = await ATT.pack(chat.m.slice(-20));
      const webSearchRequested = !!(lastUser && lastUser.webSearch && userSettings.allowWebSearch);
      const searchAttempts = webSearchRequested ? [true, false] : [false];
      for (let attempt = 0; attempt < searchAttempts.length; attempt++) {
        const useWeb = searchAttempts[attempt];
        let r;
        try {
          r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal,
            body: JSON.stringify({ coding: codeTask, assistantMode: codeTask ? 'coding' : (lastUser.assistantMode || 'auto'), webSearch: useWeb, responseStyle: lastUser.responseStyle || 'balanced', messages, plugin: PLG.pack((lastUser || {}).c) }) });
        } catch (e) {
          if (useWeb && !ac.signal.aborted) { toast('Pencarian web gagal; mencoba jawaban langsung…'); continue; }
          throw e;
        }
        if (!r.ok) {
          let e = ''; try { e = (await r.json()).error; } catch (_) {}
          if (useWeb) { toast('Pencarian web gagal; mencoba jawaban langsung…'); continue; }
          throw new Error(e || 'Kode ' + r.status);
        }
        if (r.headers.get('x-slate-search') === '1') { const th = el.querySelector('.think'); if (th) th.textContent = 'Sedang mencari di web…'; }
        else if (attempt > 0) { const th = el.querySelector('.think'); if (th) th.textContent = 'Pencarian tidak menghasilkan jawaban; menjawab tanpa web…'; }
        const rd = r.body.getReader(), dc = new TextDecoder(); let buf = '';
        const line = ln => {
          ln = ln.trim(); if (!ln.startsWith('data:')) return;
          const d = ln.slice(5).trim(); if (!d || d === '[DONE]') return;
          try { const t = JSON.parse(d).choices?.[0]?.delta?.content; if (t) {
            out += t;
            if (codeTask && out.length - lastPreviewSyncLength >= 2048 && Date.now() - lastPreviewSyncAt >= 180) {
              syncLiveFiles(out, false); lastPreviewSyncLength = out.length; lastPreviewSyncAt = Date.now();
            }
            sched();
          } } catch (_) {}
        };
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          buf += dc.decode(value, { stream: true }); let i;
          while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); }
        }
        buf += dc.decode(); if (buf.trim()) line(buf);
        if (out) break;
        if (!useWeb) break;
        toast('Pencarian tidak menghasilkan jawaban; mencoba jawaban langsung…');
      }
      syncLiveFiles(out, true);
      flush();
      if (!out) throw new Error('Jawaban kosong');
    } catch (e) {
      if (e.name === 'AbortError') { syncLiveFiles(out, true); flush(); if (!out) el.remove(); }
      else if (out) { syncLiveFiles(out, true); flush(); toast('Koneksi terputus. Jawaban yang sudah ada tetap tersimpan.'); } // bagian yang sudah diterima tetap disimpan
      else { // gagal total: tampilkan pesan + tombol Ulangi, dan JANGAN simpan sebagai jawaban asisten
        clearTimeout(tm); dirty = false; el.innerHTML = esc('Maaf, ada kendala: ' + e.message);
        const a = document.createElement('div'); a.className = 'acts'; a.innerHTML = '<button class="rg" data-a="rg" aria-label="Ulangi">' + SV.rg + '</button>'; a.onclick = () => regen(); el.appendChild(a);
      }
    }
    setBusy(false);
    if (out) { chat.m.push({ r: 'a', c: out }); save(); actions(el, out, true); }
    else if (ac && ac.signal.aborted) { el.innerHTML = '<div class="think">Proses dihentikan. Prompt tetap tersimpan di riwayat chat.</div>'; }
    LQ.scan(msgs);
  }
  function send(text) {
    text = (text || '').trim();
    if (busy) { if (text) toast('Pesan belum dikirim: AI sedang bekerja. Pesan tetap di kolom; kirim lagi setelah selesai.'); return; }
    if (text.length > 30000) toast('Pesan ini panjang. Sebagian mungkin terpotong; lebih baik lampirkan sebagai file.');
    const st = ATT.state(); if (st.loading) return toast('Sebentar, filenya masih dibuka\u2026');
    if (!text && !st.ok) { if (st.bad) toast('File ini tidak bisa dibuka.'); return; }
    const files = ATT.take(); if (ATT.imgCount(files) > 4) toast('Aku hanya bisa membaca 4 gambar sekaligus.');
    if (!cur) { cur = { id: Date.now(), t: (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40), m: [] }; chats.unshift(cur); }
    else if (!cur.m.length) cur.t = (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40); // chat kosong hasil edit pesan pertama: judul ikut diperbarui
    if (!cur.m.length) view.classList.remove('fresh');
    msgs.querySelector('.empty')?.remove(); $('#exs').innerHTML = ''; $('#ttl').textContent = cur.t;
    $$('.acts [data-last]').forEach(b => b.remove());
    const codeTask = isCodingTask(text + ' ' + files.map(f => f.name || '').join(' '));
    const um = { r: 'user', c: text, responseStyle: userSettings.responseStyle, assistantMode: userSettings.assistantMode };
    if (files.length) um.f = files; if (codeTask) um.code = true;
    if (userSettings.allowWebSearch) um.webSearch = true;
    cur.m.push(um); save(); bubble('user', ATT.fl(files) + esc(text)); q.value = ''; q.style.height = ''; FX.send(); list();
    ask();
  }



  const OLD_IMG = 'https://image.pollinations.ai/prompt/'; // riwayat lama (sebelum perbaikan)
  const safeG = g => g && typeof g.prompt === 'string' && ((typeof g.id === 'string' && /^[a-z0-9]{6,40}$/.test(g.id)) || (typeof g.url === 'string' && g.url.indexOf(OLD_IMG) === 0)) ? g : null;
  // Gambar disimpan di IndexedDB (localStorage terlalu kecil); riwayat hanya menyimpan id + prompt.
  let gdbP; // satu koneksi dipakai ulang (sebelumnya membuka koneksi baru tiap panggilan)
  const GDB = () => gdbP || (gdbP = new Promise((ok, no) => { try { const r = indexedDB.open('slate-img', 1); r.onupgradeneeded = () => r.result.createObjectStore('i'); r.onsuccess = () => ok(r.result); r.onerror = () => { gdbP = null; no(r.error); }; } catch (e) { gdbP = null; no(e); } }));
  const gDel = async id => { try { const d = await GDB(); await new Promise(ok => { const t = d.transaction('i', 'readwrite'); t.objectStore('i').delete(id); t.oncomplete = t.onerror = t.onabort = ok; }); } catch (e) {} };
  const dropChat = c => (c.m || []).forEach(x => { (x.f || []).forEach(f => ATT.forget(f.id)); if (x.g && x.g.id) gDel(x.g.id); }); // hapus lampiran & gambar milik sebuah chat
  const gPut = async (id, blob) => { try { const d = await GDB(); await new Promise(ok => { const t = d.transaction('i', 'readwrite'); t.objectStore('i').put(blob, id); t.oncomplete = t.onerror = t.onabort = ok; }); } catch (e) {} };
  const gGet = async id => { try { const d = await GDB(); return await new Promise(ok => { const q = d.transaction('i').objectStore('i').get(id); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } };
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
  function regen() { if (busy || !cur) return; const l = cur.m.at(-1); if (l && l.r !== 'user') cur.m.pop(); msgs.lastElementChild?.remove(); save(); ask(); }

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
  const settingsLayer = $('#settings-layer'), searchAllowed = $('#setting-web-allowed'), styleSelect = $('#setting-style'), modeSelect = $('#setting-mode');
  const syncSettings = () => { searchAllowed.checked = userSettings.allowWebSearch; styleSelect.value = userSettings.responseStyle; modeSelect.value = userSettings.assistantMode; };
  const closeSettings = () => { settingsLayer.classList.remove('open'); settingsLayer.hidden = true; };
  $('#settings-nav').onclick = () => { nav(false); syncSettings(); settingsLayer.hidden = false; settingsLayer.classList.add('open'); $('#settings-close').focus(); };
  $('#settings-close').onclick = closeSettings;
  settingsLayer.onclick = e => { if (e.target === settingsLayer) closeSettings(); };
  searchAllowed.onchange = () => { userSettings.allowWebSearch = searchAllowed.checked; saveSettings(); syncSettings(); };
  styleSelect.onchange = () => { userSettings.responseStyle = ['concise', 'balanced', 'detailed'].includes(styleSelect.value) ? styleSelect.value : 'balanced'; saveSettings(); };
  modeSelect.onchange = () => { userSettings.assistantMode = ['auto', 'writing', 'learning', 'analysis', 'brainstorm', 'research', 'planning'].includes(modeSelect.value) ? modeSelect.value : 'auto'; saveSettings(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !settingsLayer.hidden) closeSettings(); });
  syncSettings();
  // Input suara memakai Web Speech API bawaan browser; teks tetap bisa diedit sebelum dikirim.
  const voiceBtn = $('#voice-input');
  const SpeechAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
  let speech = null, voiceFinal = '', voiceBase = '';
  if (!SpeechAPI) {
    voiceBtn.disabled = true;
    voiceBtn.title = 'Input suara belum didukung browser ini';
    voiceBtn.setAttribute('aria-label', 'Input suara tidak didukung browser ini');
  } else {
    speech = new SpeechAPI();
    speech.lang = 'id-ID'; speech.continuous = true; speech.interimResults = true;
    speech.onstart = () => { voiceBtn.classList.add('listening'); voiceBtn.setAttribute('aria-label', 'Hentikan input suara'); voiceBtn.title = 'Mendengarkan… tekan untuk berhenti'; };
    speech.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const phrase = e.results[i][0].transcript;
        if (e.results[i].isFinal) voiceFinal += phrase + ' ';
        else interim += phrase;
      }
      q.value = (voiceBase + voiceFinal + interim).trimStart();
      q.dispatchEvent(new Event('input', { bubbles: true }));
    };
    speech.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Input suara gagal: ' + e.error); };
    speech.onend = () => {
      voiceBtn.classList.remove('listening'); voiceBtn.setAttribute('aria-label', 'Mulai input suara'); voiceBtn.title = 'Input suara';
      speech = speech || null;
    };
    voiceBtn.onclick = () => {
      if (voiceBtn.classList.contains('listening')) { try { speech.stop(); } catch (_) {} return; }
      voiceBase = q.value ? q.value.trimEnd() + ' ' : ''; voiceFinal = '';
      try { speech.start(); } catch (_) { toast('Input suara sedang aktif atau belum siap.'); }
    };
  }
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 220) + 'px'; if (busy) { $('#go').setAttribute('aria-label', q.value.trim() ? 'Pesan belum dikirim' : 'Hentikan proses AI'); $('#go').title = q.value.trim() ? 'Pesan tetap di kolom; kirim ulang setelah AI selesai' : 'Hentikan proses AI'; } };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && innerWidth > 760) { e.preventDefault(); send(q.value); } };
  $('#go').onclick = () => { if (!busy) return send(q.value); if (q.value.trim()) return send(q.value); if (ac) { ac.abort(); toast('Menghentikan proses…'); } };
  $('#nc2').onclick = $('#clr').onclick = newChat;
  $('#hbtn').onclick = () => nav(true); $('#sbc').onclick = $('#scrim').onclick = () => nav(false);
  $('#hq').oninput = list;
  $('#exs').onclick = e => { const c = e.target.closest('.chip'); if (c) send(c.textContent); };
  document.addEventListener('click', e => { const c = e.target.closest('[data-cp]'); if (c) copy(c.parentElement.querySelector('code').textContent); });
  // ===== Liquid Glass: pembiasan SVG (feDisplacementMap) + backdrop-filter =====
  // Chromium/WebView menampilkan pembiasan penuh; browser lain memakai kaca buram (fallback CSS).
  const LQ = (function () {
    const SEL = '#nav,.cbox,.pbox'; // hanya panel besar agar ringan
    if (!/Chrome\/\d+/.test(navigator.userAgent)) return { scan() {}, pulse() {} };
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;pointer-events:none';
    const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs); document.body.appendChild(svg);
    const cache = new Map(); let seq = 0; // key -> { id, n }; n = jumlah elemen yang memakai filter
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
      const key = w + 'x' + h + 'x' + r, hit = cache.get(key); if (hit) return hit;
      const id = 'lq' + (++seq), b = Math.min(18, Math.min(w, h) / 2 * .85), S = b * 1.9, u = mapURL(w, h, r, b);
      const ch = (sc, m, n) => '<feDisplacementMap in="SourceGraphic" in2="m" scale="' + sc + '" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix type="matrix" values="' + m + '" result="' + n + '"/>';
      defs.insertAdjacentHTML('beforeend', '<filter id="' + id + '" x="0" y="0" width="' + w + '" height="' + h + '" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="' + u + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="m"/>' +
        ch(S, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'cr') + ch(S * .94, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'cg') + ch(S * .88, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'cb') +
        '<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/></filter>');
      const ent = { id, n: 0, key }; cache.set(key, ent); return ent;
    }
    function release(ent) { // lepas filter lama (data-URL ikut terbuang) bila tak ada elemen yang memakainya
      if (!ent || --ent.n > 0) return;
      const f = svg.querySelector('#' + ent.id); if (f) f.remove(); cache.delete(ent.key);
    }
    function apply(el) {
      if (document.body.classList.contains('busy') && el.classList.contains('a')) return; // gelembung yang sedang mengetik
      const w = el.offsetWidth, h = el.offsetHeight; if (w < 8 || h < 8) return; // offsetWidth: tidak terpengaruh transform animasi GSAP
      const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      const ent = filterId(w, h, Math.round(rad)); if (el.__lqe === ent) return;
      ent.n++; el.style.setProperty('--lqf', 'url(#' + ent.id + ')'); const old = el.__lqe; el.__lqe = ent; release(old);
    }
    const ro = new ResizeObserver(es => es.forEach(e => apply(e.target)));
    function add(el) { if (el.__lq) return; el.__lq = 1; ro.observe(el); apply(el); }
    function scan(r) { if (r.matches && r.matches(SEL)) add(r); if (r.querySelectorAll) r.querySelectorAll(SEL).forEach(add); }
    scan(document.body);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !msgs.contains(n)) scan(n); }))).observe(document.body, { childList: true, subtree: true });
    // denyut pembiasan: skala displacement melonjak lalu kembali elastis (GSAP)
    function pulse(el, k) {
      const g = window.gsap, m = ((el.style.getPropertyValue('--lqf') || '').match(/#(lq\d+)/) || [])[1]; if (!g || !m) return;
      const f = svg.querySelector('#' + m); if (!f) return;
      f.querySelectorAll('feDisplacementMap').forEach(n => { const b = n.__b || (n.__b = parseFloat(n.getAttribute('scale'))); g.fromTo(n, { attr: { scale: b * k } }, { attr: { scale: b }, duration: 1.3, ease: 'power3.out', overwrite: true }); });
    }
    return { scan(r) { r.querySelectorAll(SEL).forEach(apply); }, pulse };
  })();
  window.LQ = LQ;
  // pintasan papan ketik
  addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    if (e.altKey && k === 'h') { e.preventDefault(); nav(innerWidth <= 760 ? !document.body.classList.contains('nav-open') : document.body.classList.contains('nosb')); }
    else if (e.altKey && k === 'n') { e.preventDefault(); newChat(); }
  });
  if (innerWidth > 760) document.body.classList.remove('nosb');
  render();
  FX.boot();
})();

(function () {
  const FX = window.FX || new Proxy({}, { get: () => () => {} }); // fx.js opsional
  const ATT = window.ATT || { fl: () => '', state: () => ({ loading: 0, ok: 0, bad: 0 }), take: () => [], restore() {}, clear() {}, forget() {}, imgCount: () => 0, pack: async ms => ms.map(x => ({ role: x.r === 'user' ? 'user' : 'assistant', content: x.c })) }; // files.js opsional
  const PLG = window.PLG || { pack: () => null }; // plugins.js opsional
  const OUT = window.OUT || { pre: t => t, post: h => h, strip: t => t }; // outfile.js opsional (kartu unduh file)
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const q = $('#q'), msgs = $('#msgs'), view = $('#view');
  const KEY = 'slate:v2';
  let chats = [], cur = null, mode = 'chat', ac = null, busy = false;
  try { mode = localStorage.getItem('slate:mode') === 'agent' ? 'agent' : 'chat'; } catch (_) {}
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
      if (p.startsWith('```')) return '<pre><button class="cp" data-cp>Salin</button><button class="cp ed" data-ed data-lang="' + ((p.match(/^```([^\n`]*)/) || [])[1] || '').trim().replace(/[^\w+#.-]/g, '') + '">Editor</button><code>' + p.replace(/^```[^\n`]*\n?/, '').replace(/```$/, '') + '</code></pre>';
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
  const EX_POOL = ["Debug error JavaScript berikut", "Review kode dan cari potensi bug", "Buat struktur proyek Node.js", "Jelaskan kode ini baris per baris", "Ubah kode ini jadi lebih singkat dan rapi", "Buatkan REST API sederhana dengan Express", "Kenapa aplikasiku lambat? Bantu cari penyebabnya", "Tulis unit test untuk fungsi berikut", "Jelaskan perbedaan async/await dan Promise", "Buat query SQL untuk laporan penjualan bulanan", "Rapikan regex ini dan jelaskan cara kerjanya", "Buat skrip Python untuk merapikan file CSV", "Jelaskan konsep closure dengan contoh sederhana", "Bantu rancang database untuk aplikasi toko online", "Ubah kode ini dari JavaScript ke TypeScript", "Buat halaman login yang rapi dengan HTML dan CSS", "Cara deploy proyek ke Vercel langkah demi langkah", "Tulis README yang bagus untuk proyekku", "Cari celah keamanan pada kode berikut", "Buat fungsi debounce dan jelaskan kegunaannya", "Ringkas teks berikut jadi poin-poin penting", "Bantu tulis email profesional untuk klien", "Beri ide nama dan slogan untuk proyek baru", "Jelaskan Git branch, merge, dan rebase dengan mudah", "Buat jadwal belajar pemrograman 30 hari", "Terjemahkan teks ini ke bahasa Inggris yang natural", "Jelaskan cara kerja API dan JSON untuk pemula", "Buat bot Telegram sederhana dengan Node.js", "Optimalkan performa halaman web saya", "Buat animasi CSS yang halus untuk tombol", "Bantu perbaiki pesan error 500 di server", "Jelaskan apa itu Docker dengan analogi sehari-hari", "Buat kalkulator sederhana dengan JavaScript", "Susun rencana fitur untuk aplikasi chat", "Jelaskan perbedaan SQL dan NoSQL", "Tulis caption menarik untuk promosi produk"];
  const pickEX = () => { const a = EX_POOL.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 3); };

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
        body: JSON.stringify({ mode, messages: await ATT.pack(cur.m.slice(-20)), plugin: PLG.pack(([...cur.m].reverse().find(x => x.r === 'user') || {}).c) }) });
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
  const codeIntent = /\b(?:buat(?:kan)?|bikin|tulis|implementasikan|tambahkan|perbaiki|debug|refactor|ubah|modifikasi|optimalkan|generate|build|create|fix|write|add|update|edit|develop)\b/i;
  const codeTarget = /\b(?:kode|code|coding|program|aplikasi|app|website|web|landing\s?page|halaman|html|css|javascript|typescript|python|node(?:\.js)?|script|fungsi|function|api|proyek|project|file|bug|error|kalkulator|calculator|todo|dashboard|login|form|database|bot|ui|ux|tampilan|komponen|component|fitur|game|portfolio|widget|tema)\b/i;
  function shouldUseAgent(text) { return codeIntent.test(text) && codeTarget.test(text); }
  const AGENT_TOOL = { plan: 'Menyusun rencana', list_files: 'Memeriksa file', read_file: 'Membaca kode', write_file: 'Menulis kode', edit_file: 'Mengubah kode', delete_file: 'Menghapus file', search_code: 'Mencari kode', analyze_file: 'Memeriksa hasil', finish: 'Menyelesaikan tugas' };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function applyFileLive(change) {
    if (change.action === 'delete' || typeof change.content !== 'string') return window.IDE.applyChange(change);
    const content = change.content;
    // Animasi bertahap dengan jeda terasa seperti agent sedang mengetik, bukan
    // menukar seluruh file sekaligus. Batas waktu per file mencegah file besar
    // membuat UI terasa macet.
    const frames = Math.min(300, Math.max(8, Math.ceil(content.length / 24)));
    const totalMs = Math.min(8000, Math.max(500, content.length * 1.2));
    const delay = totalMs / frames;
    window.IDE.updateLiveFile(change.path, '');
    for (let i = 1; i <= frames; i++) {
      window.IDE.updateLiveFile(change.path, content.slice(0, Math.ceil(content.length * i / frames)));
      if (i < frames) await pause(delay);
    }
    window.IDE.applyChange(change);
  }
  async function askAgent(task) {
    const el = bubble('a', '<div class="think">Slate menyiapkan pekerjaan di Code Editor…</div><div class="dots"><span></span><span></span><span></span></div>');
    FX.dots(el); busy = true; document.body.classList.add('busy'); ac = new AbortController();
    let out = '', status = 'Slate sedang mengerjakan kode di Code Editor…';
    const draw = text => { el.innerHTML = md(text || ('`' + status + '`')); msgs.scrollTop = msgs.scrollHeight; };
    try {
      if (!window.IDE) throw new Error('Code Editor belum siap. Muat ulang halaman lalu coba lagi.');
      window.IDE.open();
      const files = window.IDE.getFiles();
      const r = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal, body: JSON.stringify({ task, files }) });
      if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Kode ' + r.status); }
      const rd = r.body.getReader(), dc = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dc.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!chunk.startsWith('data:')) continue;
          let ev; try { ev = JSON.parse(chunk.slice(5).trim()); } catch (_) { continue; }
          if (ev.type === 'start' && Array.isArray(ev.warnings) && ev.warnings.length) toast('Perhatian workspace: ' + ev.warnings.join(' '));
          else if (ev.type === 'step') { status = (AGENT_TOOL[ev.tool] || 'Mengerjakan') + (ev.args && ev.args.path ? ': ' + ev.args.path : '…'); toast('Slate · ' + status); if (!out) draw('`' + status + '`'); }
          else if (ev.type === 'file') { status = 'Sedang menulis ' + ev.path + '…'; toast('Slate sedang menulis ' + ev.path); if (!out) draw('`' + status + '`'); await applyFileLive(ev); }
          else if (ev.type === 'token') { out += ev.text || ''; draw(out); }
          else if (ev.type === 'done') {
            const changes = Array.isArray(ev.changes) ? ev.changes : [];
            changes.forEach(c => window.IDE.applyChange(c));
            const primary = changes.find(c => /\.html?$/i.test(c.path)) || changes[0];
            window.IDE.setFiles(window.IDE.getFiles(), primary && primary.path);
            window.IDE.open();
          } else if (ev.type === 'error') throw new Error(ev.message || 'Agent gagal');
        }
      }
      if (!out) out = 'Tugas selesai. Hasil kode sudah dibuka di Code Editor.';
      draw(out);
    } catch (e) {
      if (e.name === 'AbortError') { out = out || 'Agent dihentikan. Perubahan yang sudah dibuat tetap ada di Code Editor.'; draw(out); }
      else { out = 'Gagal: ' + e.message; draw(out); toast(e.message); }
    } finally {
      busy = false; document.body.classList.remove('busy');
      if (out && cur) { cur.m.push({ r: 'a', c: out }); save(); actions(el, out, true); }
      LQ.scan(msgs);
    }
  }

  function setMode(next) {
    mode = next === 'agent' ? 'agent' : 'chat';
    try { localStorage.setItem('slate:mode', mode); } catch (_) {}
    $$('.mode-choice').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const help = $('#mode-help');
    if (help) help.textContent = mode === 'agent'
      ? 'Agent mengubah file langsung di Code Editor. Proyek besar didukung; batas teknis model dan layanan tetap berlaku.'
      : 'Diskusi dan tanya jawab. Permintaan coding otomatis dialihkan ke Agent.';
  }
  function send(text) {
    text = (text || '').trim(); if (busy) return;
    if (text.length > 30000) toast('Pesan sangat panjang: bagian tengahnya akan dipotong. Lampirkan sebagai file bila perlu.');
    const st = ATT.state(); if (st.loading) return toast('Tunggu, file masih dibaca\u2026');
    if (!text && !st.ok) { if (st.bad) toast('File gagal dibaca'); return; }
    const files = ATT.take(); if (ATT.imgCount(files) > 4) toast('Hanya 4 gambar pertama yang dibaca');
    // Chat otomatis mengalihkan permintaan coding; Agent selalu mengerjakan lewat Code Editor.
    // Lampiran memakai Chat karena Agent bekerja langsung pada workspace editor.
    const wantsAgent = mode === 'agent' || shouldUseAgent(text);
    const useAgent = wantsAgent && files.length === 0;
    if (wantsAgent && files.length) toast('Lampiran dikirim lewat Chat. Untuk Agent, gunakan file di Code Editor.');
    else if (mode === 'chat' && shouldUseAgent(text)) toast('Permintaan coding dialihkan ke Agent dan Code Editor dibuka.');
    if (!cur) { cur = { id: Date.now(), t: (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40), m: [] }; chats.unshift(cur); }
    else if (!cur.m.length) cur.t = (text || (files[0] && files[0].name) || 'Lampiran').slice(0, 40); // chat kosong hasil edit pesan pertama: judul ikut diperbarui
    if (!cur.m.length) view.classList.remove('fresh');
    msgs.querySelector('.empty')?.remove(); $('#exs').innerHTML = ''; $('#ttl').textContent = cur.t;
    $$('.acts [data-last]').forEach(b => b.remove());
    const um = { r: 'user', c: text }; if (files.length) um.f = files; if (useAgent) um.agent = true; cur.m.push(um); save(); bubble('user', ATT.fl(files) + esc(text)); q.value = ''; q.style.height = ''; FX.send(); list(); useAgent ? askAgent(text) : ask();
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
  function regen() { if (busy || !cur) return; const l = cur.m.at(-1); if (l && l.r !== 'user') cur.m.pop(); msgs.lastElementChild?.remove(); save(); const u = cur.m.at(-1); u && u.agent ? askAgent(u.c) : ask(); }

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
  setMode(mode);
  $('.mode-select').onclick = e => { const b = e.target.closest('[data-mode]'); if (b && !busy) setMode(b.dataset.mode); };
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 220) + 'px'; };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && innerWidth > 760) { e.preventDefault(); send(q.value); } };
  $('#go').onclick = () => busy ? ac.abort() : send(q.value);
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

/* Slate — lampiran. File apa pun dibaca di perangkat (jadi teks atau gambar), lalu dikirim ke Slate.
   PDF, Word, Excel, PowerPoint, ZIP, dll. diekstrak di browser. Pustaka (pdf.js, JSZip, SheetJS)
   dimuat dari CDN hanya saat dibutuhkan, jadi tidak memperlambat buka app. */
window.ATT = (function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const MAXB = 25 * 1024 * 1024; // batas ukuran per file
  const MAXC = 60000;            // batas karakter teks per file yang dikirim
  const MAXN = 6;                // lampiran per pesan
  const MAXI = 4;                // gambar yang dibaca per pesan
  let pend = [];                 // lampiran yang menunggu dikirim
  const FILES = new Map();       // id -> { text, imgs } (cadangan di IndexedDB)

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fsz = n => { n = n || 0; return n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; };
  const ext = n => (String(n).split('.').pop() || '').toLowerCase();
  const toast = t => { if (api.toast) api.toast(t); };
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const thumb = u => typeof u === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(u);

  /* ---------- penyimpanan: isi file disimpan di IndexedDB agar riwayat tetap bisa ditanya ulang ---------- */
  const DB = (function () {
    let p;
    const open = () => p || (p = new Promise((ok, no) => {
      try { const r = indexedDB.open('slate-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); }
    }));
    const run = (mode, fn) => open().then(db => new Promise((ok, no) => {
      const t = db.transaction('f', mode), rq = fn(t.objectStore('f'));
      t.oncomplete = () => ok(rq.result); t.onerror = t.onabort = () => no(t.error);
    }));
    return {
      put: (k, v) => run('readwrite', s => s.put(v, k)).catch(() => {}),
      get: k => run('readonly', s => s.get(k)).catch(() => null),
      del: k => run('readwrite', s => s.delete(k)).catch(() => {})
    };
  })();
  async function getFile(id) { let d = FILES.get(id); if (!d) { d = await DB.get(id); if (d) FILES.set(id, d); } return d || null; }
  function forget(id) { FILES.delete(id); DB.del(id); }

  /* ---------- pemuat pustaka CDN (dengan cadangan) ---------- */
  const LIB = {
    pdf: ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'],
    zip: ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'],
    xls: ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js']
  };
  const loading = {};
  function lib(k, test) {
    if (test()) return Promise.resolve();
    return loading[k] || (loading[k] = (async () => {
      for (const u of LIB[k]) {
        try { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); if (test()) return; } catch (e) {}
      }
      loading[k] = null; throw new Error('Pustaka pembaca gagal dimuat. Cek koneksi internet.');
    })());
  }

  /* ---------- utilitas teks ---------- */
  const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const html2t = s => ent(s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
  const wx = s => ent(s.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>(?=<\/w:tc>)/g, '').replace(/<\/w:tc>/g, ' | ').replace(/<\/w:tr>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
  const px = s => ent(s.replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{2,}/g, '\n').trim();
  const rtf2t = s => s.replace(/\{\\\*[^{}]*\}/g, '').replace(/\\'([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\par(?![a-z])/g, '\n').replace(/\\tab ?/g, '\t').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').replace(/\n{3,}/g, '\n\n').trim();

  function dec(buf) {
    const h = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if (h[0] === 0xFF && h[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
    let s = new TextDecoder('utf-8').decode(buf); if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
    if ((s.match(/\uFFFD/g) || []).length > s.length * .01 + 2) { try { s = new TextDecoder('windows-1252').decode(buf); } catch (e) {} }
    return s;
  }
  function textish(u) {
    const n = Math.min(u.length, 65536); if (!n) return false;
    if ((u[0] === 0xFF && u[1] === 0xFE) || (u[0] === 0xFE && u[1] === 0xFF)) return true;
    let bad = 0; for (let i = 0; i < n; i++) { const c = u[i]; if (c === 0) return false; if (c < 9 || (c > 13 && c < 32 && c !== 27)) bad++; }
    return bad / n < .02;
  }
  function strs(u) { // seperti perintah `strings`: ambil rangkaian karakter yang terbaca dari file biner
    const n = Math.min(u.length, 4e6), out = []; let cur = '';
    for (let i = 0; i < n; i++) { const c = u[i]; if ((c >= 32 && c < 127) || c === 9) cur += String.fromCharCode(c); else { if (cur.length >= 6) out.push(cur); cur = ''; } }
    if (cur.length >= 6) out.push(cur); return out.join('\n');
  }
  function clip(t, it) {
    t = t.replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
    if (t.length <= MAXC) return t;
    const h = Math.floor(MAXC * .7), tl = MAXC - h;
    it.note = (it.note ? it.note + ' · ' : '') + 'dipotong (' + Math.round(t.length / 1000) + 'rb karakter)';
    return t.slice(0, h) + '\n\n[… ' + (t.length - MAXC) + ' karakter di tengah dipotong …]\n\n' + t.slice(-tl);
  }

  /* ---------- pembaca per jenis file ---------- */
  const TX = new Set('txt md markdown csv tsv json jsonl ndjson xml yaml yml toml ini cfg conf env log html htm xhtml css scss sass less js mjs cjs jsx ts tsx py rb php java kt kts c h cpp cc hpp cs go rs swift sh bash zsh ps1 bat cmd sql r lua pl dart vue svelte tex bib srt vtt ass gitignore dockerfile makefile gradle properties lock svg gql graphql proto tf hcl rst adoc org ics vcf'.split(' '));
  const KIND = e => ({ pdf: 'PDF', docx: 'Word', docm: 'Word', dotx: 'Word', odt: 'Dokumen', rtf: 'Dokumen', doc: 'Word lama', pptx: 'Slide', odp: 'Slide', ppt: 'Slide lama', xlsx: 'Excel', xlsm: 'Excel', xls: 'Excel', xlsb: 'Excel', ods: 'Spreadsheet', csv: 'CSV', tsv: 'TSV', json: 'JSON', ipynb: 'Notebook', zip: 'Arsip ZIP', epub: 'EPUB', md: 'Markdown', txt: 'Teks', html: 'HTML' })[e] || (TX.has(e) ? 'Teks/Kode' : 'File');

  async function readImage(file, it) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Gambar tidak bisa dibuka (format tidak didukung browser)')); i.src = url; });
      const shrink = (m, qual) => {
        const s = Math.min(1, m / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', qual);
      };
      it.th = shrink(96, .6); it.note = img.naturalWidth + '×' + img.naturalHeight;
      return { text: '', imgs: [shrink(1280, .82)] };
    } finally { URL.revokeObjectURL(url); }
  }

  async function readPDF(buf, it) {
    await lib('pdf', () => window.pdfjsLib); const P = window.pdfjsLib;
    if (!P.GlobalWorkerOptions.workerSrc) { // worker lintas-origin dimuat lewat blob + importScripts
      const A = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js', B = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      P.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob(['try{importScripts("' + A + '")}catch(e){importScripts("' + B + '")}'], { type: 'text/javascript' }));
    }
    let doc; try { doc = await P.getDocument({ data: new Uint8Array(buf) }).promise; } catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'PDF dilindungi kata sandi' : 'PDF tidak bisa dibuka'); }
    const N = doc.numPages, parts = []; let len = 0, last = 0;
    for (let i = 1; i <= Math.min(N, 300); i++) {
      const pg = await doc.getPage(i), tc = await pg.getTextContent();
      const s = tc.items.map(x => (x.str || '') + (x.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      parts.push('--- Halaman ' + i + ' ---\n' + s); len += s.length; last = i; if (len > MAXC * 3) break;
    }
    it.note = N + ' hlm';
    if (len / Math.max(1, last) < 25) { // hampir tanpa teks = PDF hasil pindai: baca halaman awal sebagai gambar
      const imgs = [], n = Math.min(N, 3);
      for (let i = 1; i <= n; i++) {
        const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(2.5, 1400 / Math.max(v0.width, v0.height)) }), c = document.createElement('canvas');
        c.width = Math.round(v.width); c.height = Math.round(v.height);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: g, viewport: v }).promise; imgs.push(c.toDataURL('image/jpeg', .8));
      }
      it.note = N + ' hlm · hasil pindai, ' + n + ' hlm pertama dibaca sebagai gambar'; return { text: '', imgs };
    }
    if (last < N) it.note += ' · dibaca sampai hlm ' + last;
    return { text: clip(parts.join('\n\n'), it) };
  }

  async function zipOf(buf) { await lib('zip', () => window.JSZip); return JSZip.loadAsync(buf); }
  async function readDocx(buf) {
    const z = await zipOf(buf), f = z.file('word/document.xml'); if (!f) throw new Error('Bukan file Word yang valid');
    let s = wx(await f.async('string')); const fn = z.file('word/footnotes.xml');
    if (fn) { const n = wx(await fn.async('string')); if (n) s += '\n\n[Catatan kaki]\n' + n; }
    return s;
  }
  async function readPptx(buf) {
    const z = await zipOf(buf), num = n => +((n.match(/(\d+)\.xml$/) || [])[1] || 0);
    const sl = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
    if (!sl.length) throw new Error('Bukan file PowerPoint yang valid');
    const out = [];
    for (const n of sl) {
      const k = num(n); let s = px(await z.file(n).async('string')); const nf = z.file('ppt/notesSlides/notesSlide' + k + '.xml');
      if (nf) { const nt = px(await nf.async('string')); if (nt) s += '\n[Catatan pembicara] ' + nt; }
      out.push('--- Slide ' + k + ' ---\n' + s);
    }
    return out.join('\n\n');
  }
  async function readOdf(buf) {
    const z = await zipOf(buf), f = z.file('content.xml'); if (!f) throw new Error('File tidak valid');
    return ent((await f.async('string')).replace(/<text:tab\/>/g, '\t').replace(/<text:line-break\/>/g, '\n').replace(/<\/text:(p|h)>|<\/draw:page>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
  }
  async function readSheet(buf) {
    await lib('xls', () => window.XLSX);
    const wb = XLSX.read(new Uint8Array(buf), { type: 'array' }), cap = Math.max(6000, Math.floor(MAXC / Math.max(1, wb.SheetNames.length)));
    return wb.SheetNames.map(n => {
      let c = XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false }); const rows = c ? c.split('\n').length : 0;
      if (c.length > cap) c = c.slice(0, cap) + '\n[… baris berikutnya dipotong]';
      return '### Sheet: ' + n + ' (' + rows + ' baris)\n' + c;
    }).join('\n\n');
  }
  async function readZip(buf, it) {
    const z = await zipOf(buf), names = Object.keys(z.files).filter(n => !z.files[n].dir);
    let out = 'Isi arsip (' + names.length + ' file):\n' + names.slice(0, 300).map(n => '- ' + n).join('\n') + (names.length > 300 ? '\n… dan ' + (names.length - 300) + ' lainnya' : ''), used = 0, read = 0;
    const cand = names.filter(n => (TX.has(ext(n)) || /\.x?html?$/i.test(n)) && !/(^|\/)(node_modules|\.git|__MACOSX)\//.test(n));
    for (const n of cand) {
      if (used > MAXC * .8) break;
      const sz = ((z.files[n] || {})._data || {}).uncompressedSize; if (sz > 1e6) continue;
      let s = await z.file(n).async('string'); if (/\.x?html?$/i.test(n)) s = html2t(s);
      s = s.slice(0, 20000); out += '\n\n=== ' + n + ' ===\n' + s; used += s.length; read++;
    }
    it.note = names.length + ' file, ' + read + ' dibaca'; return out;
  }
  function readNb(s) {
    try {
      const j = JSON.parse(s);
      return (j.cells || []).map((c, i) => '# [' + (c.cell_type || '?') + ' ' + (i + 1) + ']\n' + [].concat(c.source || []).join('') +
        (c.outputs && c.outputs.length ? '\n# [output]\n' + c.outputs.map(o => [].concat(o.text || (o.data && o.data['text/plain']) || []).join('')).join('\n').slice(0, 1500) : '')).join('\n\n');
    } catch (e) { return s; }
  }

  async function readAny(file, it) {
    if (file.size > MAXB) throw new Error('Lebih dari 25 MB');
    if (!file.size) throw new Error('File kosong');
    const e = ext(file.name), t = file.type || '';
    it.ext = (e.length <= 5 ? e : e.slice(0, 4)).toUpperCase(); it.kind = KIND(e);
    if ((/^image\//.test(t) || /^(png|jpe?g|gif|webp|bmp|avif|heic|heif|ico)$/.test(e)) && e !== 'svg') { it.kind = 'Gambar'; return readImage(file, it); }
    if (/^(audio|video)\//.test(t) || /^(mp3|wav|m4a|ogg|flac|aac|mp4|mov|mkv|webm|avi)$/.test(e)) {
      it.kind = /^audio/.test(t) || /^(mp3|wav|m4a|ogg|flac|aac)$/.test(e) ? 'Audio' : 'Video'; it.note = 'isi belum bisa dibaca'; return { text: '' };
    }
    const buf = await file.arrayBuffer(); let s;
    if (e === 'pdf' || t === 'application/pdf') { it.kind = 'PDF'; return readPDF(buf, it); }
    if (/^(docx|docm|dotx)$/.test(e)) s = await readDocx(buf);
    else if (e === 'pptx') s = await readPptx(buf);
    else if (/^(xlsx|xlsm|xls|xlsb|ods)$/.test(e)) s = await readSheet(buf);
    else if (/^(odt|odp)$/.test(e)) s = await readOdf(buf);
    else if (/^(zip|epub)$/.test(e) || t === 'application/zip') s = await readZip(buf, it);
    else if (e === 'ipynb') s = readNb(dec(buf));
    else if (e === 'rtf') s = rtf2t(dec(buf));
    else if (TX.has(e) || /^text\//.test(t) || /^application\/(json|xml|javascript|x-yaml|yaml|x-sh)/.test(t)) s = dec(buf);
    else {
      const u = new Uint8Array(buf);
      if (textish(u)) { s = dec(buf); it.kind = 'Teks'; }
      else { s = strs(u); it.kind = it.kind === 'File' ? 'Biner' : it.kind; it.note = s.length > 40 ? 'teks diambil seadanya dari file biner' : 'format tidak dikenali'; if (s.length <= 40) s = ''; }
    }
    if (e === 'csv' || e === 'tsv') it.note = Math.max(0, s.split('\n').length - 1) + ' baris';
    if (!s.trim()) { it.note = it.note || 'tidak ada teks yang terbaca'; return { text: '' }; }
    return { text: clip(s, it) };
  }

  /* ---------- baki lampiran di atas kotak ketik ---------- */
  function card(f, rm, i) {
    const sub = f.status === 'ld' ? 'Membaca…' : f.status === 'er' ? (f.err || 'Gagal dibaca') : [f.kind, fsz(f.size), f.note].filter(Boolean).join(' · ');
    return '<div class="fc ' + (f.status || 'ok') + '"' + (rm ? ' data-i="' + i + '"' : '') + '><span class="fk">' + (thumb(f.th) ? '<img src="' + f.th + '" alt="">' : esc(f.ext || 'FILE')) +
      '</span><span class="fn"><b>' + esc(f.name) + '</b><small title="' + esc(sub) + '">' + esc(sub) + '</small></span>' + (rm ? '<button class="fr" data-x aria-label="Hapus lampiran">' + X + '</button>' : '') + '</div>';
  }
  function tray() {
    const a = $('#att'); if (!a) return;
    a.classList.toggle('on', pend.length > 0); a.innerHTML = pend.map((f, i) => card(f, true, i)).join('');
  }
  const fl = f => f && f.length ? '<div class="fl">' + f.map(x => card(Object.assign({}, x, { status: 'ok' }), false)).join('') + '</div>' : '';

  function add(list) {
    list = [...list]; if (!list.length) return;
    const room = MAXN - pend.length; if (list.length > room) toast('Maksimal ' + MAXN + ' file per pesan');
    list.slice(0, Math.max(0, room)).forEach(file => {
      const it = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: file.name || 'tanpa-nama', size: file.size, kind: '', note: '', status: 'ld' };
      pend.push(it);
      readAny(file, it)
        .then(d => { FILES.set(it.id, d); DB.put(it.id, d); it.status = 'ok'; })
        .catch(e => { it.status = 'er'; it.err = (e && e.message) || 'Gagal dibaca'; })
        .then(tray);
    });
    tray();
  }

  /* ---------- API untuk app.js ---------- */
  function state() { return { loading: pend.filter(f => f.status === 'ld').length, ok: pend.filter(f => f.status === 'ok').length, bad: pend.filter(f => f.status === 'er').length }; }
  function take() { // ambil lampiran siap kirim dan kosongkan baki (data tetap tersimpan)
    pend.filter(f => f.status === 'er').forEach(f => forget(f.id));
    const ok = pend.filter(f => f.status === 'ok').map(f => ({ id: f.id, name: f.name, size: f.size, kind: f.kind, ext: f.ext, note: f.note, th: f.th }));
    pend = []; tray(); return ok;
  }
  function clear() { pend.forEach(f => forget(f.id)); pend = []; tray(); }
  function restore(fm) { pend = (fm || []).map(f => Object.assign({}, f, { status: 'ok' })); tray(); }

  // susun isi percakapan untuk server: teks file hanya dari 4 pesan berlampiran terakhir, gambar hanya dari yang terakhir
  async function pack(ms) {
    const keep = new Set(ms.map((x, i) => x.f && x.f.length ? i : -1).filter(i => i >= 0).slice(-4)), out = [];
    for (let i = 0; i < ms.length; i++) {
      const x = ms[i], o = { role: x.r === 'user' ? 'user' : 'assistant', content: x.c };
      if (x.f && x.f.length) {
        o.files = [];
        for (const f of x.f) {
          const r = { name: f.name, kind: f.kind, size: f.size, note: f.note }, d = keep.has(i) ? await getFile(f.id) : null;
          if (!keep.has(i)) r.note = 'lampiran lama, isi tidak dikirim ulang';
          else if (!d) r.note = 'isi tidak tersedia lagi; minta pengguna melampirkan ulang';
          else { if (d.text) r.text = d.text; if (d.imgs && d.imgs.length) (o.images = o.images || []).push(...d.imgs); }
          o.files.push(r);
        }
      }
      out.push(o);
    }
    let li = -1; out.forEach((o, i) => { if (o.images) li = i; });
    out.forEach((o, i) => { if (o.images) { if (i === li) o.images = o.images.slice(0, MAXI); else delete o.images; } });
    return out;
  }
  const imgCount = fm => fm.reduce((n, f) => { const d = FILES.get(f.id); return n + (d && d.imgs ? d.imgs.length : 0); }, 0);

  /* ---------- pemicu: tombol klip, pilih file, seret & lepas, tempel ---------- */
  document.addEventListener('click', e => {
    const x = e.target.closest && e.target.closest('#att [data-x]'); if (!x) return;
    const i = +x.closest('.fc').dataset.i, f = pend.splice(i, 1)[0]; if (f) forget(f.id); tray();
  });
  const clipBtn = $('#clip'), fi = $('#fi'), dz = $('#drop');
  if (clipBtn && fi) { clipBtn.onclick = () => fi.click(); fi.onchange = () => { const l = [...fi.files]; fi.value = ''; add(l); }; }
  const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].indexOf('Files') >= 0;
  addEventListener('dragenter', e => { if (hasFiles(e)) { e.preventDefault(); if (dz) dz.classList.add('on'); } });
  addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); if (dz) dz.classList.add('on'); } });
  addEventListener('dragleave', e => { if (!e.relatedTarget && dz) dz.classList.remove('on'); });
  addEventListener('drop', e => { if (hasFiles(e)) { e.preventDefault(); if (dz) dz.classList.remove('on'); add(e.dataTransfer.files); } });
  // hanya ambil alih paste bila clipboard berisi file TANPA teks (mis. screenshot); salinan dari Excel/Word membawa teks + gambar dan harus tetap tertempel sebagai teks
  document.addEventListener('paste', e => { const cd = e.clipboardData, fs = [...((cd && cd.files) || [])]; if (fs.length && !((cd.getData('text/plain') || '').trim())) { e.preventDefault(); add(fs); } });

  const api = { add, state, take, clear, restore, forget, fl, pack, imgCount, toast: null };
  return api;
})();

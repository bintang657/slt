// Slate · file hasil AI. Model menulis blok [[FILE: nama.ext]] ... [[/FILE]]; di sini blok itu diganti kartu unduh
// dan file-nya dibuat LANGSUNG di browser (tanpa server). Teks/kode/data apa pun (ekstensi bebas) + docx, xlsx, pdf, pptx, png/jpg (dari SVG), zip.
(function () {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/', JSD = 'https://cdn.jsdelivr.net/npm/';
  const LIBS = {
    jszip: [[CDN + 'jszip/3.10.1/jszip.min.js', JSD + 'jszip@3.10.1/dist/jszip.min.js'], () => window.JSZip],
    xlsx: [[CDN + 'xlsx/0.18.5/xlsx.full.min.js', JSD + 'xlsx@0.18.5/dist/xlsx.full.min.js'], () => window.XLSX],
    jspdf: [[CDN + 'jspdf/2.5.1/jspdf.umd.min.js', JSD + 'jspdf@2.5.1/dist/jspdf.umd.min.js'], () => window.jspdf && window.jspdf.jsPDF],
    pptx: [[CDN + 'pptxgenjs/3.12.0/pptxgen.bundle.js', JSD + 'pptxgenjs@3.12.0/dist/pptxgen.bundle.js'], () => window.PptxGenJS]
  };
  const pend = {};
  const lib = k => pend[k] || (pend[k] = new Promise((ok, no) => {
    const [urls, get] = LIBS[k]; if (get()) return ok(get());
    let i = 0;
    const next = () => {
      if (i >= urls.length) { delete pend[k]; return no(new Error('Gagal memuat pustaka ' + k + '. Periksa koneksi')); }
      const s = document.createElement('script'); s.src = urls[i++];
      s.onload = () => get() ? ok(get()) : next(); s.onerror = () => { s.remove(); next(); };
      document.head.appendChild(s);
    };
    next();
  }));
  const api = {};
  const L = k => (api._lib || lib)(k);

  // ---------- nama & tipe ----------
  const MIME = { txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json', xml: 'application/xml', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', yaml: 'text/yaml', yml: 'text/yaml', ics: 'text/calendar', vcf: 'text/vcard', sql: 'application/sql', py: 'text/x-python', rtf: 'application/rtf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf: 'application/pdf', zip: 'application/zip', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
  const KIND = { docx: 'Dokumen Word', xlsx: 'Spreadsheet Excel', pptx: 'Presentasi PowerPoint', pdf: 'Dokumen PDF', csv: 'Data CSV', json: 'Data JSON', md: 'Markdown', txt: 'Teks', html: 'Halaman web', svg: 'Gambar SVG', png: 'Gambar PNG', jpg: 'Gambar JPG', jpeg: 'Gambar JPG', zip: 'Arsip ZIP', py: 'Kode Python', js: 'Kode JavaScript', css: 'Stylesheet', sql: 'Kode SQL', xml: 'Data XML', yaml: 'Data YAML', yml: 'Data YAML' };
  const cleanName = n => {
    n = String(n || '').replace(/[\\/:*?"<>|`\[\]\u0000-\u001f\u0001]+/g, '-').trim().replace(/^[.\-\s]+/, '').slice(0, 80);
    if (!n) n = 'file';
    return /\.[A-Za-z0-9]{1,8}$/.test(n) ? n : n + '.txt';
  };
  const extOf = n => (n.match(/\.([A-Za-z0-9]{1,8})$/) || [, 'txt'])[1].toLowerCase();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const fsz = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

  // ---------- parser markdown ringan (dipakai docx, pdf, pptx) ----------
  const isRow = l => /^\s*\|.+\|\s*$/.test(l);
  function parseMd(t) {
    const Ls = String(t).replace(/\r/g, '').split('\n'), B = [];
    for (let i = 0; i < Ls.length; i++) {
      const l = Ls[i]; let m;
      if (/^\s*```/.test(l)) { const c = []; i++; while (i < Ls.length && !/^\s*```/.test(Ls[i])) c.push(Ls[i++]); B.push({ t: 'code', lines: c }); continue; }
      if (isRow(l)) {
        const r = []; while (i < Ls.length && isRow(Ls[i])) r.push(Ls[i++]); i--;
        B.push({ t: 'table', rows: r.filter(x => !/^\s*\|[\s:|-]+\|\s*$/.test(x)).map(x => x.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())) }); continue;
      }
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) B.push({ t: 'h', l: m[1].length, x: m[2] });
      else if (/^\s*([-*_])\1{2,}\s*$/.test(l)) B.push({ t: 'hr' });
      else if ((m = l.match(/^(\s*)[-*\u2022]\s+(.*)$/))) B.push({ t: 'li', n: Math.min(3, Math.floor(m[1].length / 2)), x: m[2] });
      else if ((m = l.match(/^(\s*)(\d+)[.)]\s+(.*)$/))) B.push({ t: 'li', n: Math.min(3, Math.floor(m[1].length / 2)), o: m[2], x: m[3] });
      else if (!l.trim()) B.push({ t: 'br' });
      else B.push({ t: 'p', x: l.trim() });
    }
    return B;
  }
  function runs(s) {
    const o = [], re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)]+\))/g; let last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) o.push({ x: s.slice(last, m.index) });
      const k = m[0];
      if (k.startsWith('**')) o.push({ x: k.slice(2, -2), b: 1 });
      else if (k[0] === '`') o.push({ x: k.slice(1, -1), c: 1 });
      else if (k[0] === '*') o.push({ x: k.slice(1, -1), i: 1 });
      else { const mm = k.match(/^\[([^\]]+)\]\(([^)]+)\)$/); o.push({ x: mm[1] + ' (' + mm[2] + ')' }); }
      last = m.index + k.length;
    }
    if (last < s.length) o.push({ x: s.slice(last) });
    return o;
  }
  const plain = s => runs(s).map(r => r.x).join('');

  // ---------- DOCX (ditulis manual dengan JSZip) ----------
  const X = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const wr = (r, base) => {
    base = base || {}; const b = r.b || base.b, i = r.i || base.i, c = r.c || base.c;
    return '<w:r><w:rPr>' + (c ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>' : '') + (b ? '<w:b/>' : '') + (i ? '<w:i/>' : '') + (base.sz ? '<w:sz w:val="' + base.sz + '"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + X(r.x) + '</w:t></w:r>';
  };
  const wp = (rs, o) => {
    o = o || {}; const base = o.base || {};
    return '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 120 : o.after) + '"/>' + (o.left ? '<w:ind w:left="' + o.left + '" w:hanging="' + (o.hang || 0) + '"/>' : '') + '</w:pPr>' + rs.map(r => wr(r, base)).join('') + '</w:p>';
  };
  async function mkDocx(t) {
    const JSZip = await L('jszip'), HS = [40, 32, 28, 26, 24, 24]; let body = '';
    for (const b of parseMd(t)) {
      if (b.t === 'h') body += wp(runs(b.x), { base: { b: 1, sz: HS[b.l - 1] }, before: b.l < 3 ? 240 : 160, after: 100, keep: 1 });
      else if (b.t === 'p') body += wp(runs(b.x));
      else if (b.t === 'li') body += wp([{ x: (b.o ? b.o + '. ' : '\u2022 ') }].concat(runs(b.x)), { left: 360 + b.n * 360, hang: 260, after: 60 });
      else if (b.t === 'br') continue;
      else if (b.t === 'hr') body += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr><w:spacing w:after="120"/></w:pPr></w:p>';
      else if (b.t === 'code') b.lines.forEach(l => { body += wp([{ x: l || ' ', c: 1 }], { after: 0, base: { sz: 20 } }); }), body += wp([{ x: '' }], { after: 60 });
      else if (b.t === 'table' && b.rows.length) {
        const n = Math.max(...b.rows.map(r => r.length)), w = Math.floor(9000 / n), bd = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="999999"/>').join('');
        body += '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>' + bd + '</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + '<w:gridCol w:w="' + w + '"/>'.repeat(n) + '</w:tblGrid>' +
          b.rows.map((r, ri) => '<w:tr>' + Array.from({ length: n }, (_, ci) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (ri ? '' : '<w:shd w:val="clear" w:color="auto" w:fill="E7E9F0"/>') + '</w:tcPr>' + wp(runs(r[ci] || ''), { after: 40, base: ri ? {} : { b: 1 } }) + '</w:tc>').join('') + '</w:tr>').join('') + '</w:tbl>' + wp([{ x: '' }], { after: 60 });
      }
    }
    if (!body) body = wp([{ x: '' }]);
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const z = new JSZip();
    z.file('[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    z.file('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    z.file('word/styles.xml', H + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>');
    z.file('word/document.xml', H + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return new Blob([await z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })], { type: MIME.docx });
  }

  // ---------- XLSX (SheetJS): isi = CSV / TSV / tabel markdown; beberapa sheet dipisah baris "### SHEET: Nama" ----------
  function csvRows(t) {
    t = String(t).replace(/\r\n?/g, '\n').replace(/^\ufeff/, '').trim();
    if (isRow(t.split('\n')[0] || '')) { const tb = parseMd(t).find(b => b.t === 'table'); if (tb) return tb.rows; }
    const f = t.split('\n')[0] || '', cnt = c => (f.match(new RegExp(c === '\t' ? '\t' : '\\' + c, 'g')) || []).length;
    const d = cnt('\t') > cnt(',') && cnt('\t') >= cnt(';') ? '\t' : cnt(';') > cnt(',') ? ';' : ',';
    const rows = []; let r = [], c = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && !c) q = true;
      else if (ch === d) { r.push(c); c = ''; }
      else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; }
      else c += ch;
    }
    r.push(c); rows.push(r);
    return rows;
  }
  const cellVal = s => {
    s = String(s).trim(); if (s === '') return '';
    if (/^=.+/.test(s)) return { t: 'n', f: s.slice(1) };
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) && s.length < 16) return Number(s);
    return s;
  };
  async function mkXlsx(t) {
    const XLSX = await L('xlsx'), wb = XLSX.utils.book_new(), parts = [], used = new Set();
    String(t).replace(/\r/g, '').split(/^#{2,3}\s*SHEET:\s*/im).forEach((p, i) => {
      if (i === 0) { if (p.trim()) parts.push(['Sheet1', p]); return; }
      const nl = p.indexOf('\n'); parts.push([(nl < 0 ? p : p.slice(0, nl)).trim(), nl < 0 ? '' : p.slice(nl + 1)]);
    });
    if (!parts.length) parts.push(['Sheet1', '']);
    parts.forEach(([name, txt], i) => {
      const rows = csvRows(txt).filter((r, k, a) => r.some(c => String(c).trim()) || k < a.length - 1).map(r => r.map(cellVal));
      const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['']]);
      const w = []; rows.forEach(r => r.forEach((c, j) => { const l = String(c && c.f ? c.f : c).length; w[j] = Math.max(w[j] || 8, Math.min(50, l + 2)); }));
      ws['!cols'] = w.map(x => ({ wch: x }));
      let n = (name || 'Sheet' + (i + 1)).replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet' + (i + 1), k = 2;
      while (used.has(n.toLowerCase())) n = n.slice(0, 28) + '-' + k++;
      used.add(n.toLowerCase()); XLSX.utils.book_append_sheet(wb, ws, n);
    });
    wb.Workbook = { CalcPr: { fullCalcOnLoad: true } };
    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: MIME.xlsx });
  }

  // ---------- PDF (jsPDF) ----------
  const san = s => String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[\u2022\u25CF\u25AA]/g, '-').replace(/\u00A0/g, ' ').replace(/\t/g, '    ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  async function mkPdf(t) {
    const jsPDF = await L('jspdf'), d = new jsPDF({ unit: 'pt', format: 'a4' });
    const W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), M = 56, mw = W - 2 * M; let y = M;
    const need = h => { if (y + h > H - M) { d.addPage(); y = M; } };
    const put = (txt, size, style, ind, gap, font) => {
      d.setFont(font || 'helvetica', style || 'normal'); d.setFontSize(size);
      const lh = size * 1.4; d.splitTextToSize(san(txt) || ' ', mw - ind).forEach(l => { need(lh); d.text(l, M + ind, y + size); y += lh; });
      y += gap || 0;
    };
    const HS = [22, 18, 15, 13, 12, 12];
    for (const b of parseMd(t)) {
      if (b.t === 'h') { y += b.l < 3 ? 8 : 4; need(HS[b.l - 1] * 2); put(plain(b.x), HS[b.l - 1], 'bold', 0, 4); }
      else if (b.t === 'p') put(plain(b.x), 11, 'normal', 0, 6);
      else if (b.t === 'li') put((b.o ? b.o + '. ' : '- ') + plain(b.x), 11, 'normal', 12 + b.n * 14, 3);
      else if (b.t === 'br') y += 4;
      else if (b.t === 'hr') { need(14); d.setDrawColor(150); d.line(M, y + 4, W - M, y + 4); y += 14; }
      else if (b.t === 'code') { b.lines.forEach(l => put(l || ' ', 9.5, 'normal', 8, 0, 'courier')); y += 6; }
      else if (b.t === 'table') { b.rows.forEach((r, ri) => put(r.map(plain).join('  |  '), 10, ri ? 'normal' : 'bold', 0, 2)); y += 6; }
    }
    return d.output('blob');
  }

  // ---------- PPTX (PptxGenJS): slide dipisah baris "---"; "# Judul" lalu butir "- ..." ----------
  async function mkPptx(t) {
    const P = await L('pptx'), p = new P(); p.layout = 'LAYOUT_WIDE';
    const slides = String(t).replace(/\r/g, '').split(/\n[ \t]*---+[ \t]*\n/).map(s => s.trim()).filter(Boolean);
    if (!slides.length) slides.push('# Presentasi');
    slides.forEach((s, idx) => {
      const sl = p.addSlide(); sl.background = { color: 'FFFFFF' }; let title = ''; const items = [];
      parseMd(s).forEach(b => {
        if (b.t === 'h') { if (!title) title = plain(b.x); else items.push({ text: plain(b.x), options: { bold: true, breakLine: true } }); }
        else if (b.t === 'li') items.push({ text: (b.o ? b.o + '. ' : '') + plain(b.x), options: b.o ? { breakLine: true, indentLevel: b.n } : { bullet: true, breakLine: true, indentLevel: b.n } });
        else if (b.t === 'p') items.push({ text: plain(b.x), options: { breakLine: true } });
        else if (b.t === 'table') b.rows.forEach(r => items.push({ text: r.map(plain).join('  |  '), options: { breakLine: true } }));
        else if (b.t === 'code') b.lines.forEach(l => items.push({ text: l, options: { fontFace: 'Consolas', fontSize: 14, breakLine: true } }));
      });
      if (idx === 0 && items.length <= 1) {
        sl.addText(title || items.shift().text, { x: 0.8, y: 2.2, w: 11.7, h: 1.6, fontSize: 40, bold: true, color: '111827', fontFace: 'Calibri', align: 'center', valign: 'middle' });
        if (items.length) sl.addText(items.map(i => i.text).join('\n'), { x: 0.8, y: 4, w: 11.7, h: 1, fontSize: 20, color: '4B5563', fontFace: 'Calibri', align: 'center' });
        return;
      }
      if (title) sl.addText(title, { x: 0.6, y: 0.4, w: 12.1, h: 1, fontSize: 30, bold: true, color: '111827', fontFace: 'Calibri', valign: 'middle' });
      if (items.length) sl.addText(items, { x: 0.6, y: 1.6, w: 12.1, h: 5.3, fontSize: 20, color: '374151', fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 8 });
    });
    let out; try { out = await p.write({ outputType: 'blob' }); } catch (e) { out = await p.write('blob'); }
    return new Blob([out], { type: MIME.pptx });
  }

  // ---------- PNG/JPG dari kode SVG ----------
  function mkRaster(svg, ext) {
    return new Promise((ok, no) => {
      svg = String(svg).trim(); if (!/^<svg[\s>]/i.test(svg.replace(/^<\?xml[^>]*>\s*/i, ''))) return no(new Error('Isi harus kode SVG'));
      if (!/<svg[^>]*xmlns=/i.test(svg)) svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
      const vb = (svg.match(/viewBox="[\s,]*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i) || []), wa = svg.match(/<svg[^>]*\swidth="([\d.]+)/i), ha = svg.match(/<svg[^>]*\sheight="([\d.]+)/i);
      let w = +(wa && wa[1] || vb[1]) || 1024, h = +(ha && ha[1] || vb[2]) || 1024; const k = Math.min(4, 1600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        if (ext !== 'png') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
        g.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
        c.toBlob(b => b ? ok(b) : no(new Error('Gagal membuat gambar')), ext === 'png' ? 'image/png' : 'image/jpeg', .92);
      };
      img.onerror = () => { URL.revokeObjectURL(u); no(new Error('SVG tidak valid')); };
      img.src = u;
    });
  }

  // ---------- pembuat umum ----------
  async function make(name, text) {
    const e = extOf(name);
    if (e === 'docx') return mkDocx(text);
    if (e === 'xlsx') return mkXlsx(text);
    if (e === 'pdf') return mkPdf(text);
    if (e === 'pptx') return mkPptx(text);
    if (e === 'png' || e === 'jpg' || e === 'jpeg') return mkRaster(text, e);
    const bom = e === 'csv' || e === 'tsv' ? '\ufeff' : ''; // BOM agar Excel membaca UTF-8 dengan benar
    return new Blob([bom + text], { type: (MIME[e] || 'text/plain') + ';charset=utf-8' });
  }
  async function mkZip(list) {
    const JSZip = await L('jszip'), z = new JSZip(), seen = new Set();
    for (const f of list) {
      let n = f.name, k = 2; while (seen.has(n.toLowerCase())) n = f.name.replace(/(\.[^.]*)?$/, '-' + k++ + '$1');
      seen.add(n.toLowerCase()); z.file(n, await (await make(f.name, f.text)).arrayBuffer());
    }
    return new Blob([await z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })], { type: MIME.zip });
  }
  function save(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }

  // ---------- blok [[FILE: ...]] -> kartu ----------
  const REG = new Map(); // id -> {name,text} | {ids}
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const FRE = /\[\[FILE:[ \t]*([^\]\n]+?)[ \t]*\]\][ \t]*\n?([\s\S]*?)(?:\n?[ \t]*\[\[\/FILE\]\]|$)/g;
  const unfence = b => { const m = b.trim().match(/^```[^\n]*\n([\s\S]*?)\n?```$/); return m ? m[1] : b.replace(/\n+$/, ''); };
  api.pre = t => {
    const ids = [];
    t = String(t).replace(FRE, (m, name, body) => {
      name = cleanName(name);
      if (!/\[\[\/FILE\]\]\s*$/.test(m)) return '\u0001W' + name + '\u0001'; // masih ditulis (streaming)
      body = unfence(body); const id = 'f' + hash(name + '\0' + body) + body.length.toString(36);
      REG.set(id, { name, text: body }); ids.push(id); return '\u0001F' + id + '\u0001';
    });
    t = t.replace(/\[\[(?:F(?:I(?:L(?:E(?::[^\]\n]*\]?)?)?)?)?)?$/, ''); // pembuka belum lengkap saat streaming
    if (ids.length > 1) { const zid = 'z' + hash(ids.join()); REG.set(zid, { ids }); t += '\n\u0001Z' + zid + '\u0001'; }
    return t.replace(/(\u0001[FWZ][^\u0001]*\u0001)\n/g, '$1');
  };
  const DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
  const ext3 = n => esc(extOf(n).slice(0, 4));
  api.post = h => String(h).replace(/\u0001([FWZ])([^\u0001]*)\u0001/g, (m, k, v) => {
    if (k === 'W') return '<div class="ofc w"><span class="ofi">' + ext3(v) + '</span><span class="ofn"><b>' + esc(v) + '</b><small>Slate sedang menulis file\u2026</small></span></div>';
    const f = REG.get(v); if (!f) return '';
    if (k === 'Z') return '<div class="ofc" data-ofz="' + v + '"><span class="ofi">zip</span><span class="ofn"><b>Unduh semua (' + f.ids.length + ' file)</b><small>Arsip ZIP</small></span><button class="ofb" data-ofz="' + v + '" aria-label="Unduh semua sebagai ZIP">' + DL + '</button></div>';
    return '<div class="ofc" data-ofd="' + v + '"><span class="ofi">' + ext3(f.name) + '</span><span class="ofn"><b>' + esc(f.name) + '</b><small>' + (KIND[extOf(f.name)] || 'File ' + extOf(f.name).toUpperCase()) + ' \u00b7 ' + fsz(new Blob([f.text]).size) + '</small></span><button class="ofb" data-ofd="' + v + '" aria-label="Unduh ' + esc(f.name) + '">' + DL + '</button></div>';
  });
  api.strip = t => String(t).replace(FRE, (m, n) => ' (file ' + cleanName(n) + ') ').replace(/\[\[\/?FILE[^\]]*\]?\]?/g, '');
  api.toast = () => {};
  api.make = make; api.mkZip = mkZip; api.cleanName = cleanName; api.REG = REG;

  if (typeof document !== 'undefined') document.addEventListener('click', async e => {
    const c = e.target.closest && e.target.closest('[data-ofd],[data-ofz]'); if (!c || c.classList.contains('ld')) return;
    const id = c.dataset.ofd || c.dataset.ofz, f = REG.get(id); if (!f) return;
    c.classList.add('ld'); const sm = c.querySelector('small'), old = sm && sm.textContent; if (sm) sm.textContent = 'Menyiapkan\u2026';
    try {
      if (f.ids) { const list = f.ids.map(i => REG.get(i)).filter(Boolean); save(await mkZip(list), 'slate-file.zip'); }
      else save(await make(f.name, f.text), f.name);
      api.toast('File diunduh');
    } catch (err) { api.toast('Gagal membuat file: ' + ((err && err.message) || 'coba lagi')); }
    c.classList.remove('ld'); if (sm) sm.textContent = old;
  });
  window.OUT = api;
})();

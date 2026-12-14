(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SlatePreviewCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_FILES = 40, MAX_BYTES = 2 * 1024 * 1024;
  const ext = name => (String(name).split('/').pop().match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
  const safeName = name => typeof name === 'string' && name.length <= 120 && !name.startsWith('/') && !name.split('/').some(p => !p || p === '.' || p === '..') && /^[\w.-]+(?:\/[\w.-]+)*$/.test(name);
  const LANG = { html: 'html', htm: 'html', css: 'css', scss: 'css', js: 'js', javascript: 'js', jsx: 'js', ts: 'js', typescript: 'js', tsx: 'js', svg: 'svg' };
  const cleanSource = body => {
    const m = String(body).trim().match(/^```[^\n]*\n([\s\S]*?)\n?```$/);
    return m ? m[1] : String(body).replace(/\n+$/, '');
  };
  function parse(source) {
    source = String(source || '');
    const files = Object.create(null);
    const fileRx = /\[\[FILE:[ \t]*([^\]\n]+?)[ \t]*\]\][ \t]*\n?([\s\S]*?)(?:\n?[ \t]*\[\[\/FILE\]\]|$)/g;
    let match, total = 0;
    while ((match = fileRx.exec(source)) && Object.keys(files).length < MAX_FILES) {
      const name = match[1].trim(), body = cleanSource(match[2]);
      if (!safeName(name) || Object.prototype.hasOwnProperty.call(files, name)) continue;
      if (total + body.length > MAX_BYTES) break;
      files[name] = body; total += body.length;
    }
    if (Object.keys(files).length || source.includes('[[FILE:')) return files;
    const fences = /```([^\n`]*)\n([\s\S]*?)(?:```|$)/g;
    const counts = { html: 0, css: 0, js: 0, svg: 0 };
    while ((match = fences.exec(source)) && Object.keys(files).length < MAX_FILES) {
      const tag = (match[1].trim().split(/\s+/)[0] || '').toLowerCase(), kind = LANG[tag];
      if (!kind) continue;
      const body = cleanSource(match[2]), count = counts[kind]++;
      const name = kind === 'html' ? (count ? `page-${count + 1}.html` : 'index.html')
        : kind === 'css' ? (count ? `style-${count + 1}.css` : 'style.css')
        : kind === 'svg' ? (count ? `image-${count + 1}.svg` : 'image.svg')
        : (count ? `script-${count + 1}.js` : 'script.js');
      if (total + body.length > MAX_BYTES) break;
      files[name] = body; total += body.length;
    }
    return files;
  }
  const escapeTag = (s, tag) => String(s).replace(new RegExp('</' + tag, 'gi'), '<\\/' + tag);
  function build(files) {
    files = files && typeof files === 'object' ? files : {};
    const names = Object.keys(files).filter(n => safeName(n) && typeof files[n] === 'string').slice(0, MAX_FILES);
    let total = 0; for (const n of names) total += files[n].length;
    if (total > MAX_BYTES) return { runnable: false, reason: 'Ukuran proyek terlalu besar untuk pratinjau (maksimal 2 MB).', files: names };
    const htmlName = names.find(n => n.toLowerCase() === 'index.html') || names.find(n => ext(n) === 'html');
    const svgName = names.find(n => ext(n) === 'svg');
    const filesList = names;
    if (!htmlName && svgName) return { runnable: true, html: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#fff">' + files[svgName], title: svgName, files: filesList };
    const requiresBuild = names.some(n => /\.(?:jsx|tsx|ts|vue|svelte|astro)$/i.test(n)) || names.some(n => ext(n) === 'js' && /(?:\brequire\s*\(|\bmodule\.exports\b|\bprocess\.env\b)/.test(files[n]));
    if (requiresBuild) return { runnable: false, reason: 'Proyek ini memakai framework atau runtime server yang perlu proses build. Berkas tetap bisa diunduh dari kartu jawaban.', files: filesList };
    const hasFrontend = names.some(n => ['html', 'css', 'js'].includes(ext(n)));
    if (!hasFrontend) return { runnable: false, reason: names.length ? 'File berhasil dibuat, tetapi tipe proyek ini tidak dapat dijalankan langsung di pratinjau browser.' : 'Pratinjau akan muncul setelah AI membuat file.', files: filesList };
    let doc = htmlName ? files[htmlName] : '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>';
    const used = new Set();
    const resolve = (base, src) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#|data:|blob:)/i.test(src)) return null;
      let path = src.split(/[?#]/, 1)[0]; try { path = decodeURIComponent(path); } catch (_) {}
      const parts = path.startsWith('/') ? [] : base.slice(0, base.lastIndexOf('/') + 1).split('/').filter(Boolean);
      for (const bit of path.split('/')) { if (!bit || bit === '.') continue; if (bit === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(bit); }
      return parts.join('/');
    };
    const base = htmlName || '';
    const svgData = name => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(files[name]);
    const inlineCss = name => escapeTag(files[name].replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (all, q, src) => {
      const path = resolve(name, src);
      return path && files[path] != null && ext(path) === 'svg' ? 'url("' + svgData(path) + '")' : all;
    }), 'style');
    doc = doc.replace(/<link\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>/gi, (tag, q, src) => {
      const path = resolve(base, src);
      if (path && files[path] != null && ext(path) === 'css') { used.add(path); return '<style>' + inlineCss(path) + '</style>'; }
      return tag;
    });
    doc = doc.replace(/<script\b([^>]*?)\bsrc\s*=\s*(["'])(.*?)\2([^>]*)>\s*<\/script\s*>/gi, (tag, before, q, src, after) => {
      const path = resolve(base, src);
      if (path && files[path] != null && ext(path) === 'js') { used.add(path); return '<script' + before + after + '>' + escapeTag(files[path], 'script') + '</script>'; }
      return tag;
    });
    doc = doc.replace(/<(?!script\b|style\b)[^>]*>/gi, tag => tag.replace(/\b(src|poster)\s*=\s*(["'])(.*?)\2/gi, (attr, key, q, src) => {
      const path = resolve(base, src);
      return path && files[path] != null && ext(path) === 'svg' ? key + '=' + q + svgData(path) + q : attr;
    }));
    let extraCss = '', extraScripts = '';
    for (const name of names) {
      if (used.has(name) || name === htmlName || /(^|\/)api\//.test(name)) continue;
      if (ext(name) === 'css') extraCss += '<style>' + inlineCss(name) + '</style>';
      else if (ext(name) === 'js') extraScripts += '<script>' + escapeTag(files[name], 'script') + '</script>';
    }
    const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob: https:; style-src \'unsafe-inline\' https:; script-src \'unsafe-inline\' https:; font-src data: https:; connect-src https:; media-src data: blob: https:; frame-src https:; object-src \'none\'; base-uri \'none\'; form-action \'none\'">';
    const pre = csp + extraCss;
    if (/<head\b[^>]*>/i.test(doc)) doc = doc.replace(/<head\b[^>]*>/i, m => m + pre);
    else if (/<html\b[^>]*>/i.test(doc)) doc = doc.replace(/<html\b[^>]*>/i, m => m + '<head>' + pre + '</head>');
    else doc = pre + doc;
    if (extraScripts) doc = /<\/body\s*>/i.test(doc) ? doc.replace(/<\/body\s*>/i, extraScripts + '</body>') : doc + extraScripts;
    return { runnable: true, html: doc, title: htmlName || 'Pratinjau aplikasi', files: filesList };
  }
  return { MAX_FILES, MAX_BYTES, safeName, parse, build };
});

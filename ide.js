/* Slate · Code Editor — edit & jalankan HTML/CSS/JS secara real time (tanpa library luar) */
(() => {
  const KEY = 'slate_ide', ext = n => (n.split('/').pop().split('.').pop() || '').toLowerCase();
  // Mulai dengan workspace kosong: pengguna menambahkan file dan bahasa sendiri.
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  if (!st || !st.files || typeof st.files !== 'object' || Array.isArray(st.files)) st = { files: {}, active: '' };
  // Migrasikan workspace contoh lama yang belum pernah diedit ke workspace kosong.
  // Hash exact menjaga file custom pengguna tetap aman/tidak ikut terhapus.
  const legacySample = { 'api/hello.js': '54d21851', 'index.html': 'e390d398', 'script.js': '1682f0d2', 'style.css': '0ffb960a' };
  const legacyNames = Object.keys(legacySample).sort(), savedNames = Object.keys(st.files).sort();
  const sampleHash = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  if (savedNames.length === legacyNames.length && savedNames.every((n, i) => n === legacyNames[i]) && savedNames.every(n => typeof st.files[n] === 'string' && sampleHash(st.files[n]) === legacySample[n])) {
    st = { files: {}, active: '' };
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
  }
  if (st.files[st.active] == null) st.active = Object.keys(st.files)[0] || '';
  let live = true, cons = [], lastK = '';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const deb = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sp = (c, m) => '<span class="ix' + c + '">' + m + '</span>';
  const RX = {
    css: [/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([\w-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|-?\d+\.?\d*(?:px|em|rem|%|vh|vw|s|ms|deg)?)|(@[\w-]+)/g, ['c', 's', 'p', 'n', 'k']],
    html: [/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([\w-]+)|("[^"\n]*"|'[^'\n]*')|\b([\w-]+)(?==)/g, null]
  };
  // ---------- Bahasa (mirip VS Code: sorotan sintaks untuk banyak bahasa) ----------
  const ALIAS = { jsx: 'js', mjs: 'js', cjs: 'js', javascript: 'js', tsx: 'ts', mts: 'ts', typescript: 'ts', pyw: 'py', pyi: 'py', python: 'py', h: 'c', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp', 'c++': 'cpp', csharp: 'cs', 'c#': 'cs', golang: 'go', rust: 'rs', ruby: 'rb', kts: 'kt', kotlin: 'kt', bash: 'sh', zsh: 'sh', shell: 'sh', fish: 'sh', env: 'sh', bashrc: 'sh', yml: 'yaml', jsonc: 'json', json5: 'json', cfg: 'ini', conf: 'ini', properties: 'ini', markdown: 'md', htm: 'html', xhtml: 'html', xml: 'html', svg: 'html', vue: 'html', svelte: 'html', scss: 'css', sass: 'css', less: 'css', pm: 'pl', perl: 'pl', mk: 'makefile', text: 'txt', log: 'txt', plaintext: 'txt', };
  const NM = { js: 'JavaScript', ts: 'TypeScript', py: 'Python', java: 'Java', c: 'C', cpp: 'C++', cs: 'C#', go: 'Go', rs: 'Rust', php: 'PHP', rb: 'Ruby', kt: 'Kotlin', swift: 'Swift', dart: 'Dart', scala: 'Scala', lua: 'Lua', sh: 'Shell', sql: 'SQL', pl: 'Perl', r: 'R', yaml: 'YAML', json: 'JSON', ini: 'INI', toml: 'TOML', md: 'Markdown', html: 'HTML', css: 'CSS', dockerfile: 'Dockerfile', makefile: 'Makefile', txt: 'Teks' };
  const FN = { html: 'index.html', css: 'style.css', js: 'script.js', ts: 'main.ts', py: 'main.py', java: 'Main.java', c: 'main.c', cpp: 'main.cpp', cs: 'Program.cs', go: 'main.go', rs: 'main.rs', php: 'index.php', rb: 'main.rb', kt: 'Main.kt', swift: 'main.swift', dart: 'main.dart', scala: 'Main.scala', lua: 'main.lua', sh: 'script.sh', sql: 'query.sql', pl: 'main.pl', r: 'script.r', yaml: 'config.yml', json: 'data.json', ini: 'config.ini', toml: 'config.toml', md: 'README.md', dockerfile: 'Dockerfile', makefile: 'Makefile' };
  const CMT = { js: '//', ts: '//', java: '//', c: '//', cpp: '//', cs: '//', go: '//', rs: '//', php: '//', kt: '//', swift: '//', dart: '//', scala: '//', json: '//', py: '#', rb: '#', sh: '#', yaml: '#', toml: '#', pl: '#', r: '#', dockerfile: '#', makefile: '#', ini: ';', sql: '--', lua: '--', html: ['<!--', '-->'], css: ['/*', '*/'], md: ['<!--', '-->'] };
  const lg = n => { const e = ext(n); return ALIAS[e] || e; };
  const W = s => s.split(' ');
  const JSK = 'const let var function return if else for while do new class extends super import export from default async await try catch finally throw switch case break continue typeof instanceof of in this true false null undefined void delete yield static get set NaN Infinity';
  const CK = 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false NULL';
  const LG = {
    js: { k: JSK, lc: ['//'], bc: 1, q: '"\'`' },
    ts: { k: JSK + ' interface type enum implements public private protected readonly abstract namespace declare as is keyof any string number boolean never unknown object symbol bigint satisfies override', lc: ['//'], bc: 1, q: '"\'`' },
    py: { k: 'def class return if elif else for while in not and or is import from as with try except finally raise pass break continue lambda yield global nonlocal assert del async await match case True False None self cls', lc: ['#'], q: '"\'', tq: 1, vr: '@[A-Za-z_][\\w.]*' },
    java: { k: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record true false null', lc: ['//'], bc: 1, q: '"', ch: 1, vr: '@[A-Za-z_]\\w*' },
    c: { k: CK, lc: ['//'], bc: 1, q: '"', ch: 1, m: 1, vr: '^[ \\t]*#[ \\t]*\\w+' },
    cpp: { k: CK + ' class namespace template typename using new delete public private protected virtual override final operator this try catch throw nullptr constexpr noexcept explicit friend mutable decltype static_cast dynamic_cast const_cast reinterpret_cast and or not', lc: ['//'], bc: 1, q: '"', ch: 1, m: 1, vr: '^[ \\t]*#[ \\t]*\\w+' },
    cs: { k: 'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while var async await record init get set yield partial', lc: ['//'], bc: 1, q: '"', ch: 1 },
    go: { k: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil iota string int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 float32 float64 bool byte rune error any make new len cap append panic recover', lc: ['//'], bc: 1, q: '"`', ch: 1 },
    rs: { k: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str', lc: ['//'], bc: 1, q: '"', ch: 1, vr: '#!?\\[[^\\]\\n]*\\]' },
    php: { k: 'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty extends final finally fn for foreach function global if implements include include_once instanceof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield true false null', lc: ['//', '#'], bc: 1, q: '"\'', vr: '\\$\\w+' },
    rb: { k: 'alias and begin break case class def do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield require require_relative puts attr_accessor attr_reader attr_writer lambda proc', lc: ['#'], q: '"\'', vr: '[@$]{1,2}\\w+|:[A-Za-z_]\\w*' },
    kt: { k: 'abstract annotation as break by catch class companion const constructor continue crossinline data do dynamic else enum external false final finally for fun get if import in infix init inline inner interface internal is lateinit noinline null object open operator out override package private protected public reified return sealed set super suspend this throw true try typealias val var vararg when where while', lc: ['//'], bc: 1, q: '"', tq: 1, ch: 1, vr: '@\\w+' },
    swift: { k: 'associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private protocol public rethrows static struct subscript typealias var break case continue default defer do else fallthrough for guard if in repeat return switch where while as Any catch false is nil super self Self throw throws true try async await actor some', lc: ['//'], bc: 1, q: '"', vr: '@\\w+' },
    dart: { k: 'abstract as assert async await break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for get hide if implements import in interface is late library mixin new null on operator part required rethrow return set show static super switch sync this throw true try typedef var void while with yield', lc: ['//'], bc: 1, q: '"\'' },
    scala: { k: 'abstract case catch class def do else extends false final finally for forSome if implicit import lazy match new null object override package private protected return sealed super this throw trait true try type val var while with yield given using enum', lc: ['//'], bc: 1, q: '"', tq: 1, ch: 1 },
    lua: { k: 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while', lc: ['--'], q: '"\'' },
    sh: { k: 'if then else elif fi for in do done while until case esac function return exit local export source alias unset set readonly shift trap echo cd', lc: ['#'], q: '"\'', vr: '\\$(?:\\w+|\\{[^}\\n]*\\}|\\([^)\\n]*\\))' },
    sql: { k: 'select from where and or not in is null like between join inner left right full outer cross on as group by order having limit offset union all distinct insert into values update set delete create table alter drop index view database primary key foreign references default unique check constraint add column case when then else end exists asc desc with begin commit rollback truncate grant revoke int integer varchar text boolean date timestamp serial', lc: ['--'], bc: 1, q: '"\'', ci: 1 },
    pl: { k: 'my our local sub if elsif else unless while until for foreach return last next redo use no package require print say defined undef and or not eq ne lt gt le ge qw', lc: ['#'], q: '"\'', vr: '[$@%]\\w+' },
    r: { k: 'if else repeat while function for next break TRUE FALSE NULL NA Inf NaN in library require return', lc: ['#'], q: '"\'' },
    yaml: { k: 'true false null', lc: ['#'], q: '"\'', key: 'yaml', nofn: 1 },
    json: { k: 'true false null', lc: ['//'], bc: 1, q: '"', key: 'json', nofn: 1, ty: '(?!)' },
    ini: { k: 'true false', lc: ['#', ';'], q: '"\'', key: 'ini', m: 1, nofn: 1, ty: '^\\[[^\\]\\n]+\\]' },
    toml: { k: 'true false', lc: ['#'], q: '"\'', tq: 1, key: 'ini', m: 1, nofn: 1, ty: '^\\[[^\\]\\n]+\\]' },
    dockerfile: { k: 'FROM RUN CMD LABEL EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL AS', lc: ['#'], q: '"\'', ci: 1, vr: '\\$\\{?\\w+\\}?' },
    makefile: { k: 'ifeq ifneq ifdef ifndef else endif include define endef export', lc: ['#'], q: '"\'', vr: '\\$[({]\\w+[)}]|\\$\\w', ty: '^[\\w./-]+(?=[ \\t]*:(?!=))', m: 1 }
  };
  const esrc = s => s.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&'), NEVER = '(?!)', SPC = {};
  const NUM = /\b(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)[a-zA-Z]{0,2}\b/.source;
  function spec(l) {
    if (l in SPC) return SPC[l];
    let r = null;
    if (l === 'md') {
      r = { re: new RegExp([/^#{1,6}[ \t].*/.source, /```[\s\S]*?(?:```|(?![\s\S]))|`[^`\n]+`/.source, /\*\*[^*\n]+\*\*|__[^_\n]+__/.source, /!?\[[^\]\n]*\]\([^)\n]*\)/.source, /^[ \t]*(?:[-*+]|\d+\.|>)[ \t]/.source, /<!--[\s\S]*?(?:-->|(?![\s\S]))/.source].map(x => '(' + x + ')').join('|'), 'gm'), cls: ['k', 's', 'n', 't', 'a', 'c'] };
    } else if (LG[l]) {
      const g = LG[l], c = [], s = [], q = g.q || '';
      (g.lc || []).forEach(x => c.push(esrc(x) + '[^\\n]*'));
      if (g.bc) c.push(/\/\*[\s\S]*?(?:\*\/|(?![\s\S]))/.source);
      if (g.tq) s.push(/"""[\s\S]*?(?:"""|(?![\s\S]))/.source, /'''[\s\S]*?(?:'''|(?![\s\S]))/.source);
      if (q.includes('"')) s.push(/"(?:\\.|[^"\\\n])*"?/.source);
      if (q.includes("'")) s.push(/'(?:\\.|[^'\\\n])*'?/.source);
      if (q.includes('`')) s.push(/`(?:\\.|[^`\\])*`?/.source);
      if (g.ch) s.push(/'(?:\\.|[^'\\\n])'/.source);
      const key = g.key === 'json' ? /"(?:\\.|[^"\\\n])*"(?=\s*:)/.source : g.key === 'yaml' ? /[\w.-]+(?=[ \t]*:(?:[ \t]|\r?\n|(?![\s\S])))/.source : g.key === 'ini' ? /^[ \t]*[\w.-]+(?=[ \t]*=)/.source : NEVER;
      const kw = g.k ? '\\b(?:' + W(g.k).join('|') + ')\\b' : NEVER;
      const ty = g.ty || (g.ci ? NEVER : /\b[A-Z][A-Za-z0-9_]*\b/.source);
      const fn = g.nofn ? NEVER : /\b[A-Za-z_]\w*(?=\s*\()/.source;
      const P = [c.length ? c.join('|') : NEVER, key, s.length ? s.join('|') : NEVER, NUM, kw, g.vr || NEVER, ty, fn];
      r = { re: new RegExp(P.map(x => '(' + x + ')').join('|'), 'g' + (g.ci ? 'i' : '') + (g.m ? 'm' : '')), cls: ['c', 'p', 's', 'n', 'k', 'a', 'y', 'f'] };
    }
    return (SPC[l] = r);
  }
  function hl(text, lang) {
    lang = ALIAS[lang] || lang;
    if (lang === 'html' || lang === 'css') {
      const t = esc(text), r = RX[lang];
      if (lang === 'html') return t.replace(r[0], (m, c, b, tg, s, a) => c ? sp('c', m) : b ? b + sp('t', tg) : s ? sp('s', m) : sp('a', m));
      return t.replace(r[0], (m, ...g) => { const i = g.findIndex((x, k) => k < r[1].length && x !== undefined); return i < 0 ? m : sp(r[1][i], m); });
    }
    const S = spec(lang); if (!S || text.length > 250000) return esc(text);
    let out = '', last = 0, m; S.re.lastIndex = 0;
    while ((m = S.re.exec(text))) {
      if (!m[0]) { S.re.lastIndex++; continue; }
      let i = 1; while (i <= S.cls.length && m[i] === undefined) i++;
      out += esc(text.slice(last, m.index)) + sp(S.cls[i - 1], esc(m[0])); last = S.re.lastIndex;
    }
    return out + esc(text.slice(last));
  }
  const BOOT = '<script>(()=>{const s=(t,a)=>parent.postMessage({__ide:1,t,m:a.map(x=>{try{return typeof x==="object"?JSON.stringify(x):String(x)}catch{return String(x)}}).join(" ")},"*");["log","info","warn","error"].forEach(k=>{const o=console[k];console[k]=(...a)=>{s(k==="warn"?"warn":k==="error"?"err":"log",a);o.apply(console,a)}});addEventListener("error",e=>s("err",[e.message+" (baris "+e.lineno+")"]));addEventListener("unhandledrejection",e=>s("err",[String(e.reason)]))})()<\/script>';
  function apiShim() {
    const R = window.__API || {}, of = window.fetch.bind(window);
    window.fetch = async (u, o) => {
      o = o || {}; let url;
      try { url = new URL(typeof u === 'string' ? u : (u && u.url) || String(u), 'http://app.local/'); } catch (e) { return of(u, o); }
      if (url.host !== 'app.local' || !/^\/api(\/|$)/.test(url.pathname)) return of(u, o);
      const p = url.pathname.replace(/\/+$/, ''), key = p.slice(1), code = R[key + '.js'] != null ? R[key + '.js'] : R[key + '/index.js'];
      const J = (b, s) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
      if (code == null) return J({ error: 'Tidak ditemukan: ' + p }, 404);
      const method = (o.method || (u && u.method) || 'GET').toUpperCase(), q = {}; url.searchParams.forEach((v, k) => { q[k] = v; });
      let body = o.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) {} }
      let status = 200, ctype = 'application/json', out = '', fin = false, done; const wait = new Promise(r => { done = r; });
      const end = () => { fin = true; done(); };
      const res = {
        status(c) { status = c; return res; }, setHeader(k, v) { if (/^content-type$/i.test(k)) ctype = v; return res; },
        json(x) { ctype = 'application/json'; out = JSON.stringify(x); end(); return res; },
        send(x) { if (x !== null && typeof x === 'object') { ctype = 'application/json'; out = JSON.stringify(x); } else out = x == null ? '' : String(x); end(); return res; },
        end(x) { if (x != null) out = String(x); end(); return res; }
      };
      const req = { method, query: q, body, headers: Object.assign({}, o.headers || {}), url: p + url.search };
      const m = { exports: {} };
      try {
        new Function('module', 'exports', 'require', 'process', code.replace(/export\s+default\s+/, 'module.exports = '))(m, m.exports, n => { throw new Error("require('" + n + "') tidak tersedia di pratinjau"); }, { env: {} });
        const h = typeof m.exports === 'function' ? m.exports : m.exports && m.exports.default;
        if (typeof h !== 'function') throw new Error(key + '.js harus mengekspor fungsi (req, res)');
        await h(req, res); if (!fin) end(); await wait;
      } catch (e) { console.error('API ' + p + ': ' + (e && e.message || e)); return J({ error: String(e && e.message || e) }, 500); }
      console.log(method + ' ' + p + ' → ' + status);
      return new Response(status === 204 ? null : out, { status, headers: { 'content-type': ctype } });
    };
  }
  function build() {
    const F = st.files, hn = F['index.html'] != null ? 'index.html' : Object.keys(F).find(n => ext(n) === 'html' && !/^api\//.test(n)), norm = n => n.replace(/^(?:\.?\/)+/, '');
    let h = hn ? F[hn] : '<!DOCTYPE html><html><body></body></html>', used = {};
    h = h.replace(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, n) => { const k = norm(n); return F[k] != null && ext(k) === 'css' ? (used[k] = 1, '<style>' + F[k] + '</style>') : m; });
    h = h.replace(/<script([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi, (m, a, n) => { const k = norm(n); return F[k] != null && ext(k) === 'js' ? (used[k] = 1, '<script>' + F[k].replace(/<\/script/gi, '<\\/script') + '<\/script>') : m; });
    let extra = '', api = {};
    Object.keys(F).forEach(n => { if (/^api\/.+\.m?js$/.test(n)) { api[n] = F[n]; return; } if (used[n] || h.includes(n)) return; if (ext(n) === 'css') extra += '<style>' + F[n] + '</style>'; else if (ext(n) === 'js') extra += '<script>' + F[n].replace(/<\/script/gi, '<\\/script') + '<\/script>'; });
    if (extra) h = /<\/body>/i.test(h) ? h.replace(/<\/body>/i, m => extra + m) : h + extra;
    const pre = BOOT + (Object.keys(api).length ? '<script>window.__API=' + JSON.stringify(api).replace(/</g, '\\u003c') + ';(' + apiShim.toString() + ')()<\/script>' : '');
    return /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + pre) : pre + h;
  }
  // ---------- UI ----------
  const css = document.createElement('style');
  css.textContent = `.ide-panel{width:min(1240px,100%)!important;height:min(860px,calc(100dvh - 28px))}
.ide-panel .skills-head{padding:14px 14px 10px 20px!important;border-bottom:0;gap:10px}.ide-panel .skills-head h2{font:700 19px Sora,Onest,sans-serif!important;letter-spacing:-.03em}.ide-panel .skills-head .ic{width:36px;height:36px;font-size:18px}
.ide-top{display:flex;align-items:center;gap:6px;padding:0 12px 10px;flex:none}
.ide-vt{display:none;padding:3px;border-radius:999px;background:rgba(255,255,255,.08);gap:2px}
.ide-vt .chip{border:0;background:none;color:var(--mute);padding:6px 14px;border-radius:999px;font:500 13px Onest,sans-serif;cursor:pointer;box-shadow:none!important}.ide-vt .chip:not(.on){background:none!important}.ide-vt .chip.on{background:rgba(255,255,255,.94);color:#111112;font-weight:600}
.ide-acts{margin-left:auto;display:flex;align-items:center;gap:2px}
.ib{border:0;background:none;color:var(--mute);height:36px;min-width:36px;padding:0;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s,color .15s}
.ib svg{width:18px;height:18px;flex:none}.ib:hover{background:rgba(255,255,255,.1);color:#fff}.ib:active{background:rgba(255,255,255,.16)}
.ib.go{background:rgba(255,255,255,.94);color:#111112;margin-left:4px}.ib.go:hover{background:#fff;color:#111112}
.ib.sm{height:30px;min-width:30px}.ib.sm svg{width:16px;height:16px}
.ide-body{position:relative;flex:1;min-height:0;display:flex}
.ide-ex{display:none;flex-direction:column;flex:none;width:214px;margin:0 2px 10px 12px;border-radius:18px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);overflow:hidden}.ex .ide-ex{display:flex}
.ide-exh{display:flex;align-items:center;justify-content:space-between;padding:8px 6px 2px 16px;font:600 12px Onest,sans-serif;color:var(--mute);letter-spacing:.06em;text-transform:uppercase}
.ide-tree{flex:1;overflow:auto;padding:4px 8px 10px;scrollbar-width:thin}.ide-empty{padding:14px 10px;color:var(--mute);font:12.5px/1.6 Onest,sans-serif;text-align:center}
.tr{display:flex;align-items:center;gap:6px;width:100%;border:0;background:none;color:var(--mute);padding:8px 10px 8px calc(10px + var(--d)*14px);border-radius:10px;font:500 13.5px Onest,sans-serif;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden}.tr span{overflow:hidden;text-overflow:ellipsis}
.tr:hover{background:rgba(255,255,255,.07);color:#fff}.tr.on{background:rgba(255,255,255,.13);color:#fff;font-weight:600}.tr.dir{color:rgba(255,255,255,.88)}.tr svg{width:14px;height:14px;flex:none;transition:transform .15s}.tr.dir.c svg{transform:rotate(-90deg)}.hd .tr:not(.dir){padding-left:calc(30px + var(--d)*14px)}
.ide-bd{display:none}
.ide-mid{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.ide-path{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px 8px 14px;flex:none;min-height:30px}
.ide-pt{font:600 13.5px Onest,sans-serif;color:#fff;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ide-pt i{font-style:normal;font-weight:500;color:var(--mute)}
.ide-main{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 12px 10px 10px}
.ide-ed,.ide-pv{min-width:0;min-height:0;border-radius:18px;background:rgba(0,0,0,.4);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);overflow:hidden;display:flex}.ide-ed{flex-direction:row}.ide-pv{flex-direction:column;background:rgba(255,255,255,.04)}
.ide-ln,.ide-hl,.ide-ta{margin:0;border:0;padding:14px 12px;font:13px/1.65 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;tab-size:2;white-space:pre;letter-spacing:0}
.ide-ln{flex:none;width:44px;box-sizing:border-box;text-align:right;color:var(--mute);overflow:hidden;padding-left:4px;padding-right:8px;user-select:none;opacity:.45}
.ide-wrap{position:relative;flex:1;min-width:0}.ide-hl,.ide-ta{position:absolute;inset:0;width:100%;height:100%;box-sizing:border-box}
.ide-hl{overflow:hidden;pointer-events:none;color:#eeeeee}.ide-ta{background:transparent;-webkit-text-fill-color:transparent;color:transparent;caret-color:#fff;resize:none;outline:0;overflow:auto}.ide-ta::selection{background:rgba(255,255,255,.3)}
.ixc{color:#8a8a8a;font-style:italic}.ixs{color:#9be7b0}.ixk{color:#c9b6ff}.ixn{color:#ffcf8a}.ixt{color:#8fd0ff}.ixa{color:#ffb3c7}.ixp{color:#8fd0ff}.ixf{color:#82b1ff}.ixy{color:#7fe3d0}
.ide-pv iframe{flex:1;min-height:0;width:100%;border:0;background:#fff}.ide-con{flex:none;height:96px;overflow:auto;padding:8px 14px;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:var(--mute);border-top:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.5);white-space:pre-wrap;word-break:break-word}.ide-con:empty{display:none}.ide-con .e{color:#ff9a90}.ide-con .w{color:#ffd166}
.ide-pv.big iframe{flex:.7}.ide-pv.big .ide-con{flex:1;height:auto;min-height:96px}
.ide-keys{display:none;gap:6px;padding:2px 12px calc(10px + env(safe-area-inset-bottom));overflow-x:auto;flex:none;scrollbar-width:none}.ide-keys::-webkit-scrollbar{display:none}
.ide-keys .k{flex:none;min-width:40px;height:38px;padding:0 10px;border:0;border-radius:11px;background:rgba(255,255,255,.1);color:var(--ink);font:500 16px ui-monospace,Menlo,monospace;cursor:pointer}.ide-keys .k:active{background:rgba(255,255,255,.24)}
.cp.ed{right:62px}
@media(max-width:800px){.ide-panel .skills-head{padding:max(14px,env(safe-area-inset-top)) 12px 8px 16px!important}.ide-top{padding:0 8px 8px}.ide-vt{display:flex}.ide-keys{display:flex}.ide-main[data-v=pre]~.ide-keys{display:none}
.ide-path{padding:0 6px 8px 14px}.ide-main{grid-template-columns:1fr;padding:0 8px 6px;gap:0}.ide-main[data-v=code] .ide-pv,.ide-main[data-v=pre] .ide-ed{display:none}.ide-ed,.ide-pv{border-radius:16px}
.ide-ex{display:flex;position:absolute;z-index:6;left:8px;top:0;bottom:8px;margin:0;width:min(80%,300px);background:rgba(26,26,28,.97);box-shadow:0 24px 60px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.1);transform:translateX(-115%);transition:transform .25s cubic-bezier(.2,.8,.2,1)}.ex .ide-ex{transform:none}.ex .ide-bd{display:block;position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.4)}
.ide-ln{width:36px;padding-right:6px}.ide-ln,.ide-hl,.ide-ta{padding-top:12px;padding-bottom:12px}}
.ide-agent{display:none;flex:1;min-height:0;flex-direction:column;gap:10px;padding:0 12px 10px 10px}.ide-agent.on{display:flex}
.agent-task{display:flex;gap:8px;flex:none}.agent-task textarea{flex:1;min-height:52px;max-height:120px;resize:vertical;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.3);outline:none;color:var(--ink);font:14px/1.5 Onest,sans-serif;padding:11px 13px}.agent-task textarea:focus{border-color:rgba(255,255,255,.55)}
.agent-run{flex:none;width:46px;border:0;border-radius:14px;background:rgba(255,255,255,.94);color:#111112;display:grid;place-items:center;cursor:pointer}.agent-run[disabled]{background:rgba(255,255,255,.14);color:var(--mute);cursor:default}.agent-run svg{width:18px;height:18px}
.agent-body{flex:1;min-height:0;overflow:auto;border-radius:14px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);padding:12px}
.agent-empty{text-align:center;color:var(--mute);font-size:13px;line-height:1.7;padding:24px 10px}
.agent-plan{margin:0 0 12px;padding:11px 13px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1)}.agent-plan b{font:600 11px Onest,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}.agent-plan ol{margin:7px 0 0;padding-left:19px;font-size:13px;line-height:1.65;color:#ebebed}
.agent-step{display:flex;gap:10px;padding:8px 11px;border-radius:11px;margin-bottom:5px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:12.5px;line-height:1.5}.agent-step .n{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.14);font:600 10.5px Onest,sans-serif}.agent-step .t{flex:1;min-width:0}.agent-step .t b{font-weight:600}.agent-step .t small{display:block;color:var(--mute);font-size:11.5px;margin-top:1px;word-break:break-word}.agent-step.err{border-color:rgba(255,120,110,.5)}.agent-step.err .n{background:rgba(255,120,110,.25)}.agent-step .spin{display:inline-block;width:11px;height:11px;border-radius:50%;border:2px solid rgba(255,255,255,.25);border-top-color:#fff;animation:plgspin .8s linear infinite;vertical-align:-1px;margin-right:5px}
.agent-files{margin:12px 0 4px}.agent-files h3{font:600 11px Onest,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:0 0 7px}
.agent-file{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);margin-bottom:5px;font-size:12.5px}.agent-file .badge{flex:none;padding:2px 8px;border-radius:999px;font:600 10px Onest,sans-serif;letter-spacing:.04em;text-transform:uppercase}.agent-file .badge.create{background:rgba(155,231,176,.2);color:#9be7b0}.agent-file .badge.edit,.agent-file .badge.write{background:rgba(143,208,255,.2);color:#8fd0ff}.agent-file .badge.delete{background:rgba(255,120,110,.2);color:#ffb4ad}.agent-file .p{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.agent-file .p small{display:block;font-weight:400;color:var(--mute);font-size:11px}.agent-answer{margin-top:10px;padding:12px 13px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);font-size:13.5px;line-height:1.65;white-space:pre-wrap;word-break:break-word}
.ib.on{background:rgba(255,255,255,.94);color:#111112}`;
  document.head.appendChild(css);
  const layer = document.createElement('div'); layer.className = 'skills-layer'; layer.id = 'ide'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `<div class="skills-panel ide-panel"><div class="skills-head"><div class="sh-copy"><h2>Code Editor</h2></div><button class="ic" id="ide-x" aria-label="Tutup">×</button></div>
<div class="ide-top"><button class="ib" id="ide-fb" title="File" aria-label="File"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/></svg></button><div class="ide-vt" id="ide-vt"><button class="chip on" data-v="code">Kode</button><button class="chip" data-v="pre">Pratinjau</button></div>
<div class="ide-acts"><button class="ib" id="ide-agent" title="Agent" aria-label="Agent"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 10l3 2-3 2M13 14h3"/></svg></button><button class="ib" id="ide-ask" title="Tanya AI" aria-label="Tanya AI"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/></svg></button>
<button class="ib" id="ide-dl" title="Unduh file" aria-label="Unduh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg></button>
<button class="ib" id="ide-rst" title="Reset" aria-label="Reset"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/></svg></button>
<button class="ib go" id="ide-run" title="Jalankan" aria-label="Jalankan"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg></button></div></div>
<div class="ide-body ex" id="ide-body"><div class="ide-bd" id="ide-bd"></div>
<aside class="ide-ex"><div class="ide-exh"><span>File</span><button class="ib sm" id="ide-add" title="File baru" aria-label="File baru"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div><div class="ide-tree" id="ide-tree"></div></aside>
<div class="ide-mid"><div class="ide-path"><span class="ide-pt" id="ide-pt" title="Ubah nama"></span><button class="ib sm" id="ide-del" title="Hapus file" aria-label="Hapus file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button></div>
<div class="ide-main" id="ide-main" data-v="code"><div class="ide-ed"><pre class="ide-ln" id="ide-ln"></pre><div class="ide-wrap"><pre class="ide-hl" id="ide-hl"></pre><textarea class="ide-ta" id="ide-ta" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Editor kode" placeholder="Workspace kosong. Klik + File untuk mulai membuat file…"></textarea></div></div>
<div class="ide-pv"><iframe id="ide-fr" sandbox="allow-scripts allow-modals allow-forms" title="Pratinjau"></iframe><div class="ide-con" id="ide-con"></div></div></div>
<div class="ide-agent" id="ide-agent-view"><div class="agent-task"><textarea id="agent-q" placeholder="Tulis tugas untuk Agent… mis. &quot;Buatkan halaman login&quot; atau &quot;Perbaiki error di script.js&quot;" aria-label="Tugas agent"></textarea><button class="agent-run" id="agent-run" aria-label="Jalankan agent"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg></button></div><div class="agent-body" id="agent-body"><div class="agent-empty">Agent bekerja langsung di file Editor ini.<br>Tulis tugas lalu tekan ▶. Perubahan bisa diterapkan langsung ke file.</div></div></div>
<div class="ide-keys" id="ide-keys"></div></div></div></div>`;
  document.body.appendChild(layer);
  const $ = s => layer.querySelector(s), ta = $('#ide-ta'), hlEl = $('#ide-hl'), ln = $('#ide-ln'), fr = $('#ide-fr'), con = $('#ide-con'), main = $('#ide-main'), pv = $('.ide-pv'), bd = $('#ide-body');
  const toast = t => { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2000); };
  function paint() {
    const v = ta.value; hlEl.innerHTML = hl(v, ext(st.active)) + '\n';
    const n = v.split('\n').length; if (ln.dataset.n != n) { ln.dataset.n = n; ln.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
    hlEl.scrollTop = ln.scrollTop = ta.scrollTop; hlEl.scrollLeft = ta.scrollLeft;
  }
  const coll = {}, NAMERX = /^(?:[\w-]+\/)*(?:\.?[\w-][\w.-]*\.[A-Za-z0-9]{1,10}|\.[\w-]{1,20}|Dockerfile|Makefile)$/;
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  function tree() {
    const root = { d: {}, f: [] }, names = Object.keys(st.files);
    st.active.split('/').slice(0, -1).forEach((_, i, a) => { coll[a.slice(0, i + 1).join('/')] = false; });
    names.forEach(n => { const p = n.split('/'); let c = root; p.slice(0, -1).forEach((s, i) => { c = c.d[s] = c.d[s] || { d: {}, f: [], p: p.slice(0, i + 1).join('/') }; }); c.f.push(n); });
    const row = (c, dp) => Object.keys(c.d).sort().map(k => { const f = c.d[k], o = !coll[f.p]; return '<button class="tr dir' + (o ? '' : ' c') + '" style="--d:' + dp + '" data-d="' + esc(f.p) + '">' + CHEV + '<span>' + esc(k) + '</span></button>' + (o ? row(f, dp + 1) : ''); }).join('') + c.f.sort((a, b) => a.localeCompare(b)).map(n => '<button class="tr' + (n === st.active ? ' on' : '') + '" style="--d:' + dp + '" data-f="' + esc(n) + '"><span>' + esc(n.split('/').pop()) + '</span></button>').join('');
    const t = $('#ide-tree'); t.classList.toggle('hd', names.some(n => n.includes('/')));
    t.innerHTML = names.length ? row(root, 0) : '<div class="ide-empty">Belum ada file.<br>Tekan + untuk membuat file pertama.</div>';
    const p = String(st.active || '').split('/'), nm = p.pop(); $('#ide-pt').innerHTML = names.length ? (p.length ? '<i>' + esc(p.join(' / ')) + ' /</i> ' : '') + esc(nm) : 'Workspace kosong';
    const on = t.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }
  function show(n) {
    st.active = n && st.files[n] != null ? n : Object.keys(st.files)[0] || '';
    ta.value = st.active ? (st.files[st.active] || '') : ''; tree(); paint(); save();
    if (layer.classList.contains('open')) { const k = kind(); if (k !== lastK) { if (k === 'py' || k === 'note') { lastK = k; pv.classList.add('big'); fr.srcdoc = note(noteMsg()); } else run(); } }
  }
  function clog(t, m) { cons.push([t, m]); if (cons.length > 80) cons.shift(); con.innerHTML = cons.map(c => '<div class="' + (c[0] === 'err' ? 'e' : c[0] === 'warn' ? 'w' : '') + '">' + (c[0] === 'err' ? '✕ ' : '› ') + esc(c[1]) + '</div>').join(''); con.scrollTop = 1e9; }
  // ---------- Pratinjau per bahasa ----------
  const note = msg => '<!DOCTYPE html><meta charset=utf-8><body style="margin:0;min-height:100vh;display:grid;place-content:center;padding:28px;box-sizing:border-box;text-align:center;background:#0b0b0b;color:#a3a3a3;font:14px/1.6 system-ui,sans-serif">' + esc(msg);
  function mdHtml(src) {
    const inl = t => t.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return esc(src).split(/(```[\s\S]*?(?:```|(?![\s\S])))/).map(p => {
      if (p.startsWith('```')) return '<pre><code>' + p.replace(/^```[^\n]*\n?/, '').replace(/```$/, '') + '</code></pre>';
      return p.replace(/^(#{1,6}\s.*)$/gm, '\n\n$1\n\n').split(/\n{2,}/).map(b => {
        b = b.replace(/^\n+|\n+$/g, ''); if (!b.trim()) return '';
        const h = b.match(/^(#{1,6})\s+(.*)$/); if (h) return '<h' + h[1].length + '>' + inl(h[2]) + '</h' + h[1].length + '>';
        if (/^(-{3,}|\*{3,})$/.test(b.trim())) return '<hr>';
        const ls = b.split('\n');
        if (ls.every(x => /^\s*(?:[-*+]|\d+\.)\s+/.test(x))) { const o = /^\s*\d/.test(ls[0]) ? 'ol' : 'ul'; return '<' + o + '>' + ls.map(x => '<li>' + inl(x.replace(/^\s*(?:[-*+]|\d+\.)\s+/, '')) + '</li>').join('') + '</' + o + '>'; }
        if (ls.every(x => /^&gt;/.test(x))) return '<blockquote>' + inl(ls.map(x => x.replace(/^&gt;\s?/, '')).join('<br>')) + '</blockquote>';
        return '<p>' + inl(ls.join('<br>')) + '</p>';
      }).join('');
    }).join('');
  }
  const mdDoc = src => '<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0;padding:18px 20px;background:#0b0b0b;color:#eeeeee;font:15px/1.7 system-ui,sans-serif}h1,h2,h3{line-height:1.25}a{color:#8fd0ff}code{background:rgba(255,255,255,.1);padding:2px 6px;border-radius:6px;font-size:.9em}pre{background:rgba(255,255,255,.07);padding:12px 14px;border-radius:12px;overflow:auto}pre code{background:none;padding:0}blockquote{margin:0;padding-left:14px;border-left:3px solid #555;color:#aaa}hr{border:0;border-top:1px solid #333}</style><body>' + mdHtml(src);
  const svgDoc = src => '<!DOCTYPE html><meta charset=utf-8><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">' + src;
  function pyDoc(code) {
    const c = JSON.stringify(code).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><meta charset=utf-8><body style="margin:0;min-height:100vh;display:grid;place-content:center;background:#0b0b0b;color:#a3a3a3;font:14px system-ui">Python · lihat konsol<script src="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js"><\/script><script>(async()=>{const s=(t,m)=>parent.postMessage({__ide:1,t,m:String(m)},"*");try{if(typeof loadPyodide!=="function")throw new Error("Gagal memuat Python (periksa koneksi internet)");s("log","Memuat Python (pertama kali butuh beberapa detik)…");const py=await loadPyodide();py.setStdout({batched:m=>s("log",m)});py.setStderr({batched:m=>s("err",m)});await py.runPythonAsync(' + c + ');s("log","✓ selesai")}catch(e){s("err",String(e.message||e))}})()<\/script>';
  }
  const WEBL = { html: 1, css: 1, js: 1, json: 1 };
  const hasHtml = () => Object.keys(st.files).some(n => /^html?$/.test(ext(n)));
  const kind = () => { const l = lg(st.active); if (l === 'md') return 'md'; if (ext(st.active) === 'svg') return 'svg'; if (l === 'py') return 'py'; if (WEBL[l] || hasHtml()) return 'web'; return 'note'; };
  const noteMsg = () => kind() === 'py' ? 'Tekan ▶ untuk menjalankan Python' : 'Bahasa ' + (NM[lg(st.active)] || ext(st.active).toUpperCase()) + ' belum bisa dijalankan di browser. File tetap bisa diedit, diwarnai sintaksnya, diunduh, atau dikirim ke AI lewat ✦.';
  function run() {
    cons = []; con.innerHTML = ''; const k = kind(), F = st.files[st.active] || ''; lastK = k;
    pv.classList.toggle('big', k === 'py' || k === 'note');
    fr.srcdoc = k === 'md' ? mdDoc(F) : k === 'svg' ? svgDoc(F) : k === 'py' ? pyDoc(F) : k === 'note' ? note(noteMsg()) : build();
  }
  const runD = deb(() => { const k = kind(); if (k !== 'py' && k !== 'note') run(); }, 350), saveD = deb(save, 400);
  window.addEventListener('message', e => { if (e.source === fr.contentWindow && e.data && e.data.__ide) clog(e.data.t, e.data.m); });
  const upd = () => { st.files[st.active] = ta.value; paint(); saveD(); if (live) runD(); };
  ta.addEventListener('input', upd);
  ta.addEventListener('scroll', () => { hlEl.scrollTop = ln.scrollTop = ta.scrollTop; hlEl.scrollLeft = ta.scrollLeft; }, { passive: true });
  const ins = (t, back = 0) => { ta.focus(); if (!document.execCommand('insertText', false, t)) ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back); upd(); };
  const L = () => lg(st.active), IU = () => /^(py|java|c|cpp|cs|php|kt|rs|swift|dart|scala)$/.test(L()) ? '    ' : '  ';
  const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
  function editLines(fn) {
    const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, s = v.lastIndexOf('\n', a - 1) + 1;
    let e = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b); if (e < 0) e = v.length;
    const out = fn(v.slice(s, e).split('\n')).join('\n'); ta.focus(); ta.setSelectionRange(s, e); ins(out); ta.setSelectionRange(s, s + out.length);
  }
  function indentLines(d) { const u = IU(); editLines(Ls => Ls.map(x => d > 0 ? (x.trim() ? u + x : x) : x.replace(new RegExp('^(?: {1,' + u.length + '}|\\t)'), ''))); }
  function toggleComment() {
    const c = CMT[L()]; if (!c) return toast('Komentar tidak tersedia untuk bahasa ini');
    editLines(Ls => {
      const ne = Ls.filter(x => x.trim());
      if (typeof c === 'string') {
        const all = ne.length && ne.every(x => x.trimStart().startsWith(c));
        return Ls.map(x => !x.trim() ? x : all ? x.replace(new RegExp('^(\\s*)' + esrc(c) + ' ?'), '$1') : x.replace(/^(\s*)/, '$1' + c + ' '));
      }
      const all = ne.length && ne.every(x => x.trim().startsWith(c[0]) && x.trim().endsWith(c[1]));
      return Ls.map(x => !x.trim() ? x : all ? x.replace(new RegExp('^(\\s*)' + esrc(c[0]) + ' ?'), '$1').replace(new RegExp(' ?' + esrc(c[1]) + '(\\s*)$'), '$1') : x.replace(/^(\s*)(.*?)(\s*)$/, '$1' + c[0] + ' $2 ' + c[1] + '$3'));
    });
  }
  ta.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key;
    if (mod && k === '/') { e.preventDefault(); toggleComment(); return; }
    if (mod && k === 'Enter') { e.preventDefault(); run(); return; }
    if (mod && (k === 's' || k === 'S')) { e.preventDefault(); save(); toast('Tersimpan'); return; }
    if (mod || e.altKey) return;
    const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, pr = v[a - 1] || '', nx = v[b] || '', l = L();
    if (k === 'Tab') { e.preventDefault(); if (e.shiftKey) indentLines(-1); else if (v.slice(a, b).includes('\n')) indentLines(1); else ins(IU()); return; }
    if (k === 'Enter') {
      e.preventDefault(); const ind = (v.slice(v.lastIndexOf('\n', a - 1) + 1, a).match(/^\s*/) || [''])[0], u = IU();
      const open = !!pr && '{(['.includes(pr), close = !!nx && '})]'.includes(nx), colon = pr === ':' && /^(py|yaml)$/.test(l);
      if (open && close) ins('\n' + ind + u + '\n' + ind, ind.length + 1); else ins('\n' + ind + (open || colon ? u : '')); return;
    }
    if (k === '>' && a === b && l === 'html') {
      const lt = v.lastIndexOf('<', a - 1), m = lt >= 0 && v.slice(lt, a).match(/^<([A-Za-z][\w-]*)(?:\s[^<>]*)?$/);
      if (m && !VOID.test(m[1]) && !/\/$/.test(v.slice(lt, a))) { e.preventDefault(); ins('></' + m[1] + '>', m[1].length + 3); return; }
    }
    const P = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
    if (P[k] && a !== b) { e.preventDefault(); const sel = v.slice(a, b); ins(k + sel + P[k]); ta.setSelectionRange(a + 1, a + 1 + sel.length); return; }
    if (P[k] && a === b) {
      const q = /["'`]/.test(k);
      if (q && nx === k) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); return; }
      if (q && /\w/.test(pr)) return; if (k === "'" && /^(md|txt|rs)$/.test(l)) return;
      e.preventDefault(); ins(k + P[k], 1); return;
    }
    if (')]}'.includes(k) && k.length === 1 && a === b && nx === k) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); return; }
    if (k === 'Backspace' && a === b && P[pr] && P[pr] === nx) { e.preventDefault(); ta.setSelectionRange(a - 1, a + 1); document.execCommand('delete'); upd(); }
  });
  const KEYS = [['⇥', '', 0, 'tab'], ['⇤', '', 0, 'out'], ['//', '', 0, 'cmt'], ['↶', '', 0, 'undo'], ['↷', '', 0, 'redo'], ['{}', '{}', 1], ['()', '()', 1], ['[]', '[]', 1], ['<>', '<>', 1], ['"', '""', 1], ["'", "''", 1], ['`', '``', 1], [';', ';', 0], [':', ':', 0], ['=', '=', 0], ['=>', '=>', 0], ['->', '->', 0], ['/', '/', 0], ['\\', '\\', 0], ['.', '.', 0], [',', ',', 0], ['_', '_', 0], ['-', '-', 0], ['+', '+', 0], ['*', '*', 0], ['&', '&', 0], ['|', '|', 0], ['!', '!', 0], ['?', '?', 0], ['#', '#', 0], ['$', '$', 0], ['%', '%', 0], ['@', '@', 0]];
  $('#ide-keys').innerHTML = KEYS.map((k, i) => '<button class="k" data-k="' + i + '" aria-label="' + esc(k[0]) + '">' + esc(k[0]) + '</button>').join('');
  $('#ide-keys').addEventListener('mousedown', e => e.preventDefault());
  $('#ide-keys').onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return; const k = KEYS[+b.dataset.k]; ta.focus();
    if (k[3] === 'tab') ins(IU()); else if (k[3] === 'out') indentLines(-1); else if (k[3] === 'cmt') toggleComment();
    else if (k[3] === 'undo' || k[3] === 'redo') { document.execCommand(k[3]); upd(); } else ins(k[1], k[2]);
  };
  $('#ide-vt').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; main.dataset.v = b.dataset.v; $('#ide-vt').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); if (b.dataset.v === 'pre') run(); };
  $('#ide-add').onclick = async () => {
    const dir = st.active.includes('/') ? st.active.slice(0, st.active.lastIndexOf('/') + 1) : '';
    const n = await sdlg.prompt('Bebas bahasa apa pun. Pakai / untuk folder, mis. api/users.js', { title: 'File baru', value: dir, placeholder: 'mis. main.py atau api/users.js', ok: 'Buat', maxlength: 60,
      validate: v => { v = v.trim(); return !NAMERX.test(v) ? 'Nama tidak valid (contoh: main.py)' : st.files[v] != null ? 'File sudah ada' : ''; } });
    if (n == null) return; st.files[n.trim()] = ''; show(n.trim()); ta.focus(); if (isMob()) bd.classList.remove('ex');
  };
  async function delFile() {
    if (!st.active || st.files[st.active] == null) return toast('Pilih file yang akan dihapus');
    if (!await sdlg.confirm('File ' + st.active + ' akan dihapus dari editor.', { title: 'Hapus file?', ok: 'Hapus', danger: true })) return;
    delete st.files[st.active]; show(Object.keys(st.files)[0] || ''); run();
  }
  const isMob = () => matchMedia('(max-width:800px)').matches;
  $('#ide-tree').onclick = e => {
    const d = e.target.closest('[data-d]'); if (d) { coll[d.dataset.d] = !coll[d.dataset.d]; return tree(); }
    const f = e.target.closest('[data-f]'); if (f) { show(f.dataset.f); if (isMob()) bd.classList.remove('ex'); }
  };
  $('#ide-fb').onclick = () => bd.classList.toggle('ex');
  $('#ide-bd').onclick = () => bd.classList.remove('ex');
  $('#ide-del').onclick = delFile;
  $('#ide-pt').onclick = async () => {
    if (!st.active) return toast('Buat file dulu dengan tombol +');
    const o = st.active, n = await sdlg.prompt('Gunakan / untuk memasukkan ke folder, mis. api/users.js', { title: 'Ubah nama', value: o, ok: 'Simpan', maxlength: 60, validate: v => { v = v.trim(); return !NAMERX.test(v) ? 'Nama tidak valid (contoh: api/users.js)' : v !== o && st.files[v] != null ? 'File sudah ada' : ''; } });
    if (n == null || n.trim() === o) return; const nn = n.trim(), nf = {}; Object.keys(st.files).forEach(k => { nf[k === o ? nn : k] = st.files[k]; }); st.files = nf; show(nn); run();
  };
  $('#ide-dl').onclick = () => { if (!st.active) return toast('Buat file dulu sebelum mengunduh'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })); a.download = st.active.split('/').pop(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('#ide-ask').onclick = () => {
    const q = document.getElementById('q'); if (!q) return; close();
    q.value = 'Bantu perbaiki dan kembangkan kode ' + st.active + ' berikut:\n```' + ext(st.active) + '\n' + ta.value + '\n```\n'; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus();
  };
  $('#ide-run').onclick = () => { run(); if (matchMedia('(max-width:800px)').matches) $('#ide-vt [data-v=pre]').click(); };
  $('#ide-rst').title = 'Kosongkan workspace';
  $('#ide-rst').setAttribute('aria-label', 'Kosongkan workspace');
  $('#ide-rst').onclick = async () => { if (!await sdlg.confirm('Semua file di Code Editor akan dihapus.', { title: 'Kosongkan workspace?', ok: 'Kosongkan', danger: true })) return; st = { files: {}, active: '' }; show(''); run(); };
  // ---------- Agent (langsung di Editor, tanpa panel terpisah) ----------
  const agView = $('#ide-agent-view'), agBody = $('#agent-body'), agQ = $('#agent-q'), agRun = $('#agent-run');
  let agOn = false, agBusy = false, agAc = null, agChanges = [];
  const TOOL_LABEL = { list_files: 'Daftar file', read_file: 'Baca file', write_file: 'Tulis file', edit_file: 'Edit file', delete_file: 'Hapus file', search_code: 'Cari kode', analyze_file: 'Analisis file', plan: 'Buat rencana', finish: 'Selesai' };
  const ACT_LABEL = { create: 'Baru', edit: 'Edit', write: 'Tulis', delete: 'Hapus' };
  function agToggle(on) {
    agOn = on;
    agView.classList.toggle('on', on);
    main.style.display = on ? 'none' : '';
    $('#ide-keys').style.display = on ? 'none' : '';
    $('#ide-agent').classList.toggle('on', on);
    $('#ide-vt').style.display = on ? 'none' : '';
    $('#ide-agent').setAttribute('aria-pressed', String(on));
    if (on) setTimeout(() => agQ.focus(), 50);
  }
  $('#ide-agent').onclick = () => agToggle(!agOn);
  function agStepEl(n, tool, args) {
    const d = document.createElement('div'); d.className = 'agent-step';
    const detail = args && args.path ? args.path : args && args.pattern ? '"' + args.pattern + '"' : args && args.chars ? args.chars + ' karakter' : '';
    d.innerHTML = '<span class="n">' + n + '</span><div class="t"><b>' + esc(TOOL_LABEL[tool] || tool) + '</b><small><span class="spin"></span>' + esc(detail) + '</small></div>';
    return d;
  }
  function agApplyChanges(changes) {
    // Terapkan satu batch ke state Code Editor agar agent benar-benar mengubah file IDE.
    changes.forEach(c => { if (c.action === 'delete') delete st.files[c.path]; else if (typeof c.content === 'string') st.files[c.path] = c.content; });
    if (st.files[st.active] == null) st.active = Object.keys(st.files)[0] || '';
    ta.value = st.active ? (st.files[st.active] || '') : ''; tree(); paint(); save(); run();
  }
  function agRenderChanges() {
    const old = agBody.querySelector('.agent-files'); if (old) old.remove();
    if (!agChanges.length) return;
    const wrap = document.createElement('div'); wrap.className = 'agent-files';
    wrap.innerHTML = '<h3>Perubahan langsung di Editor (' + agChanges.length + ')</h3>';
    agChanges.forEach(c => {
      const d = document.createElement('div'); d.className = 'agent-file';
      const sz = c.content == null ? '' : (c.content.length < 1024 ? c.content.length + ' B' : Math.round(c.content.length / 1024) + ' KB');
      d.innerHTML = '<span class="badge ' + esc(c.action) + '">' + esc(ACT_LABEL[c.action] || c.action) + '</span><span class="p">' + esc(c.path) + '<small>' + esc(sz) + ' · sudah diterapkan</small></span>';
      if (c.action !== 'delete') d.title = 'Klik untuk membuka file di Editor';
      d.onclick = () => { if (c.action === 'delete') return; st.active = c.path; show(c.path); agToggle(false); };
      wrap.append(d);
    });
    agBody.append(wrap);
  }
  async function agRunTask(task) {
    task = String(task || '').trim();
    if (!task) return toast('Tulis tugas dulu');
    if (task.length > 8000) return toast('Tugas terlalu panjang (maksimum 8.000 karakter)');
    if (agBusy) return;
    const names = Object.keys(st.files);
    if (!names.length) return toast('Editor kosong — buat file dulu');
    if (names.length > 60) return toast('Agent mendukung maksimal 60 file per tugas');
    let total = 0;
    for (const name of names) {
      const content = st.files[name];
      if (typeof content !== 'string') return toast('File ' + name + ' bukan teks');
      if (content.length > 60000) return toast('File ' + name + ' melebihi batas Agent 60.000 karakter');
      total += content.length;
      if (total > 220000) return toast('Workspace melebihi batas Agent 220.000 karakter');
    }
    agBusy = true; agAc = new AbortController(); agChanges = [];
    agRun.disabled = false;
    agRun.setAttribute('aria-label', 'Hentikan Agent'); agRun.title = 'Hentikan Agent';
    agRun.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
    agBody.innerHTML = '';
    const ans = document.createElement('div'); ans.className = 'agent-answer'; ans.style.display = 'none'; agBody.append(ans);
    let curStep = null, answerText = '';
    try {
      const r = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: agAc.signal, body: JSON.stringify({ task, files: { ...st.files } }) });
      if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Kode ' + r.status); }
      const rd = r.body.getReader(), dc = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dc.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!chunk.startsWith('data:')) continue;
          let ev; try { ev = JSON.parse(chunk.slice(5).trim()); } catch (_) { continue; }
          if (ev.type === 'plan' && Array.isArray(ev.steps)) {
            const p = document.createElement('div'); p.className = 'agent-plan';
            p.innerHTML = '<b>Rencana</b><ol>' + ev.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
            agBody.insertBefore(p, ans);
          } else if (ev.type === 'step') {
            curStep = agStepEl(ev.step, ev.tool, ev.args); agBody.insertBefore(curStep, ans);
          } else if (ev.type === 'result') {
            if (curStep) { curStep.classList.toggle('err', !ev.ok); curStep.querySelector('small').textContent = ev.summary || ''; curStep = null; }
          } else if (ev.type === 'token') {
            answerText += ev.text; ans.style.display = ''; ans.textContent = answerText;
          } else if (ev.type === 'done') {
            agChanges = Array.isArray(ev.changes) ? ev.changes : [];
            if (agChanges.length) agApplyChanges(agChanges);
            if (Array.isArray(ev.plan) && ev.plan.length && !agBody.querySelector('.agent-plan')) {
              const p = document.createElement('div'); p.className = 'agent-plan';
              p.innerHTML = '<b>Rencana</b><ol>' + ev.plan.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
              agBody.insertBefore(p, ans);
            }
            agRenderChanges();
          } else if (ev.type === 'error') throw new Error(ev.message || 'Agent gagal');
          agBody.scrollTop = agBody.scrollHeight;
        }
      }
      if (!answerText && !agChanges.length) toast('Agent selesai tanpa perubahan');
    } catch (e) {
      if (e.name === 'AbortError') toast('Agent dihentikan');
      else { const d = document.createElement('div'); d.className = 'agent-step err'; d.innerHTML = '<span class="n">!</span><div class="t"><b>Gagal</b><small>' + esc(e.message) + '</small></div>'; agBody.insertBefore(d, ans); }
    } finally {
      agBusy = false; agRun.disabled = false;
      agRun.setAttribute('aria-label', 'Jalankan agent'); agRun.title = 'Jalankan agent';
      agRun.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg>';
    }
  }
  agRun.onclick = () => agBusy ? agAc.abort() : agRunTask(agQ.value);
  agQ.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); agRunTask(agQ.value); } });
  function open() { bd.classList.toggle('ex', !isMob()); layer.classList.add('open'); layer.setAttribute('aria-hidden', 'false'); show(st.active); run(); }
  function close() { layer.classList.remove('open'); layer.setAttribute('aria-hidden', 'true'); fr.srcdoc = ''; save(); }
  $('#ide-x').onclick = close; layer.addEventListener('click', e => { if (e.target === layer) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('open')) close(); });
  // Tombol di sidebar
  const sk = document.getElementById('nc2');
  if (sk) { const b = document.createElement('button'); b.className = sk.className; b.id = 'ide-nav'; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>Code'; b.onclick = open; sk.after(b); }
  // Tombol "Editor" pada blok kode di chat
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (!b) return;
    const code = b.parentElement.querySelector('code').textContent, c = code.trim(), dl = (b.dataset.lang || '').trim().toLowerCase().split(/\s/)[0], cl = ALIAS[dl] || dl;
    let f = dl && FN[cl];
    if (!f) {
      const lang = /^<(!doctype|html|head|body|div|section|main|h\d|p|a|ul|button|form|svg|script|style)\b/i.test(c) ? 'html' : (/[{;]/.test(c) && /^[\s\S]*?[\w.#@*\[\]>:-]+\s*\{[^}]*:[^}]*\}/.test(c) && !/\b(function|const|let|var|=>)\b/.test(c)) ? 'css' : 'js';
      f = FN[lang];
    }
    st.files[f] = code; st.active = f; open();
  });
})();

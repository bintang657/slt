// Slate plugin core. Plugin = bundel teks (skill, command, agent) dari repo GitHub.
// Tidak ada kode plugin yang dijalankan: MCP, hooks, dan script hanya dilaporkan sebagai "dilewati".
const LIM = { files: 80, file: 40000, content: 18000, total: 700000 };
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, REPO = /^[A-Za-z0-9._-]{1,100}$/, REFX = /^[A-Za-z0-9._\-]{1,100}$/;
const RISK = [
  [/ignore (all |any )?(the )?(previous|prior|above) (instructions|rules)/i, 'berisi kalimat yang mencoba mengabaikan instruksi sebelumnya'],
  [/curl[^\n|]*\|\s*(ba|z)?sh\b/i, 'berisi perintah unduh-lalu-jalankan (curl | sh)'],
  [/rm\s+-rf\s+(\/|~)/i, 'berisi perintah penghapusan berbahaya (rm -rf)'],
  [/(reveal|print|show|send)[^\n]{0,40}(system prompt|api key|secret)/i, 'meminta membuka prompt sistem/rahasia']
];

// "owner/repo", "github:owner/repo", atau URL github.com (opsional /tree/<ref>/<path>) -> {owner, repo, ref, path} | null
function parseRef(input) {
  let s = String(input || '').trim().replace(/^github:/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  if (/^https?:\/\//i.test(s)) return null;
  const p = s.split('/').filter(Boolean);
  if (p.length < 2) return null;
  const owner = p[0], repo = p[1].replace(/\.git$/i, '');
  if (!OWNER.test(owner) || !REPO.test(repo) || repo === '.' || repo === '..') return null;
  let ref = '', path = '';
  if (p[2] === 'tree' || p[2] === 'blob') { ref = p[3] || ''; path = p.slice(4).join('/'); }
  else if (p.length > 2) path = p.slice(2).join('/');
  if (ref && !REFX.test(ref)) return null;
  if (path.split('/').some(x => x === '..' || x === '.')) return null;
  return { owner, repo, ref, path: path.replace(/\/SKILL\.md$|\/plugin\.json$/i, '') };
}
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x';
const joinPath = (...a) => a.filter(Boolean).join('/').replace(/\/+/g, '/').replace(/^\.\//, '').replace(/^\/|\/$/g, '');

// YAML sederhana: key: value, kutipan, dan blok lipat (> / |)
function frontmatter(text) {
  const t = String(text || '').replace(/^\uFEFF/, ''), m = t.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(\r?\n|$)/);
  if (!m) return { meta: {}, body: t };
  const meta = {}, lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const k = lines[i].match(/^([A-Za-z][\w-]*)\s*:\s*(.*)$/); if (!k) continue;
    let v = k[2].trim();
    if (v === '>' || v === '|' || v === '>-' || v === '|-' || v === '') {
      const parts = [];
      while (i + 1 < lines.length && !/^[A-Za-z][\w-]*\s*:/.test(lines[i + 1])) parts.push(lines[++i].trim().replace(/^-\s*/, ''));
      v = parts.filter(Boolean).join(' ');
    }
    meta[k[1].toLowerCase()] = v.replace(/^['"]|['"]$/g, '').slice(0, 1400);
  }
  return { meta, body: t.slice(m[0].length) };
}
function risks(text) { return RISK.filter(([re]) => re.test(text)).map(x => x[1]); }
function json(text) { try { return JSON.parse(text); } catch { return null; } }

// Daftar plugin dari marketplace.json. source "./x" = folder di repo yang sama; {source:'github', repo} = repo lain.
function marketplace(data, repoInfo) {
  const list = Array.isArray(data && data.plugins) ? data.plugins : [];
  const root = String((data.metadata && data.metadata.pluginRoot) || '').replace(/^\.\//, '');
  const out = [];
  for (const p of list.slice(0, 200)) {
    if (!p || typeof p.name !== 'string') continue;
    const e = { name: p.name.slice(0, 80), description: String(p.description || '').slice(0, 400), path: null, repo: null };
    const src = p.source;
    if (typeof src === 'string' && /^\.?\//.test(src)) e.path = joinPath(root, src);
    else if (typeof src === 'string' && !/^[a-z]+:/i.test(src)) e.path = joinPath(root, src);
    else if (src && typeof src === 'object') {
      const r = parseRef(src.repo || src.url || '');
      if (r && (src.source === 'github' || /github\.com/i.test(String(src.url || '')) || src.repo)) e.repo = r.owner + '/' + r.repo + (src.ref ? '' : '');
    }
    if (e.path !== null || e.repo) out.push(e);
  }
  return out;
}

// ctx: { repo:{owner,repo,ref,path}, info:{stars,license,description,pushed}, paths:[...], read: async path => text|null }
async function build(ctx) {
  const { repo, info = {}, paths } = ctx, root = joinPath(repo.path);
  const under = p => !root || p === root || p.startsWith(root + '/');
  const rel = p => root ? p.slice(root.length + 1) : p;
  const own = paths.filter(p => under(p) && !/(^|\/)(node_modules|\.git|dist|build)\//.test(p));
  const pj = own.find(p => rel(p) === '.claude-plugin/plugin.json'), mk = own.find(p => rel(p) === '.claude-plugin/marketplace.json');
  const manifest = pj ? json(await ctx.read(pj)) : null;
  if (mk && !manifest) {
    const data = json(await ctx.read(mk));
    if (data) return { kind: 'marketplace', name: String(data.name || repo.repo).slice(0, 80), plugins: marketplace(data, info) };
  }
  const files = own.filter(p => /\.(md|mdx)$/i.test(p)).filter(p => {
    const r = rel(p);
    return /(^|\/)SKILL\.md$/i.test(r) || /^commands\/.+\.md$/i.test(r) || /^agents\/.+\.md$/i.test(r);
  }).slice(0, LIM.files);
  const skipped = [];
  if (own.some(p => /(^|\/)\.mcp\.json$/.test(rel(p)))) skipped.push('server MCP (.mcp.json)');
  if (own.some(p => /^hooks\//.test(rel(p)))) skipped.push('hooks');
  if (own.some(p => /^(scripts|bin)\//.test(rel(p)))) skipped.push('script/executable');
  const items = [], warnings = []; let total = 0;
  const id = slug(repo.owner + '-' + repo.repo + (root ? '-' + root : ''));
  for (let i = 0; i < files.length; i += 8) {
    const got = await Promise.all(files.slice(i, i + 8).map(async f => [f, await ctx.read(f)]));
    for (const [f, raw] of got) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      if (total + raw.length > LIM.total) { warnings.push('Sebagian file dilewati karena melebihi batas ukuran total'); break; }
      const r = rel(f), type = /^commands\//i.test(r) ? 'command' : /^agents\//i.test(r) ? 'agent' : 'skill';
      const { meta, body } = frontmatter(raw.slice(0, LIM.file));
      const base = type === 'skill' ? (r.split('/').slice(-2, -1)[0] || (manifest && manifest.name) || repo.repo) : r.replace(/^(commands|agents)\//i, '').replace(/\.md$/i, '').replace(/\//g, ':');
      const name = slug(meta.name || base);
      const content = body.trim().slice(0, LIM.content);
      if (!content) continue;
      total += content.length;
      const rk = risks(content); if (rk.length) warnings.push(name + ': ' + rk.join('; '));
      items.push({ type, name, description: (meta.description || content.split('\n').find(l => l.trim() && !l.startsWith('#')) || '').slice(0, 300), content });
    }
  }
  const seen = new Map(); // nama ganda dalam satu tipe diberi akhiran agar perintah tidak bertabrakan
  for (const it of items) { const k = it.type + ':' + it.name, n = seen.get(k) || 0; seen.set(k, n + 1); if (n) it.name += '-' + (n + 1); }
  if (!items.length) return { kind: 'empty', id };
  return {
    kind: 'plugin', id, name: String((manifest && manifest.name) || (root ? root.split('/').pop() : repo.repo)).slice(0, 80),
    description: String((manifest && manifest.description) || info.description || '').slice(0, 400),
    version: manifest && manifest.version ? String(manifest.version).slice(0, 30) : '',
    license: info.license || '', stars: info.stars || 0, pushed: info.pushed || '',
    source: { repo: repo.owner + '/' + repo.repo, ref: repo.ref, path: root }, items, skipped, warnings: warnings.slice(0, 10)
  };
}
module.exports = { LIM, parseRef, slug, joinPath, frontmatter, risks, marketplace, build };

// Sumber pencarian & pengambilan plugin. Semua host tetap (tidak ada URL dari pengguna yang di-fetch langsung)
// supaya tidak bisa disalahgunakan sebagai SSRF. GITHUB_TOKEN opsional (menaikkan batas rate GitHub).
const P = require('./plugins');
const TOPICS = ['claude-code-plugin', 'claude-code-marketplace', 'agent-skills', 'claude-skills'];

async function get(url, headers, ms = 6000, as = 'json') {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': 'slate-plugins' }, headers), signal: AbortSignal.timeout(ms) });
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return as === 'text' ? r.text() : r.json();
}
const gh = url => get(url, Object.assign({ Accept: 'application/vnd.github+json' }, process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}));
const enc = s => String(s).split('/').map(encodeURIComponent).join('/');

// ---------- Pengambilan repo ----------
async function repoInfo(owner, repo) {
  const d = await gh(`https://api.github.com/repos/${owner}/${repo}`);
  return { branch: d.default_branch, info: { stars: d.stargazers_count || 0, license: d.license && d.license.spdx_id || '', description: d.description || '', pushed: d.pushed_at || '' } };
}
async function resolve(input) {
  const ref = typeof input === 'object' && input ? Object.assign({}, input) : P.parseRef(input); if (!ref) { const e = new Error('Referensi tidak valid. Pakai owner/repo atau URL github.com.'); e.status = 400; throw e; }
  const meta = await repoInfo(ref.owner, ref.repo); ref.ref = ref.ref || meta.branch;
  const tree = await gh(`https://api.github.com/repos/${ref.owner}/${ref.repo}/git/trees/${encodeURIComponent(ref.ref)}?recursive=1`);
  const paths = (tree.tree || []).filter(t => t.type === 'blob' && (t.size || 0) <= 200000).map(t => t.path);
  const read = async p => { try { return await get(`https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${encodeURIComponent(ref.ref)}/${enc(p)}`, {}, 6000, 'text'); } catch { return null; } };
  const out = await P.build({ repo: ref, info: meta.info, paths, read });
  if (out.kind === 'marketplace') out.repo = ref.owner + '/' + ref.repo, out.ref = ref.ref;
  if (out.kind === 'plugin') out.truncated = !!tree.truncated;
  return out;
}

// ---------- Pencarian ----------
const norm = o => Object.assign({ stars: 0, updated: '', installable: false, repo: null, description: '' }, o);
function ghRepoOf(url) { const r = P.parseRef(String(url || '')); return r && /github\.com/i.test(String(url)) ? r.owner + '/' + r.repo : null; }
const SOURCES = {
  async github(q) {
    const base = q ? `${q} ` : '', qs = TOPICS.map(t => `${base}topic:${t}`).concat(q ? [`${q} claude plugin in:name,description,readme`] : []);
    const res = await Promise.allSettled(qs.map(s => gh('https://api.github.com/search/repositories?per_page=12&sort=stars&q=' + encodeURIComponent(s))));
    if (res.every(r => r.status === 'rejected')) throw res[0].reason;
    return res.flatMap(r => r.status === 'fulfilled' ? r.value.items || [] : []).map(i => norm({ source: 'github', title: i.full_name, repo: i.full_name, url: i.html_url, description: i.description || '', stars: i.stargazers_count, updated: i.pushed_at, installable: true }));
  },
  async npm(q) {
    const d = await get('https://registry.npmjs.org/-/v1/search?size=15&text=' + encodeURIComponent(`keywords:claude-code-plugin ${q}`.trim()));
    return (d.objects || []).map(o => o.package).filter(Boolean).map(p => {
      const repo = ghRepoOf(p.links && p.links.repository && p.links.repository.replace(/^git\+/, ''));
      return norm({ source: 'npm', title: p.name, repo, url: (p.links && p.links.npm) || '', description: p.description || '', updated: p.date, installable: !!repo });
    });
  },
  async hn(q) {
    const d = await get('https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=20&query=' + encodeURIComponent(`${q} claude plugin`.trim()));
    return (d.hits || []).map(h => { const repo = ghRepoOf(h.url); return repo && norm({ source: 'hn', title: repo, repo, url: h.url, description: h.title || '', stars: h.points || 0, updated: h.created_at, installable: true, via: 'Hacker News' }); }).filter(Boolean);
  },
  // Reddit: pencarian publik tanpa key. Hanya post yang memuat tautan repo GitHub. Reddit sering memblokir IP datacenter, jadi bisa gagal (ditangani).
  async reddit(q) {
    const d = await get('https://www.reddit.com/search.json?limit=25&sort=relevance&raw_json=1&q=' + encodeURIComponent(`${q} claude plugin github`.trim()));
    return ((d.data && d.data.children) || []).map(c => c.data).filter(Boolean).map(h => {
      const m = ((h.url || '') + ' ' + (h.selftext || '')).match(/https?:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+/), repo = m && ghRepoOf(m[0]);
      return repo && norm({ source: 'reddit', title: repo, repo, url: 'https://www.reddit.com' + h.permalink, description: h.title || '', stars: h.score || 0, updated: h.created_utc ? new Date(h.created_utc * 1000).toISOString() : '', installable: true, via: 'r/' + h.subreddit });
    }).filter(Boolean);
  },
  // Web & sosial media (Reddit, X, dev.to, YouTube) lewat Brave Search API. Aktif bila BRAVE_API_KEY diisi.
  async web(q) {
    const key = process.env.BRAVE_API_KEY; if (!key) { const e = new Error('BRAVE_API_KEY belum diisi'); e.disabled = true; throw e; }
    const run = s => get('https://api.search.brave.com/res/v1/web/search?count=15&q=' + encodeURIComponent(s), { 'X-Subscription-Token': key, Accept: 'application/json' });
    const [a, b] = await Promise.allSettled([run(`${q} claude code plugin site:github.com`), run(`${q} claude plugin (site:reddit.com OR site:x.com OR site:dev.to OR site:youtube.com)`)]);
    if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
    return [a, b].flatMap(r => r.status === 'fulfilled' ? (r.value.web && r.value.web.results) || [] : []).map(w => {
      const repo = ghRepoOf(w.url); let host = ''; try { host = new URL(w.url).hostname.replace(/^www\./, ''); } catch { return null; }
      return norm({ source: 'web', title: repo || String(w.title || host).slice(0, 120), repo, url: w.url, description: String(w.description || '').replace(/<[^>]+>/g, '').slice(0, 300), installable: !!repo, via: host });
    }).filter(Boolean);
  }
};
async function search(q, names) {
  const want = names.filter(n => SOURCES[n]), status = {};
  const all = await Promise.all(want.map(async n => {
    try { const r = await SOURCES[n](q); status[n] = { ok: true, count: r.length }; return r; }
    catch (e) { status[n] = e.disabled ? { ok: false, disabled: true, error: e.message } : { ok: false, error: e.status === 403 || e.status === 429 ? 'Batas permintaan tercapai, coba lagi nanti' : 'Gagal dimuat' }; return []; }
  }));
  const seen = new Set(), results = [];
  for (const it of all.flat()) {
    const key = it.repo ? it.repo.toLowerCase() : it.url; if (!key || seen.has(key)) continue; seen.add(key);
    const lo = q.toLowerCase(), hit = !lo || (it.title + ' ' + it.description).toLowerCase().includes(lo.split(/\s+/)[0]);
    if (hit || it.source !== 'hn' && it.source !== 'reddit') results.push(it);
  }
  results.sort((a, b) => (b.installable - a.installable) || (b.stars - a.stars));
  return { results: results.slice(0, 60), status };
}
module.exports = { resolve, search, SOURCES };

// Searchable skill catalog. Imported bundles take precedence over remote fallback entries.
const { SKILLS } = require('../lib/skills');
const catalog = require('../skills/catalog.json');

function repoFromSource(source) {
  const m = String(source || '').match(/^https?:\\/\\/github\\.com\\/([^/]+\\/[^/]+)/i);
  return m ? m[1].replace(/\\.git$/i, '') : '';
}
function urlFromSource(source) {
  return /^https?:\\/\\/github\\.com\\//i.test(String(source || '')) ? String(source) : '';
}

module.exports = (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const q = String(req.query && req.query.q || '').trim().toLowerCase().slice(0, 100);
  const builtIn = SKILLS.map(({ id, name, description, source }) => {
    const url = urlFromSource(source);
    return {
      id, name: name || id,
      description: description && description.length > 4 ? description : 'Skill yang sudah diimpor ke Slate',
      source: source || 'bundled', repo: repoFromSource(source) || 'Bundled in Slate',
      url: url || undefined, kind: 'bundled'
    };
  });
  const importedUrls = new Set(builtIn.map(s => s.url).filter(Boolean));
  const external = catalog.skills.filter(s => !importedUrls.has('https://github.com/' + s.repo + '/blob/' + s.branch + '/' + s.path))
    .map(({ id, name, repo, path, description }) => ({
      id, name, repo, path, description, source: 'github', kind: 'github',
      url: 'https://github.com/' + repo + '/blob/main/' + path
    }));
  const all = [...builtIn, ...external];
  const items = q ? all.filter(s => [s.name, s.description, s.repo, s.path, s.source].join(' ').toLowerCase().includes(q)) : all;
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).json({
    total: all.length, count: items.length,
    repositories: catalog.repositories,
    bundledCount: builtIn.length, externalCount: external.length,
    skills: items.slice(0, 1000)
  });
};

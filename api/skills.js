// Skill catalog metadata. Skill content is only loaded by /api/chat when explicitly enabled.
const { SKILLS } = require('../lib/skills');
const catalog = require('../skills/catalog.json');

module.exports = (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const q = String(req.query && req.query.q || '').trim().toLowerCase().slice(0, 100);
  const builtIn = SKILLS.map(({ id, name, description, source }) => ({
    id, name: name || id, description: description || 'Skill bawaan Slate', source: source || 'bundled',
    repo: 'bintang657/slt', kind: 'bundled'
  }));
  const external = catalog.skills.map(({ id, name, repo, path, description }) => ({
    id, name, repo, path, description, source: 'github', kind: 'github',
    url: 'https://github.com/' + repo + '/blob/main/' + path
  }));
  const all = [...builtIn, ...external];
  const items = q ? all.filter(s => [s.name, s.description, s.repo, s.path].join(' ').toLowerCase().includes(q)) : all;
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).json({
    total: all.length, count: items.length,
    repositories: catalog.repositories,
    bundledCount: builtIn.length, externalCount: external.length,
    skills: items.slice(0, 1000)
  });
};

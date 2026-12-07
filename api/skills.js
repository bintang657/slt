// Public metadata endpoint for the installed skill catalog.
const { SKILLS } = require('../lib/skills');
module.exports = (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const q = String(req.query && req.query.q || '').trim().toLowerCase().slice(0, 100);
  const items = q
    ? SKILLS.filter(s => (s.name + ' ' + s.description + ' ' + s.repo).toLowerCase().includes(q))
    : SKILLS;
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return res.status(200).json({
    total: SKILLS.length,
    count: items.length,
    skills: items.slice(0, 100).map(({ id, name, description, source, repo }) => ({ id, name, description, source, repo }))
  });
};

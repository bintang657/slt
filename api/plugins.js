// GET /api/plugins?q=...&sources=github,npm,hn,web          -> cari plugin
// GET /api/plugins?action=resolve&ref=owner/repo[&path=dir]  -> baca plugin (atau daftar marketplace) dari GitHub
// Server hanya membaca & menormalkan teks; tidak ada kode plugin yang dijalankan.
const S = require('../lib/plugin-sources');
const P = require('../lib/plugins');
const hits = new Map();
function limited(req) {
  const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket && req.socket.remoteAddress || '?').trim(), now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h);
  if (hits.size > 2000) for (const [k, v] of hits) if (!v.some(t => now - t < 60000)) hits.delete(k);
  return h.length > 30;
}
module.exports = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  if (limited(req)) return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' });
  const q = req.query || {};
  try {
    if (q.action === 'resolve') {
      const raw = String(q.ref || '').slice(0, 300), sub = String(q.path || '').slice(0, 200);
      const ref = P.parseRef(raw); if (!ref) return res.status(400).json({ error: 'Referensi tidak valid. Pakai owner/repo atau URL github.com.' });
      if (sub && !ref.path) { if (sub.split('/').some(x => x === '..') || !/^[\w.\-\/ ]+$/.test(sub)) return res.status(400).json({ error: 'Path tidak valid.' }); ref.path = sub.replace(/^\.?\//, '').replace(/\/+$/, ''); }
      if (q.branch && /^[A-Za-z0-9._-]{1,100}$/.test(String(q.branch))) ref.ref = String(q.branch);
      const out = await S.resolve(ref);
      res.setHeader('Cache-Control', 'public, max-age=120');
      return res.status(200).json(out);
    }
    const text = String(q.q || '').trim().slice(0, 80);
    const names = String(q.sources || 'github,npm,hn,reddit,web').split(',').map(s => s.trim()).filter(Boolean).slice(0, 5);
    const out = await S.search(text, names);
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    return res.status(200).json(Object.assign({ q: text }, out));
  } catch (e) {
    const code = e.status === 404 ? 404 : e.status === 403 || e.status === 429 ? 429 : e.status === 400 ? 400 : 502;
    return res.status(code).json({ error: code === 404 ? 'Repository tidak ditemukan atau privat.' : code === 429 ? 'Batas permintaan GitHub tercapai. Coba lagi nanti.' : code === 400 ? e.message : 'Gagal membaca sumber plugin.' });
  }
};

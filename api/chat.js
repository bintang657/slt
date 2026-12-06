// Vercel Serverless Function: kunci API hanya ada di server (Environment Variable).
const { BASE, pick } = require('../lib/skills'); // skill per mode + deteksi otomatis di mode Chat
const STYLES = { Singkat: 'Jawab sangat ringkas.', Detail: 'Jawab detail dan menyeluruh.', Santai: 'Jawab dengan gaya santai dan akrab.' };
const hits = new Map(); // pembatas sederhana per IP (per instance server)

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: 'GROQ_API_KEY belum diatur di Vercel' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi sebentar' });
  arr.push(now); hits.set(ip, arr);

  const b = req.body || {};
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-20)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!msgs.length) return res.status(400).json({ error: 'Pesan kosong' });

  const today = new Date().toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' });
  const lastUser = [...msgs].reverse().find(m => m.role === 'user');
  const prevUsers = msgs.filter(m => m.role === 'user').slice(0, -1).slice(-3).map(m => m.content.slice(0, 1500));
  const skill = pick(b.mode, lastUser && lastUser.content, prevUsers);
  const system = `${BASE}\nHari ini ${today}.\n\n${skill.text}${STYLES[b.style] ? '\n\nGaya jawab: ' + STYLES[b.style] : ''}`;

  try {
    const call = extra => fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(Object.assign({ model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b', max_tokens: skill.max || (skill.effort === 'high' ? 6000 : 4000), stream: true, temperature: skill.temp, messages: [{ role: 'system', content: system }, ...msgs] }, extra))
    });
    // reasoning_effort: berpikir lebih dalam untuk kode/matematika. Jika model tidak mendukung, ulangi tanpa parameter itu.
    let r = await call({ reasoning_effort: skill.effort });
    if (r.status === 400) r = await call({});
    if (!r.ok) return res.status(502).json({ error: 'Layanan AI menolak permintaan (' + r.status + ')' });
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Slate-Skill', skill.id);
    for await (const chunk of r.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: 'Gagal menghubungi layanan AI' }); else res.end();
  }
};

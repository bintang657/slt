// Vercel Serverless Function: kunci API hanya ada di server (Environment Variable).
const L = require('./_lib');
const MODES = {
  chat: 'Kamu asisten umum yang ramah dan jelas.',
  tulis: 'Kamu membantu menulis dan menyunting teks agar rapi dan enak dibaca.',
  ringkas: 'Kamu meringkas teks menjadi poin-poin inti yang singkat dan akurat.',
  terjemah: 'Kamu penerjemah. Jika teks bukan bahasa Indonesia, terjemahkan ke Indonesia; jika sudah Indonesia, terjemahkan ke Inggris. Beri hasil terjemahan saja.',
  kode: 'Kamu asisten pemrograman. Beri kode yang benar dalam blok kode dan penjelasan singkat.',
  ide: 'Kamu membantu brainstorming: beri banyak ide beragam dan konkret.',
  belajar: 'Kamu tutor sabar: jelaskan bertahap dengan contoh sederhana.',
  konten: 'Kamu pembuat konten media sosial: caption, hook, dan hashtag yang menarik.',
  matematika: 'Kamu menyelesaikan soal hitungan langkah demi langkah dan menyebutkan hasil akhir dengan jelas.',
  surat: 'Kamu menulis surat dan email yang sopan dan sesuai konteks (formal atau santai).',
  gambar: 'Kamu belum bisa membuat gambar langsung. Bantu menulis prompt gambar yang detail (bahasa Inggris) yang bisa dipakai di generator gambar.'
};
const STYLES = { Singkat: 'Jawab sangat ringkas.', Detail: 'Jawab detail dan menyeluruh.', Santai: 'Jawab dengan gaya santai dan akrab.' };
const hits = new Map(); // pembatas sederhana per akun (per instance server)

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: 'GROQ_API_KEY belum diatur di Vercel' });

  let user;
  try { user = await L.currentUser(req); } catch (e) { return res.status(500).json({ error: /belum diatur/.test(e.message) ? e.message : 'Terjadi kesalahan server' }); }
  if (!user) return res.status(401).json({ error: 'Silakan masuk dulu' });
  const now = Date.now(), arr = (hits.get(user.id) || []).filter(t => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi sebentar' });
  arr.push(now); hits.set(user.id, arr);

  const b = req.body || {};
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-20)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!msgs.length) return res.status(400).json({ error: 'Pesan kosong' });

  const today = new Date().toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' });
  const system = `Kamu Slate, asisten AI. Jawab dalam bahasa yang dipakai pengguna. Hari ini ${today}. Gunakan markdown seperlunya. ${MODES[b.mode] || MODES.chat} ${STYLES[b.style] || ''}`;

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b', max_tokens: 3000, stream: true, messages: [{ role: 'system', content: system }, ...msgs] })
    });
    if (!r.ok) return res.status(502).json({ error: 'Layanan AI menolak permintaan (' + r.status + ')' });
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    for await (const chunk of r.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: 'Gagal menghubungi layanan AI' }); else res.end();
  }
};

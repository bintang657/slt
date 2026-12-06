// Vercel Serverless Function: mengubah permintaan gambar pengguna (bahasa apa pun) menjadi prompt bahasa Inggris
// yang matang untuk model gambar, plus rasio gambar. Cepat (tanpa streaming); gambarnya dibuat langsung oleh browser.
const hits = new Map();
const SYSTEM = `Kamu penulis prompt untuk model gambar FLUX.
Ubah permintaan pengguna menjadi SATU prompt bahasa Inggris yang kaya dan konkret (40-90 kata): subjek utama, aksi/pose, latar, gaya atau medium (ikuti yang diminta; jika tidak disebut pakai fotorealistis sinematik), pencahayaan, komposisi/sudut kamera, palet warna, suasana.
Aturan:
- Pertahankan semua detail dari pengguna. Jangan menambah objek besar yang tidak diminta.
- Teks yang harus muncul di gambar: tulis persis dalam tanda kutip dan buat pendek; jika tidak diminta, tulis "no text".
- Jangan sebut watermark, merek dagang, karakter berhak cipta, atau orang nyata yang dikenal; pakai deskripsi generik.
- Jika ada PROMPT SEBELUMNYA dan permintaan baru adalah revisi (mis. "ganti warnanya jadi biru", "lebih gelap"), ubah prompt sebelumnya sesuai revisi. Jika topiknya baru, abaikan prompt sebelumnya.
- Jika permintaan berisi konten seksual eksplisit, kekerasan ekstrem, melibatkan anak secara tidak pantas, atau meniru orang nyata untuk merugikan, balas PROMPT: REFUSE.
- RATIO: pilih 1:1 (umum), 16:9 (banner, sampul, wallpaper laptop, lanskap), 9:16 (wallpaper HP, story, vertikal), 4:3, atau 3:4 (poster, potret).
Balas PERSIS dua baris, tanpa tambahan:
RATIO: <rasio>
PROMPT: <prompt bahasa Inggris>`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: 'GROQ_API_KEY belum diatur di Vercel' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi sebentar' });
  arr.push(now); hits.set(ip, arr);

  const b = req.body || {};
  const text = String(b.text || '').trim().slice(0, 1500), prev = String(b.prev || '').trim().slice(0, 900);
  if (!text) return res.status(400).json({ error: 'Deskripsi kosong' });
  const user = (prev ? 'PROMPT SEBELUMNYA: ' + prev + '\n\n' : '') + 'PERMINTAAN: ' + text;
  try {
    const call = extra => fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(Object.assign({ model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b', temperature: 0.7, max_tokens: 1200, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] }, extra))
    });
    let r = await call({ reasoning_effort: 'low' });
    if (r.status === 400) r = await call({});
    if (!r.ok) return res.status(502).json({ error: 'Layanan AI menolak permintaan (' + r.status + ')' });
    const out = (((await r.json()).choices || [])[0] || {}).message;
    const t = (out && out.content) || '';
    const prompt = ((t.match(/PROMPT:\s*([\s\S]+)/i) || [])[1] || '').trim().replace(/^["']|["']$/g, '').slice(0, 900);
    const ratio = ((t.match(/RATIO:\s*(\d+\s*:\s*\d+)/i) || [])[1] || '').replace(/\s/g, '');
    if (!prompt) return res.status(502).json({ error: 'Prompt kosong' });
    res.status(200).json({ prompt, ratio });
  } catch (e) { res.status(500).json({ error: 'Gagal menghubungi layanan AI' }); }
};

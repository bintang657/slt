// Vercel Serverless Function: menerjemahkan permintaan gambar pengguna (bahasa apa pun) menjadi prompt bahasa Inggris
// yang SETIA (tanpa tambahan gaya) untuk model gambar, plus rasio gambar. Cepat (tanpa streaming); gambarnya dibuat langsung oleh browser.
const hits = new Map();
const SYSTEM = `Kamu penerjemah prompt untuk model gambar. Tugas utamamu: HASIL GAMBAR HARUS PERSIS SESUAI PERMINTAAN pengguna, bukan versi "lebih bagus" menurutmu.
Ubah permintaan menjadi SATU prompt bahasa Inggris yang jelas dan literal.
Aturan setia (paling penting):
- Pahami maksud kalimat secara utuh sebelum menerjemahkan (jangan terjemah kata per kata); jika ambigu, pilih tafsiran yang paling wajar.
- Terjemahkan SETIAP detail: subjek, JUMLAH (mis. "tiga kucing" -> "exactly three cats"), warna, ukuran, posisi (kiri/kanan/atas/bawah), pakaian, ekspresi, latar, waktu, gaya, medium, pencahayaan. Jangan ada yang hilang atau diubah.
- JANGAN menambah objek, orang, warna, gaya, atau suasana yang tidak diminta. Jika gaya tidak disebut, jangan menambah gaya apa pun (jangan tulis "clear, detailed image", "cinematic", dll.).
- Urutkan: subjek utama dan jumlahnya lebih dulu, lalu aksi, posisi, latar, gaya. Kalimat pendek dan langsung (20-70 kata). Jika permintaan sudah rinci, pertahankan hampir kata demi kata.
- JANGAN menulis larangan sendiri seperti "no text", "empty background", "no additional objects". Tulis larangan hanya jika pengguna memintanya ("tanpa X").
- Teks yang harus muncul di gambar: salin persis, huruf demi huruf, dalam tanda kutip, mis. a sign that says "KOPI". Jangan menerjemahkan teks tersebut. Jika teks tidak diminta, diam saja soal teks.
- Nama orang nyata terkenal, merek dagang, atau karakter berhak cipta: ganti dengan deskripsi generik.
- Jika ada PROMPT SEBELUMNYA dan permintaan baru adalah revisi (mis. "ganti warnanya jadi biru", "lebih gelap"), ubah HANYA bagian yang direvisi dan pertahankan sisanya persis. Jika topiknya baru, abaikan prompt sebelumnya.
- Jika permintaan berisi konten seksual eksplisit, kekerasan ekstrem, melibatkan anak secara tidak pantas, atau meniru orang nyata untuk merugikan, balas PROMPT: REFUSE.
- RATIO: ikuti yang diminta pengguna; jika tidak disebut pilih 1:1 (umum), 16:9 (banner, sampul, wallpaper laptop, lanskap), 9:16 (wallpaper HP, story, vertikal), 4:3, atau 3:4 (poster, potret).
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
      body: JSON.stringify(Object.assign({ model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b', temperature: 0.2, max_tokens: 1200, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] }, extra))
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

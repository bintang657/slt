// Akun: GET = cek sesi; POST {action: register | login | logout | rename | delete}
const L = require('./_lib');
const authLimit = L.limiter(12, 10 * 60 * 1000);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const pub = u => ({ id: u.id, email: u.email, name: u.name });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const u = await L.currentUser(req);
      return u ? res.json({ user: pub(u) }) : L.fail(res, 401, 'Belum masuk');
    }
    if (req.method !== 'POST') return L.fail(res, 405, 'Metode tidak diizinkan');
    if (!String(req.headers['content-type'] || '').includes('application/json')) return L.fail(res, 415, 'Format tidak didukung');
    const b = req.body || {}, act = b.action;

    if (act === 'register' || act === 'login') {
      if (!authLimit(L.ipOf(req))) return L.fail(res, 429, 'Terlalu banyak percobaan, coba lagi beberapa menit lagi');
      const email = String(b.email || '').trim().toLowerCase(), pass = String(b.password || '');
      if (!EMAIL.test(email)) return L.fail(res, 400, 'Email tidak valid');
      if (act === 'register') {
        const name = String(b.name || '').trim().slice(0, 30) || email.split('@')[0].slice(0, 30);
        if (pass.length < 8 || pass.length > 200) return L.fail(res, 400, 'Kata sandi minimal 8 karakter');
        if ((await L.q('SELECT 1 FROM users WHERE email = $1', [email])).length) return L.fail(res, 409, 'Email sudah terdaftar, silakan masuk');
        let r;
        try { r = await L.q('INSERT INTO users (email, name, pass) VALUES ($1,$2,$3) RETURNING id, email, name', [email, name, L.hashPass(pass)]); }
        catch (e) { return L.fail(res, 409, 'Email sudah terdaftar, silakan masuk'); }
        L.setSession(req, res, r[0].id);
        return res.json({ user: pub(r[0]) });
      }
      const r = await L.q('SELECT id, email, name, pass FROM users WHERE email = $1', [email]);
      const ok = L.checkPass(pass, r[0] ? r[0].pass : L.DUMMY);
      if (!r[0] || !ok) return L.fail(res, 401, 'Email atau kata sandi salah');
      L.setSession(req, res, r[0].id);
      return res.json({ user: pub(r[0]) });
    }

    if (act === 'logout') { L.clearSession(req, res); return res.json({ ok: true }); }

    const u = await L.currentUser(req);
    if (!u) return L.fail(res, 401, 'Belum masuk');

    if (act === 'rename') {
      const name = String(b.name || '').trim().slice(0, 30);
      if (!name) return L.fail(res, 400, 'Nama tidak boleh kosong');
      await L.q('UPDATE users SET name = $1 WHERE id = $2', [name, u.id]);
      return res.json({ user: pub({ ...u, name }) });
    }
    if (act === 'delete') {
      if (!authLimit(L.ipOf(req))) return L.fail(res, 429, 'Terlalu banyak percobaan, coba lagi beberapa menit lagi');
      const r = await L.q('SELECT pass FROM users WHERE id = $1', [u.id]);
      if (!r[0] || !L.checkPass(String(b.password || ''), r[0].pass)) return L.fail(res, 401, 'Kata sandi salah');
      await L.q('DELETE FROM users WHERE id = $1', [u.id]); // riwayat ikut terhapus (CASCADE)
      L.clearSession(req, res);
      return res.json({ ok: true });
    }
    return L.fail(res, 400, 'Aksi tidak dikenal');
  } catch (e) {
    console.error('auth', e);
    return L.fail(res, 500, /belum diatur/.test(e.message) ? e.message : 'Terjadi kesalahan server');
  }
};

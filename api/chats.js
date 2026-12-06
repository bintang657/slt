// Riwayat chat per akun: GET = daftar; PUT {chats:[{id,t,m}]} = simpan/perbarui; DELETE ?id= = hapus
const L = require('./_lib');
const MAX_BYTES = 400000, MAX_BATCH = 30;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const u = await L.currentUser(req);
    if (!u) return L.fail(res, 401, 'Belum masuk');

    if (req.method === 'GET') {
      const r = await L.q('SELECT id::text AS id, title, msgs FROM chats WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 200', [u.id]);
      return res.json({ chats: r.map(x => ({ id: Number(x.id), t: x.title, m: x.msgs })) });
    }
    if (!String(req.headers['content-type'] || '').includes('application/json') && req.method === 'PUT') return L.fail(res, 415, 'Format tidak didukung');

    if (req.method === 'PUT') {
      const list = Array.isArray((req.body || {}).chats) ? req.body.chats.slice(0, MAX_BATCH) : [];
      let saved = 0;
      for (const c of list) {
        const id = Number(c && c.id);
        if (!Number.isSafeInteger(id) || id <= 0 || !Array.isArray(c.m)) continue;
        const m = c.m.filter(x => x && (x.r === 'user' || x.r === 'a') && typeof x.c === 'string').map(x => ({ r: x.r, c: x.c.slice(0, 20000) }));
        const json = JSON.stringify(m);
        if (json.length > MAX_BYTES) continue;
        await L.q(`INSERT INTO chats (user_id, id, title, msgs, updated_at) VALUES ($1,$2,$3,$4::jsonb, now())
          ON CONFLICT (user_id, id) DO UPDATE SET title = EXCLUDED.title, msgs = EXCLUDED.msgs, updated_at = now()`,
          [u.id, id, String(c.t || 'Chat').slice(0, 80), json]);
        saved++;
      }
      return res.json({ saved });
    }
    if (req.method === 'DELETE') {
      const id = Number(req.query && req.query.id);
      if (!Number.isSafeInteger(id)) return L.fail(res, 400, 'ID tidak valid');
      await L.q('DELETE FROM chats WHERE user_id = $1 AND id = $2', [u.id, id]);
      return res.json({ ok: true });
    }
    return L.fail(res, 405, 'Metode tidak diizinkan');
  } catch (e) {
    console.error('chats', e);
    return L.fail(res, 500, /belum diatur/.test(e.message) ? e.message : 'Terjadi kesalahan server');
  }
};

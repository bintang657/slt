// Helper bersama: database (Neon Postgres) + autentikasi (scrypt + token HMAC di cookie httpOnly).
const crypto = require('crypto');

let run = null, ready = null;

function connect() {
  if (run) return run;
  if (process.env.SLATE_TEST_DB) { // hanya untuk pengujian lokal
    const { PGlite } = require('@electric-sql/pglite');
    const db = new PGlite();
    run = async (t, p) => (await db.query(t, p || [])).rows;
    return run;
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum diatur di Vercel');
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(process.env.DATABASE_URL);
  run = (t, p) => sql.query(t, p || []);
  return run;
}

async function q(text, params) {
  const r = connect();
  if (!ready) ready = (async () => {
    await r(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      pass TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await r(`CREATE TABLE IF NOT EXISTS chats (
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id BIGINT NOT NULL,
      title TEXT NOT NULL, msgs JSONB NOT NULL DEFAULT '[]', updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, id))`);
  })().catch(e => { ready = null; throw e; });
  await ready;
  return r(text, params);
}

// ---- kata sandi ----
function hashPass(p) {
  const salt = crypto.randomBytes(16);
  return 's1$' + salt.toString('base64') + '$' + crypto.scryptSync(p, salt, 64).toString('base64');
}
function checkPass(p, stored) {
  const [v, s, h] = String(stored).split('$');
  if (v !== 's1' || !s || !h) return false;
  const a = crypto.scryptSync(p, Buffer.from(s, 'base64'), 64), b = Buffer.from(h, 'base64');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const DUMMY = hashPass('dummy-untuk-menyamakan-waktu');

// ---- sesi ----
const DAYS = 30, COOKIE = 'slate_session';
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error('AUTH_SECRET belum diatur di Vercel (minimal 16 karakter)');
  return s;
}
const b64 = b => Buffer.from(b).toString('base64url');
function sign(uid) {
  const body = b64(JSON.stringify({ u: uid, e: Date.now() + DAYS * 864e5 }));
  return body + '.' + crypto.createHmac('sha256', secret()).update(body).digest('base64url');
}
function verify(tok) {
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig) return null;
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try { const d = JSON.parse(Buffer.from(body, 'base64url').toString()); return d.e > Date.now() ? d.u : null; } catch (e) { return null; }
}
function cookieOf(req) {
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
}
function setSession(req, res, uid) {
  const secure = String(req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(sign(uid))}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${DAYS * 86400}${secure}`);
}
function clearSession(req, res) {
  const secure = String(req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
}
// kembalikan pengguna dari cookie, atau null
async function currentUser(req) {
  const uid = verify(cookieOf(req));
  if (!uid) return null;
  const r = await q('SELECT id, email, name FROM users WHERE id = $1', [uid]);
  return r[0] || null;
}

// pembatas sederhana (per instance server)
function limiter(max, ms) {
  const hits = new Map();
  return key => {
    const now = Date.now(), a = (hits.get(key) || []).filter(t => now - t < ms);
    if (a.length >= max) return false;
    a.push(now); hits.set(key, a);
    if (hits.size > 5000) hits.clear();
    return true;
  };
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
const fail = (res, code, error) => res.status(code).json({ error });

module.exports = { q, hashPass, checkPass, DUMMY, setSession, clearSession, currentUser, limiter, ipOf, fail };

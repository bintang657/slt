// Heartbeat anonim untuk SLT Web-to-App. Tidak menyimpan IP, user-agent, atau data pribadi.
const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const call = async args => {
  const r = await fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000) });
  const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || 'Storage error'); return j.result;
};
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST saja' });
  if (!U || !T) return res.status(503).json({ error: 'Telemetry belum dikonfigurasi' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const id = String((b || {}).sessionId || '');
  if (!/^[a-f0-9]{32}$/.test(id)) return res.status(400).json({ error: 'Sesi tidak valid' });
  try {
    const now = Date.now(), onlineKey = 'slate:telemetry:online', seenKey = 'slate:telemetry:seen:' + id;
    const fresh = await call(['SET', seenKey, '1', 'NX', 'EX', 86400]);
    if (fresh === 'OK') await call(['INCR', 'slate:telemetry:visits']);
    await call(['ZADD', onlineKey, now, id]);
    await call(['ZREMRANGEBYSCORE', onlineKey, '-inf', now - 90000]);
    await call(['EXPIRE', onlineKey, 180]);
    const online = await call(['ZCARD', onlineKey]);
    return res.status(200).json({ ok: true, online });
  } catch {
    return res.status(503).json({ error: 'Heartbeat sementara tidak tersedia' });
  }
};

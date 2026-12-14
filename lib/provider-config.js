// Status provider dibaca dari Redis pada setiap permintaan agar perubahan Manager berlaku tanpa redeploy.
const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = 'slate:providers';
const DEFAULTS = { gemini: true, groq: true };
exports.get = async () => {
  if (!U || !T) return DEFAULTS;
  try {
    const r = await fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' },
      body: JSON.stringify(['GET', KEY]), signal: AbortSignal.timeout(3000) });
    const j = await r.json();
    if (!r.ok || j.error || !j.result) return DEFAULTS;
    const v = JSON.parse(j.result);
    return { gemini: v.gemini !== false, groq: v.groq !== false };
  } catch (_) { return DEFAULTS; }
};

// Vercel Serverless Function: membuat gambar di server (kunci API tidak pernah sampai ke browser).
// Penyedia 1 (utama, gratis, tanpa kartu): Cloudflare Workers AI  -> env CF_ACCOUNT_ID + CF_API_TOKEN
// Penyedia 2 (cadangan, opsional)        : Pollinations           -> env POLLINATIONS_KEY
// Model FLUX sengaja TIDAK dipakai (kurang setia pada prompt) dan otomatis disaring.
const hits = new Map();
const SIZES = new Set(['1024x1024', '1344x768', '768x1344', '1152x864', '864x1152']);
const MAX_BYTES = 4300000; // batas respons Vercel 4,5 MB

// Urutan = prioritas. Phoenix dikenal paling setia pada prompt (dan teks dalam gambar); bila tidak tersedia di akun, lanjut ke berikutnya.
// CATATAN: SDXL base & SDXL lightning sudah DIHENTIKAN Cloudflare (balasan 410), jadi dihapus dari daftar.
// Bila perlu mengganti model tanpa deploy ulang kode, isi env CF_IMG_MODELS (pisahkan dengan koma) di Vercel.
const CF_MODELS = ['@cf/leonardo/phoenix-1.0', '@cf/leonardo/lucid-origin'];
const PL_MODELS = ['qwen/qwen-image', 'tongyi-mai/z-image-turbo'];
// Penyedia 3 (cadangan, gratis, limit per menit): NVIDIA build.nvidia.com -> env NVIDIA_API_KEY. FLUX dibolehkan HANYA di sini.
// FLUX.1-dev di API hosted NVIDIA hanya mendukung 1024x1024 (persegi); FLUX.1-schnell lebih fleksibel ukurannya.
const NV_MODELS = ['black-forest-labs/flux.1-dev', 'black-forest-labs/flux.1-schnell'];
const noFlux = l => l.filter(m => !/flux/i.test(m));
const list = (env, def) => { const l = String(process.env[env] || '').split(',').map(s => s.trim()).filter(Boolean); return noFlux(l.length ? l : def); };

// Cloudflare: balasan bisa berupa biner gambar langsung, atau JSON {result:{image:"base64"}}.
async function viaCloudflare(model, prompt, w, h, seed, sg) {
  const id = process.env.CF_ACCOUNT_ID, tk = process.env.CF_API_TOKEN;
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(id) + '/ai/run/' + model;
  const guide = /leonardo/.test(model) ? 6 : /xl-base/.test(model) ? 7.5 : 0;
  const bodies = [Object.assign({ prompt, width: w, height: h, seed }, guide ? { guidance: guide } : {}), { prompt, width: w, height: h }]; // bila ditolak (400), ulang dengan isian minimal
  let last;
  for (const body of bodies) {
    const r = await fetch(url, { method: 'POST', signal: sg, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const ct = r.headers.get('content-type') || '';
    if (r.ok && /^image\//.test(ct)) return { buf: Buffer.from(await r.arrayBuffer()), type: ct.split(';')[0] };
    if (r.ok) { const j = await r.json().catch(() => null), b64 = j && j.result && (j.result.image || (typeof j.result === 'string' && j.result)); if (b64) return { buf: Buffer.from(b64, 'base64'), type: 'image/jpeg' }; }
    last = r.status; if (r.status !== 400) break;
  }
  const e = new Error('cf ' + last); e.status = last; throw e;
}

async function viaPollinations(model, prompt, w, h, seed, sg) {
  const key = process.env.POLLINATIONS_KEY;
  const u = 'https://gen.pollinations.ai/image/' + encodeURIComponent(prompt) + '?' + new URLSearchParams({ model, width: w, height: h, seed, safe: 'nsfw', nologo: 'true' });
  const r = await fetch(u, { signal: sg, headers: { Authorization: 'Bearer ' + key } });
  const ct = r.headers.get('content-type') || '';
  if (r.ok && /^image\//.test(ct)) return { buf: Buffer.from(await r.arrayBuffer()), type: ct.split(';')[0] };
  const e = new Error('pl ' + r.status); e.status = r.status; throw e;
}

// NVIDIA: balasan JSON {artifacts:[{base64, finishReason, seed}]}.
async function viaNvidia(model, prompt, w, h, seed, sg) {
  const url = 'https://ai.api.nvidia.com/v1/genai/' + model;
  const dev = /flux\.1-dev/.test(model);
  const bodies = dev
    ? [{ prompt, width: 1024, height: 1024, seed, steps: 30 }]
    : [{ prompt, width: w, height: h, seed, steps: 4 }, { prompt, width: 1024, height: 1024, seed, steps: 4 }]; // bila ukuran ditolak (400/422), ulang persegi
  let last;
  for (const body of bodies) {
    const r = await fetch(url, { method: 'POST', signal: sg, headers: { Authorization: 'Bearer ' + process.env.NVIDIA_API_KEY, Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) {
      const j = await r.json().catch(() => null), a = j && j.artifacts && j.artifacts[0];
      if (a && a.base64 && a.finishReason !== 'CONTENT_FILTERED') { const buf = Buffer.from(a.base64, 'base64'); return { buf, type: buf[0] === 0x89 ? 'image/png' : 'image/jpeg' }; }
      last = a && a.finishReason === 'CONTENT_FILTERED' ? 'disaring' : r.status; break;
    }
    last = r.status; if (r.status !== 400 && r.status !== 422) break;
  }
  const e = new Error('nv ' + last); e.status = last; throw e;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= 8) return res.status(429).json({ error: 'Terlalu banyak permintaan gambar, coba lagi sebentar' });
  if (hits.size > 2000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k); // jaga Map tidak membesar tanpa batas
  arr.push(now); hits.set(ip, arr);

  const b = req.body || {};
  const prompt = String(b.prompt || '').trim().slice(0, 1500);
  const size = (+b.w) + 'x' + (+b.h);
  const seed = Number.isInteger(+b.seed) ? Math.abs(+b.seed) % 2147483647 : Math.floor(Math.random() * 1e9);
  if (!prompt) return res.status(400).json({ error: 'Prompt kosong' });
  if (!SIZES.has(size)) return res.status(400).json({ error: 'Ukuran tidak didukung' });
  const [w, h] = size.split('x').map(Number);

  // Urutan: NVIDIA (utama bila NVIDIA_API_KEY ada, cukup 1 kunci ini saja) -> Cloudflare -> Pollinations (cadangan, opsional).
  const plan = [], NV_CAP = Number(process.env.NV_TIMEOUT_MS) || 25000; // batas waktu per model NVIDIA agar model berikutnya sempat dicoba
  if (process.env.NVIDIA_API_KEY) {
    const nv = String(process.env.NV_IMG_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
    (nv.length ? nv : NV_MODELS).forEach(m => plan.push(['nv', m, viaNvidia, NV_CAP]));
  }
  if (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) list('CF_IMG_MODELS', CF_MODELS).forEach(m => plan.push(['cf', m, viaCloudflare, 45000]));
  if (process.env.POLLINATIONS_KEY) list('IMG_MODELS', PL_MODELS).forEach(m => plan.push(['pl', m, viaPollinations, 45000]));
  if (!plan.length) return res.status(500).json({ error: 'Belum ada kunci gambar di Vercel. Isi NVIDIA_API_KEY (build.nvidia.com, gratis).' });

  let msg = 'Layanan gambar tidak merespons', code = 502, authBad = new Set();
  const tried = []; // catatan tiap percobaan, supaya kegagalan model awal tidak tertutup oleh model terakhir
  const t0 = Date.now(), LIMIT = Number(process.env.IMG_DEADLINE_MS) || 55000; // harus di bawah maxDuration (60 dtk) di vercel.json
  for (const [prov, model, fn, cap] of plan) {
    if (authBad.has(prov)) continue;
    const left = LIMIT - (Date.now() - t0);
    if (left < 8000) break; // sisa waktu terlalu sedikit untuk model berikutnya; balas rapi sebelum fungsi dimatikan Vercel
    const ta = Date.now(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.min(cap, left));
    try {
      const out = await fn(model, prompt, w, h, seed, ac.signal);
      if (out.buf.length > MAX_BYTES) { msg = 'Gambar terlalu besar'; tried.push(model + ':terlalu-besar'); continue; }
      res.setHeader('Content-Type', out.type); res.setHeader('X-Image-Model', model); res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(out.buf);
    } catch (e) {
      const s = e.status;
      tried.push(model + ':' + (e.name === 'AbortError' ? 'timeout' : (s || 'error' + (e.cause && e.cause.code ? '-' + e.cause.code : ''))) + '(' + Math.round((Date.now() - ta) / 1000) + 'dtk)'); // + lama percobaan, untuk diagnosa
      if (e.name === 'AbortError') { msg = 'Pembuatan gambar terlalu lama, coba lagi'; code = 504; }
      else if (s === 401) { authBad.add(prov); msg = (prov === 'cf' ? 'CF_API_TOKEN' : prov === 'nv' ? 'NVIDIA_API_KEY' : 'POLLINATIONS_KEY') + ' ditolak. Periksa kunci di Vercel'; code = 500; }
      else if (s === 429) { msg = 'Batas permintaan penyedia gambar tercapai (jatah harian atau per menit), coba lagi nanti'; code = 429; }
      else if (s === 402 || s === 403) { msg = 'Jatah gratis habis atau model ini berbayar'; code = 402; } // coba model berikutnya
      else if (s === 404 || s === 410) { msg = 'Model gambar sudah dihentikan penyedia (' + s + '). Perbarui daftar model (env CF_IMG_MODELS)'; code = 502; } // model hilang: lanjut ke model berikutnya
      else { msg = 'Server gambar menolak (' + (s || 'error') + ')'; code = 502; }
    } finally { clearTimeout(tm); }
  }
  console.error('[image] semua model gagal:', tried.join(', '));
  res.status(code).json({ error: msg, tried });
};

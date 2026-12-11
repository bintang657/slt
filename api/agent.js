// Vercel Serverless Function: Slate Agent — loop agentic multi-step khusus code.
// Klien mengirim tugas + file workspace (dari Code Editor). Server menjalankan loop
// tool-calling Groq terhadap salinan workspace, lalu mengembalikan perubahan file
// lewat SSE agar klien bisa menerapkannya ke Editor. Kunci API hanya di server.
const A = require('../lib/agent');
const { BASE } = require('../lib/base');

const hits = new Map(); // pembatas sederhana per IP (per instance server)
const MAX_STEPS = Math.max(4, Math.min(60, Number(process.env.AGENT_MAX_STEPS) || 32));
// Hindari meminta jatah output berlebihan pada setiap langkah tool-call (Groq
// menghitung max_tokens dalam batas TPM). Bisa dinaikkan melalui env, tetap dibatasi.
const MAX_TOKENS = Math.max(512, Math.min(8192, Number(process.env.AGENT_MAX_TOKENS) || 6000));

const sse = (res, obj) => res.write('data: ' + JSON.stringify(obj) + '\n\n');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const _mt = (await require('../lib/store').get()).maint;
  if (_mt && _mt.mode === 'on') return res.status(503).json({ error: 'Sedang maintenance. ' + (_mt.msg || 'Coba lagi nanti.') });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: 'GROQ_API_KEY belum diatur di Vercel' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Batas laju Slate tercapai. Coba lagi sebentar.' });
  if (hits.size > 2000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k);
  arr.push(now); hits.set(ip, arr);

  const b = req.body || {};
  const task = String(b.task || '').trim().slice(0, 30000);
  if (!task) return res.status(400).json({ error: 'Tugas kosong' });
  const ws = A.snapshot(A.createWorkspace(b.files));
  const fileList = A.listFiles(ws);

  const model = process.env.GROQ_AGENT_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
  const fallbackModel = model !== 'openai/gpt-oss-20b' ? 'openai/gpt-oss-20b' : null;

  const up = new AbortController();
  res.on('close', () => up.abort());

  let tokenBudget = MAX_TOKENS;
  const callGroq = async (messages, useTools, mdl) => fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', signal: up.signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify(Object.assign({
      model: mdl, temperature: 0.1, max_tokens: tokenBudget,
      messages
    }, useTools ? { tools: A.TOOLS, tool_choice: 'auto', reasoning_effort: 'high' } : {}))
  });

  // Mulai SSE (header dikirim setelah validasi, sebelum loop)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Slate-Agent', '1');
  sse(res, { type: 'start', task: task.slice(0, 200), files: fileList.length, model, warnings: ws.warnings });

  const messages = [
    { role: 'system', content: BASE + '\n\n' + A.AGENT_SYSTEM },
    { role: 'user', content: 'Tugas: ' + task + '\n\n' + (fileList.length
      ? 'Workspace berisi ' + fileList.length + ' file: ' + fileList.map(f => f.path).join(', ') + '. Baca file yang relevan sebelum mengedit.'
      : 'Workspace masih kosong. Buat file dan struktur proyek yang dibutuhkan dari awal. Pilih bahasa/jenis file dari permintaan pengguna; untuk UI web gunakan HTML, CSS, dan JavaScript agar bisa langsung dipratinjau di Code Editor.') + '\nMulai dengan memanggil plan, lalu jelajahi workspace dengan list_files/read_file sebelum mengubah apa pun.' }
  ];

  let useTools = true, finished = false, finalText = '', steps = 0, finishSummary = '';
  try {
    for (let step = 0; step < MAX_STEPS && !finished; step++) {
      steps = step + 1;
      let r = await callGroq(messages, useTools, model);
      // Model tidak mendukung tool calling / reasoning_effort: turunkan fitur lalu ulangi.
      if (!r.ok && useTools && (r.status === 400 || r.status === 404 || r.status === 422)) {
        useTools = false;
        messages[0] = { role: 'system', content: BASE + '\n\n' + A.AGENT_SYSTEM + A.FALLBACK_INSTRUCTION };
        r = await callGroq(messages, false, model);
      }
      if (!r.ok && fallbackModel && (r.status === 404 || r.status === 400)) {
        r = await callGroq(messages, useTools, fallbackModel);
      }
      // Bila Groq menolak karena batas token/TPM, turunkan max_tokens otomatis
      // dan ulangi beberapa kali. Batas rate request (RPM) tidak di-retry membabi-buta.
      let errData = null, tokenRetries = 0;
      while (!r.ok && r.status === 429) {
        errData = await readError(r);
        const detail = errorMessage(errData).toLowerCase();
        const tokenLimited = /tokens?\s*(?:per\s*minute|\/\s*min|tpm)|requested\s+\d+\s+tokens?|token.{0,30}(?:limit|rate)/i.test(detail);
        if (!tokenLimited || tokenRetries >= 3 || tokenBudget <= 512) break;
        const nextBudget = Math.max(512, Math.floor(tokenBudget * 0.6));
        if (nextBudget >= tokenBudget) break;
        tokenBudget = nextBudget; tokenRetries++;
        sse(res, { type: 'status', message: 'Menyesuaikan batas token (' + tokenBudget + ') dan mencoba lagi…' });
        r = await callGroq(messages, useTools, model);
      }
      if (!r.ok) {
        if (!errData) errData = await readError(r);
        const d = errorMessage(errData);
        const em = r.status === 429
          ? (/tokens?\s*(?:per\s*minute|\/\s*min|tpm)|requested\s+\d+\s+tokens?|token.{0,30}(?:limit|rate)/i.test(d)
            ? 'Batas laju Slate (token) tercapai setelah penyesuaian otomatis. Kurangi ukuran workspace atau coba lagi sebentar.'
            : 'Batas laju Slate tercapai. Coba lagi sebentar.' + retryHint(r))
          : 'Layanan AI menolak permintaan (' + r.status + ')' + (d ? ': ' + d.slice(0, 140) : '');
        sse(res, { type: 'error', message: em });
        return res.end();
      }
      const data = await r.json();
      const msg = (data.choices && data.choices[0] && data.choices[0].message) || {};
      const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

      if (useTools && toolCalls.length) {
        messages.push({ role: 'assistant', content: msg.content || null, tool_calls: toolCalls });
        for (const tc of toolCalls) {
          const name = tc.function && tc.function.name;
          let args = {};
          try { args = JSON.parse((tc.function && tc.function.arguments) || '{}'); } catch (e) { args = {}; }
          sse(res, { type: 'step', step: steps, tool: name, args: safeArgs(name, args) });
          const out = A.executeTool(ws, name, args);
          if (out.fileChange) sse(res, { type: 'file', path: out.fileChange.path, action: out.fileChange.action, content: out.fileChange.action === 'delete' ? null : ws.files[out.fileChange.path] });
          sse(res, { type: 'result', step: steps, tool: name, ok: out.ok, summary: out.summary });
          messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(out.result).slice(0, 30000) });
          if (out.finished) { finished = true; finishSummary = (out.result && out.result.summary) || ''; }
        }
        continue;
      }

      // Tanpa tool calling: coba fallback ReAct (aksi JSON di teks).
      const content = typeof msg.content === 'string' ? msg.content : '';
      const act = !useTools ? A.parseActionFallback(content) : null;
      if (act) {
        sse(res, { type: 'step', step: steps, tool: act.tool, args: safeArgs(act.tool, act.args) });
        const out = A.executeTool(ws, act.tool, act.args);
        if (out.fileChange) sse(res, { type: 'file', path: out.fileChange.path, action: out.fileChange.action, content: out.fileChange.action === 'delete' ? null : ws.files[out.fileChange.path] });
        sse(res, { type: 'result', step: steps, tool: act.tool, ok: out.ok, summary: out.summary });
        messages.push({ role: 'assistant', content: content.slice(0, 4000) });
        messages.push({ role: 'user', content: 'Hasil ' + act.tool + ': ' + JSON.stringify(out.result).slice(0, 30000) + '\nLanjutkan dengan aksi berikutnya, atau panggil finish bila selesai.' });
        if (out.finished) { finished = true; finishSummary = (out.result && out.result.summary) || ''; }
        continue;
      }

      finalText = content;
      finished = true;
    }
    if (!finished && !finalText) finalText = 'Agent berhenti setelah ' + MAX_STEPS + ' langkah. Perubahan yang sudah dibuat tetap bisa diterapkan.';

    // Jawaban akhir: kirim sebagai token agar UI bisa mengetiknya.
    const answer = (finishSummary ? finishSummary + '\n\n' : '') + finalText;
    if (answer.trim()) {
      const chunks = answer.match(/[\s\S]{1,120}/g) || [answer];
      for (const c of chunks) { sse(res, { type: 'token', text: c }); }
    }
    sse(res, { type: 'done', steps, changes: A.changesForClient(ws), plan: ws.plan, files: A.listFiles(ws) });
    res.end();
  } catch (e) {
    if (e && e.name === 'AbortError') { try { res.end(); } catch (_) {} return; }
    if (!res.headersSent) return res.status(500).json({ error: 'Gagal menghubungi layanan AI' });
    try { sse(res, { type: 'error', message: 'Agent terputus: ' + String((e && e.message) || e).slice(0, 160) }); res.end(); } catch (_) {}
  }
};

async function readError(r) {
  try { return await r.json(); } catch (_) { return {}; }
}
function errorMessage(data) {
  const e = data && data.error;
  return typeof e === 'string' ? e : e && typeof e.message === 'string' ? e.message : '';
}
function retryHint(r) {
  const after = r && r.headers && r.headers.get && r.headers.get('retry-after');
  return after ? ' Tunggu ' + after + ' detik sebelum mencoba kembali.' : '';
}

// Sembunyikan isi file dari log langkah (hanya tampilkan ringkasan).
function safeArgs(name, args) {
  if (!args || typeof args !== 'object') return {};
  const o = {};
  if (args.path) o.path = String(args.path).slice(0, 120);
  if (args.pattern) o.pattern = String(args.pattern).slice(0, 80);
  if (args.path_prefix) o.path_prefix = String(args.path_prefix).slice(0, 80);
  if (Array.isArray(args.steps)) o.steps = args.steps.map(s => String(s).slice(0, 80)).slice(0, 10);
  if (args.summary) o.summary = String(args.summary).slice(0, 160);
  if (name === 'write_file' && typeof args.content === 'string') o.chars = args.content.length;
  if (name === 'edit_file') { o.old_chars = String(args.old_text || '').length; o.new_chars = String(args.new_text || '').length; }
  return o;
}

'use strict';
const assert = require('node:assert/strict');

// Uji penurunan max_tokens otomatis saat limit token Groq (TPM) tercapai.
process.env.GROQ_API_KEY = 'test-key';
process.env.AGENT_MAX_TOKENS = '4000';
require.cache[require.resolve('../lib/store')] = {
  id: require.resolve('../lib/store'), filename: require.resolve('../lib/store'), loaded: true,
  exports: { get: async () => ({ maint: null }) }
};
const handler = require('../api/agent');
const sequence = [
  { ok: true, message: { tool_calls: [{ id: 'plan-1', function: { name: 'plan', arguments: '{"steps":["Baca file","Ubah kode"]}' } }] } },
  { ok: false, status: 429, error: { message: 'Rate limit reached on tokens per minute (TPM): Limit 10000, Used 8000, Requested 4000' } },
  { ok: true, message: { tool_calls: [{ id: 'list-1', function: { name: 'list_files', arguments: '{}' } }] } },
  { ok: true, message: { tool_calls: [{ id: 'finish-1', function: { name: 'finish', arguments: '{"summary":"Selesai"}' } }] } }
];
const budgets = [];
global.fetch = async (_url, options) => {
  const body = JSON.parse(options.body);
  budgets.push(body.max_tokens);
  const item = sequence.shift();
  assert.ok(item, 'tidak ada panggilan Groq tambahan');
  return {
    ok: item.ok,
    status: item.status || 200,
    headers: { get: () => null },
    json: async () => item.ok ? { choices: [{ message: item.message }] } : { error: item.error }
  };
};

(async () => {
  const chunks = [];
  const req = {
    method: 'POST', headers: { 'x-forwarded-for': '203.0.113.71' },
    body: { task: 'Perbaiki kode', files: { 'index.html': '<h1>Halo</h1>' } }
  };
  const res = {
    headersSent: false,
    setHeader() {}, on() {}, write(chunk) { chunks.push(chunk); }, end() {},
    status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; }
  };
  await handler(req, res);
  assert.deepEqual(budgets, [4000, 4000, 2400, 2400], 'token budget mengecil setelah TPM 429');
  const events = chunks.map(x => x.trim()).filter(x => x.startsWith('data:')).map(x => JSON.parse(x.slice(5).trim()));
  assert.ok(events.some(e => e.type === 'status' && e.message.includes('2400')), 'status penyesuaian dikirim');
  assert.ok(events.some(e => e.type === 'done'), 'agent lanjut dan selesai setelah retry');
  assert.ok(!events.some(e => e.type === 'error'), 'tidak ada error akhir');

  // Batas permintaan juga harus ditampilkan sebagai batas laju Slate, bukan nama provider.
  global.fetch = async () => ({
    ok: false, status: 429, headers: { get: () => null },
    json: async () => ({ error: { message: 'Rate limit reached for requests per minute (RPM)' } })
  });
  const secondChunks = [];
  const secondRes = { setHeader() {}, on() {}, write(chunk) { secondChunks.push(chunk); }, end() {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ ...req, headers: { 'x-forwarded-for': '203.0.113.72' } }, secondRes);
  const secondEvents = secondChunks.map(x => x.trim()).filter(x => x.startsWith('data:')).map(x => JSON.parse(x.slice(5).trim()));
  const rateError = secondEvents.find(e => e.type === 'error');
  assert.ok(rateError && rateError.message.includes('Batas laju Slate'), 'rate limit ditampilkan sebagai batas laju Slate');
  assert.ok(!rateError.message.includes('Groq'), 'provider tidak muncul di pesan rate limit');

  // Uji rate limit milik Slate (8 request/menit) pada response HTTP JSON.
  const localReq = { ...req, body: { task: '', files: {} } };
  const jsonRes = () => ({ setHeader() {}, on() {}, write() {}, end() {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
  for (let i = 0; i < 7; i++) await handler(localReq, jsonRes()); // total 8 termasuk request pertama di atas
  const limitedRes = jsonRes();
  await handler(localReq, limitedRes);
  assert.equal(limitedRes.statusCode, 429);
  assert.ok(limitedRes.body.error.includes('Batas laju Slate'), 'rate limit lokal memakai label Slate');
  console.log('Slate agent API token retry tests passed');
})().catch(e => { console.error(e); process.exitCode = 1; });

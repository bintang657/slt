const vm = require('vm'), fs = require('fs'), assert = require('assert');
const stub = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? stub() : stub(), apply: () => stub(), set: () => true });
const store = { 'slate:plugins:v1': JSON.stringify([{ id: 'o-demo', name: 'Demo', enabled: true, source: { repo: 'o/demo', path: '' }, items: [
  { type: 'command', name: 'review', description: '', content: 'Tinjau $ARGUMENTS dengan teliti.' },
  { type: 'skill', name: 'postgres-tuning', description: 'Optimasi query database postgres', content: 'Gunakan EXPLAIN ANALYZE.' }] },
  { id: 'off', name: 'Off', enabled: false, source: { repo: 'x/y', path: '' }, items: [{ type: 'command', name: 'secret', description: '', content: 'x' }] }]) };
const win = { addEventListener() {} };
const ctx = { window: win, document: { createElement: stub, querySelector: stub, querySelectorAll: () => [], body: stub(), head: stub() }, localStorage: { getItem: k => store[k] || null, setItem() {} }, addEventListener() {}, setTimeout, clearTimeout, console, Date, Promise };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../plugins.js', 'utf8'), ctx);
const PLG = ctx.PLG;
let r = PLG.pack('/review src/app.js sekarang');
assert.equal(r.type, 'command'); assert.equal(r.explicit, true); assert.equal(r.content, 'Tinjau src/app.js sekarang dengan teliti.');
assert.equal(PLG.pack('/demo:review x').name, 'review');
assert.equal(PLG.pack('/secret'), null, 'plugin OFF tidak dipakai');
r = PLG.pack('tolong optimasi query postgres yang lambat'); assert.ok(r && r.name === 'postgres-tuning' && !r.explicit);
assert.equal(PLG.pack('halo apa kabar'), null);
console.log('client pack ok');

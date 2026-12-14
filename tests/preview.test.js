'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { parse, build, safeName } = require('../lib/preview-core');

const files = parse('Ringkasan\n[[FILE: index.html]]\n<!doctype html><html><head><link rel="stylesheet" href="style.css"></head><body><h1>Halo</h1><script src="app.js"></script></body></html>\n[[/FILE]]\n[[FILE: style.css]]\nbody { color: white }\n[[/FILE]]\n[[FILE: app.js]]\ndocument.body.dataset.ready = "yes";\n[[/FILE]]\n[[FILE: helper.js]]\nwindow.helperReady = true;\n[[/FILE]]');
assert.equal(files['index.html'].includes('<h1>Halo</h1>'), true);
const page = build(files);
assert.equal(page.runnable, true);
assert.match(page.html, /<style>body \{ color: white \}<\/style>/);
assert.match(page.html, /document\.body\.dataset\.ready/);
assert.match(page.html, /document\.body\.dataset\.ready = "yes";<\/script>/);
assert.ok(page.html.indexOf('window.helperReady') > page.html.indexOf('</body>') - 100, 'unlinked scripts run after page markup is available');
assert.match(page.html, /Content-Security-Policy/);
assert.equal(parse('```html\n<h1>Quick view</h1>\n```')['index.html'], '<h1>Quick view</h1>');
assert.equal(build({ 'main.py': 'print("hi")' }).runnable, false);
assert.equal(build({ 'server.js': 'const express = require("express");' }).runnable, false);
assert.equal(build({ 'image.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }).runnable, true);
const withAsset = build({ 'index.html': '<img src="assets/logo.svg">', 'assets/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>' });
assert.match(withAsset.html, /data:image\/svg\+xml/);
assert.equal(safeName('../escape.html'), false);
assert.equal(safeName('src/index.html'), true);

const elements = Object.fromEntries(['workarea', 'preview-panel', 'result-frame', 'preview-title', 'preview-status', 'preview-empty', 'preview-refresh', 'mobile-chat-tab', 'mobile-preview-tab'].map(id => [id, {
  id, dataset: {}, attrs: {}, classList: { values: new Set(), add(v) { this.values.add(v); }, remove(v) { this.values.delete(v); }, toggle(v, force) { if (force) this.values.add(v); else this.values.delete(v); } },
  setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}
}]));
const window = { SlatePreviewCore: { parse, build } };
vm.runInNewContext(fs.readFileSync(require.resolve('../preview.js'), 'utf8'), {
  window, document: { getElementById: id => elements[id] }, setTimeout, clearTimeout
});
window.CodePreview.restore([{ r: 'user', code: true }, { r: 'a', c: '[[FILE: index.html]]\n<h1>Restored</h1>\n[[/FILE]]' }]);
assert.ok(elements.workarea.classList.values.has('preview-open'));
assert.match(elements['result-frame'].srcdoc, /Restored/);
assert.equal(elements['preview-panel'].attrs['aria-hidden'], 'false');
window.CodePreview.hide();
assert.equal(elements['preview-panel'].attrs['aria-hidden'], 'true');
assert.equal(elements['result-frame'].srcdoc, '');
console.log('Live preview parser, renderer, and UI tests passed');

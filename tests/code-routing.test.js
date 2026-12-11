'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const ide = fs.readFileSync(require.resolve('../ide.js'), 'utf8');
const api = fs.readFileSync(require.resolve('../api/chat.js'), 'utf8');
function getRegex(name) {
  const found = app.match(new RegExp('const ' + name + ' = (\\/.*?\\/i);'));
  assert.ok(found, name + ' exists');
  return new RegExp(found[1].slice(1, -2), 'i');
}
const intent = getRegex('codeIntent'), target = getRegex('codeTarget');
const isCodeTask = text => intent.test(text) && target.test(text);
assert.equal(isCodeTask('Buatkan website untuk toko'), true, 'permintaan membuat website membuka Code Editor');
assert.equal(isCodeTask('Tolong coding fitur login'), true, 'permintaan coding membuka Code Editor');
assert.equal(isCodeTask('Fix bug di script.js'), true, 'permintaan perbaikan kode membuka Code Editor');
assert.equal(isCodeTask('Jelaskan kode ini'), false, 'pertanyaan biasa tentang kode tidak otomatis mengubah editor');
assert.match(app, /if \(codeTask && window\.IDE\) window\.IDE\.open\(\)/, 'IDE otomatis terbuka untuk tugas coding');
assert.match(app, /syncLiveFiles\(out, false\)/, 'isi file diperbarui ketika jawaban masih mengalir');
assert.match(app, /const fences =/, 'blok kode biasa juga dapat ditampilkan di editor');
assert.match(app, /updateLiveFile\(path, content, closed \|\| !!final\)/, 'hasil streaming ditulis langsung ke file IDE');
assert.match(app, /coding: codeTask/, 'permintaan coding ditandai untuk server');
assert.match(ide, /getFiles: \(\) => \(\{ \.\.\.st\.files \}\)/, 'workspace IDE disertakan untuk konteks');
assert.match(ide, /getActiveFile: \(\) => st\.active/, 'file aktif diprioritaskan sebagai konteks');
assert.match(api, /const coding = b\.coding === true/);
assert.match(api, /coding \? '\\n\\n' \+ CODE_OUT/);
assert.doesNotMatch(html, /data-mode="agent"|mode-select|mode-help/, 'tidak menambahkan kembali pilihan mode Agent');
console.log('Code task routing and live IDE tests passed');

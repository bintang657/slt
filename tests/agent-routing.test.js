'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const ide = fs.readFileSync(require.resolve('../ide.js'), 'utf8');
function extract(name) {
  const m = app.match(new RegExp('const ' + name + ' = \/(.*?)\/i;'));
  assert.ok(m, name + ' routing regex exists');
  return new RegExp(m[1], 'i');
}
const intent = extract('codeIntent'), target = extract('codeTarget');
const route = text => intent.test(text) && target.test(text);
assert.equal(route('buatkan code'), true, 'permintaan “buatkan code” otomatis ke Agent');
assert.equal(route('tolong bikin dashboard untuk toko'), true, 'permintaan membuat proyek diarahkan ke Agent');
assert.equal(route('perbaiki error di script.js'), true, 'permintaan memperbaiki kode diarahkan ke Agent');
assert.equal(route('jelaskan kode ini'), false, 'pertanyaan penjelasan tetap masuk chat biasa');
assert.equal(route('buatkan ringkasan buku'), false, 'permintaan non-coding tidak masuk Agent');
assert.match(app, /window\.IDE\.open\(\)/, 'Agent otomatis membuka IDE');
assert.match(app, /await applyFileLive\(ev\)/, 'perubahan Agent langsung diterapkan bertahap di IDE');
assert.match(app, /async function applyFileLive/, 'penulisan kode terlihat bertahap');
assert.match(app, /toast\('Slate sedang menulis ' \+ ev\.path\)/, 'langkah penulisan ditampilkan ke pengguna');
assert.match(ide, /getFiles: \(\) => \(\{ \.\.\.st\.files \}\)/, 'IDE menyediakan workspace ke Agent');
assert.match(ide, /updateLiveFile,/, 'IDE menampilkan isi file yang sedang ditulis');
assert.doesNotMatch(ide, /id="ide-agent"|id="ide-agent-view"|agent-task|agent-run/, 'tidak ada ikon/panel/input Agent di Code Editor');
console.log('Slate agent automatic routing tests passed');

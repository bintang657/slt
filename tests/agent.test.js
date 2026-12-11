const assert = require('node:assert/strict');
const A = require('../lib/agent');

// cleanPath: menolak traversal & path aneh
assert.equal(A.cleanPath('index.html'), 'index.html');
assert.equal(A.cleanPath('api/hello.js'), 'api/hello.js');
assert.equal(A.cleanPath('../etc/passwd'), null);
assert.equal(A.cleanPath('a/../b.js'), null);
assert.equal(A.cleanPath('/abs/path.js'), 'abs/path.js');
assert.equal(A.cleanPath(''), null);
assert.equal(A.cleanPath('Dockerfile'), 'Dockerfile');

// createWorkspace: membatasi jumlah & ukuran
const many = {};
for (let i = 0; i < 100; i++) many['f' + i + '.js'] = 'x'.repeat(100);
const ws0 = A.createWorkspace(many);
assert.ok(Object.keys(ws0.files).length <= A.MAX_FILES, 'jumlah file dibatasi oleh payload praktis');
const largeProject = {};
for (let i = 0; i < 200; i++) largeProject['module' + i + '.js'] = 'x'.repeat(100);
assert.equal(Object.keys(A.createWorkspace(largeProject).files).length, 200, 'workspace Agent mendukung proyek dengan ratusan file');
const capped = A.createWorkspace({ 'large.js': 'x'.repeat(A.MAX_FILE_CHARS + 5) });
assert.equal(capped.files['large.js'].length, A.MAX_FILE_CHARS);
assert.ok(capped.warnings.some(x => x.includes('dipotong')), 'Agent memberi tahu bila workspace terpotong batas teknis');

// list_files + read_file
const ws = A.snapshot(A.createWorkspace({ 'index.html': '<h1>Halo</h1>', 'script.js': 'console.log(1);\n// TODO: perbaiki', 'style.css': 'body{}', 'replace.js': 'old' }));
assert.equal(A.listFiles(ws).length, 4);
let r = A.executeTool(ws, 'read_file', { path: 'index.html' });
assert.equal(r.ok, true); assert.equal(r.result.content, '<h1>Halo</h1>');
const longText = Array.from({ length: 80 }, (_, i) => 'line-' + (i + 1)).join('\n');
const longWs = A.createWorkspace({ 'large.js': longText });
r = A.executeTool(longWs, 'read_file', { path: 'large.js', start_line: 31, end_line: 35 });
assert.equal(r.result.content, 'line-31\nline-32\nline-33\nline-34\nline-35', 'file panjang dapat dibaca berdasarkan rentang baris');
assert.equal(r.result.total_lines, 80);
r = A.executeTool(ws, 'read_file', { path: 'tidak-ada.js' });
assert.equal(r.ok, false);

// write_file: buat + timpa, tercatat sebagai perubahan
r = A.executeTool(ws, 'write_file', { path: 'baru.js', content: 'const x = 1;' });
assert.equal(r.ok, true); assert.equal(r.fileChange.action, 'create');
r = A.executeTool(ws, 'write_file', { path: 'baru.js', content: 'const x = 2;' });
assert.equal(r.fileChange.action, 'write');
assert.equal(ws.files['baru.js'], 'const x = 2;');

// edit_file: presisi, menolak bila tidak ditemukan / tidak unik
r = A.executeTool(ws, 'edit_file', { path: 'script.js', old_text: 'console.log(1);', new_text: 'console.log(2);' });
assert.equal(r.ok, true);
assert.ok(ws.files['script.js'].includes('console.log(2);'));
r = A.executeTool(ws, 'edit_file', { path: 'script.js', old_text: 'tidak ada', new_text: 'x' });
assert.equal(r.ok, false, 'old_text tidak ditemukan harus ditolak');
A.executeTool(ws, 'write_file', { path: 'dup.js', content: 'a\na' });
r = A.executeTool(ws, 'edit_file', { path: 'dup.js', old_text: 'a', new_text: 'b' });
assert.equal(r.ok, false, 'old_text tidak unik harus ditolak');

// search_code
r = A.executeTool(ws, 'search_code', { pattern: 'console.log' });
assert.equal(r.ok, true); assert.ok(r.result.matches.length >= 1);
assert.equal(r.result.matches[0].path, 'script.js');

// analyze_file: menemukan TODO & console.log
r = A.executeTool(ws, 'analyze_file', { path: 'script.js' });
assert.equal(r.ok, true);
assert.ok(r.result.todos.length >= 1, 'TODO terdeteksi');
assert.ok(r.result.consoleLogs.length >= 1, 'console.log terdeteksi');

// plan + finish
r = A.executeTool(ws, 'plan', { steps: ['Baca proyek', 'Buat fitur', 'Verifikasi'] });
assert.equal(r.ok, true); assert.deepEqual(ws.plan, ['Baca proyek', 'Buat fitur', 'Verifikasi']);
r = A.executeTool(ws, 'finish', { summary: 'Selesai' });
assert.equal(r.finished, true);

// delete_file + changesForClient (hapus file asli; buat-lalu-hapus = noop)
r = A.executeTool(ws, 'delete_file', { path: 'dup.js' });
assert.equal(r.ok, true);
r = A.executeTool(ws, 'delete_file', { path: 'index.html' });
assert.equal(r.ok, true);
r = A.executeTool(ws, 'delete_file', { path: 'replace.js' });
assert.equal(r.ok, true);
r = A.executeTool(ws, 'write_file', { path: 'replace.js', content: 'replacement' });
assert.equal(r.ok, true);
const changes = A.changesForClient(ws);
assert.ok(changes.some(c => c.path === 'baru.js' && c.content === 'const x = 2;'), 'perubahan write terkirim');
assert.ok(changes.some(c => c.path === 'index.html' && c.action === 'delete'), 'perubahan delete terkirim');
assert.ok(changes.some(c => c.path === 'replace.js' && c.action === 'write' && c.content === 'replacement'), 'hapus-lalu-buat lagi tetap menjadi file hasil');
assert.ok(!changes.some(c => c.path === 'dup.js'), 'buat-lalu-hapus tidak terkirim');
assert.ok(!changes.some(c => c.path === 'style.css'), 'file tak diubah tidak terkirim');

// fallback ReAct
assert.deepEqual(A.parseActionFallback('[[ACTION: {"tool":"read_file","args":{"path":"a.js"}}]]'), { tool: 'read_file', args: { path: 'a.js' } });
assert.equal(A.parseActionFallback('tidak ada aksi'), null);
assert.equal(A.parseActionFallback('[[ACTION: {rusak]]'), null);

// TOOLS: semua tool wajib punya nama & parameters
for (const t of A.TOOLS) {
  assert.equal(t.type, 'function');
  assert.ok(t.function.name && t.function.parameters, 'tool ' + t.function.name + ' valid');
}
assert.ok(A.AGENT_SYSTEM.includes('plan'), 'prompt menyebut plan');

console.log('Slate agent tests passed');

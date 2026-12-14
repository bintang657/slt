'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const api = fs.readFileSync(require.resolve('../api/chat.js'), 'utf8');
function getRegex(name) {
  const found = app.match(new RegExp('const ' + name + ' = (\\/.*?\\/i);'));
  assert.ok(found, name + ' exists');
  return new RegExp(found[1].slice(1, -2), 'i');
}
const intent = getRegex('codeIntent'), target = getRegex('codeTarget');
const isCodeTask = text => intent.test(text) && target.test(text);
assert.equal(isCodeTask('Buatkan website untuk toko'), true, 'website requests open a live result preview');
assert.equal(isCodeTask('Tolong coding fitur login'), true, 'coding requests open a live result preview');
assert.equal(isCodeTask('Fix bug di script.js'), true, 'code fixes open a live result preview');
assert.equal(isCodeTask('Jelaskan kode ini'), false, 'ordinary code questions do not switch to preview mode');
assert.match(app, /window\.CodePreview\?\.restore\(cur\.m\)/, 'coding requests restore the related preview');
assert.match(app, /window\.CodePreview\.update\(source, !!final\)/, 'generated content streams into the preview');
assert.match(app, /coding: codeTask/, 'coding intent is passed to the API');
assert.doesNotMatch(app, /window\.IDE|data-ed/, 'the code editor integration is removed');
assert.doesNotMatch(html, /ide\.js|lib\/project\.js|Code Editor|data-ed/, 'the editor interface and script are removed');
assert.match(html, /id="preview-panel"[\s\S]*id="result-frame"/, 'the result preview sits beside the chat');
assert.match(html, /lib\/preview-core\.js"><\/script><script src="preview\.js"><\/script><script src="app\.js">/, 'preview initializes before chat history rendering');
assert.match(html, /sandbox="allow-scripts allow-forms allow-modals"/);
assert.match(api, /TUGAS CODING PROFESIONAL/);
assert.match(api, /const maxOutput = coding \? Math\.max\(baseMax, codingMax\) : baseMax/);
assert.match(api, /coding \? '\\n\\n' \+ CODE_OUT/);
console.log('Live preview and code routing tests passed');

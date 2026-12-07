const assert = require('node:assert/strict');
const { BASE, SKILLS, pick } = require('../lib/skills');

assert.match(BASE, /assistant yang berfokus pada pemrograman/i);
assert.ok(SKILLS.length > 300, 'all imported skill bundles should be loaded');
assert.equal(new Set(SKILLS.map(s => s.id)).size, SKILLS.length, 'skill IDs must be unique');
assert.ok(SKILLS.every(s => s.name && s.content && s.source), 'each skill must include metadata and source');
assert.equal(pick('tolong bantu debugging bug di kode').id, 'mattpocock-skills-diagnosing-bugs');
assert.equal(pick('buat desain UI yang punya art direction dan referensi visual').id, 'taste-skill-taste-skill');
assert.equal(pick('audit security aplikasi dan cari vulnerability').id, 'security-audit-skill-security-audit');
assert.equal(pick('permintaan umum yang tidak cocok dengan skill tertentu').id, 'default');
assert.equal(pick('', SKILLS[0].id).id, SKILLS[0].id);
console.log('Slate skill registry tests passed:', SKILLS.length);

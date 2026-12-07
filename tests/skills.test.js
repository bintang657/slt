const assert = require('node:assert/strict');
const { BASE, SKILLS, pick } = require('../lib/skills');
const catalog = require('../skills/catalog.json');

assert.match(BASE, /assistant yang berfokus pada pemrograman/i);
assert.ok(SKILLS.length > 300, 'all bundled skill imports should be loaded');
assert.equal(new Set(SKILLS.map(s => s.id)).size, SKILLS.length, 'bundled skill IDs must be unique');
assert.ok(SKILLS.every(s => s.name && s.content && s.source), 'each bundled skill must include metadata and source');
assert.equal(catalog.repositories.length, 10, 'all ten requested repositories should be catalogued');
assert.equal(catalog.skills.length, 400, 'all verified SKILL.md files should be catalogued');
assert.equal(new Set(catalog.skills.map(s => s.id)).size, catalog.skills.length, 'external skill IDs must be unique');
assert.equal(pick(SKILLS[0].name, []).id, 'default', 'skills must be disabled by default');
assert.equal(pick(SKILLS[0].name, [SKILLS[0].id]).id, SKILLS[0].id, 'enabled skill can be selected');
assert.equal(pick(SKILLS[0].name, ['not-a-real-skill']).id, 'default', 'unknown skill IDs must be ignored');
console.log('Slate skill registry tests passed:', SKILLS.length, 'bundled +', catalog.skills.length, 'external');

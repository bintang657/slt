const assert = require('node:assert/strict');
const { BASE, SKILLS, pick } = require('../lib/skills');
assert.match(BASE, /assistant yang berfokus pada pemrograman/i);
assert.deepEqual(SKILLS, []);
assert.deepEqual(pick(), { id: 'default', temp: 0.2, effort: 'medium', max: 4000, text: '' });
console.log('Empty skill registry tests passed.');

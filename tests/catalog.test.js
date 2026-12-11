// Pastikan skills/ui-catalog.json sinkron dengan sumber skill. Perbaiki dengan: npm run build:catalog
const assert = require('assert');
const { compute } = require('../api/skills');
const built = require('../skills/ui-catalog.json');
assert.deepStrictEqual(built, JSON.parse(JSON.stringify(compute())), 'ui-catalog.json usang: jalankan npm run build:catalog');
console.log('ui-catalog sinkron:', built.all.length, 'skill');

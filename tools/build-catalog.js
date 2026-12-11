// Membuat skills/ui-catalog.json (katalog ringan untuk /api/skills). Jalankan: npm run build:catalog
const fs = require('fs'), path = require('path');
const { compute } = require('../api/skills');
const out = path.join(__dirname, '..', 'skills', 'ui-catalog.json');
const data = compute();
fs.writeFileSync(out, JSON.stringify(data));
console.log('ui-catalog.json:', data.all.length, 'skill,', fs.statSync(out).size, 'bytes');

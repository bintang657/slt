import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'slate-aad-'));
const scanner=path.resolve('scripts/detect.mjs');
function run(name,content){const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,content);return spawnSync(process.execPath,[scanner,'--json',f],{encoding:'utf8'});}
test('flags common generic UI source patterns',()=>{
 const r=run('bad/page.tsx',`import { Sparkles } from 'lucide-react';\nconst inter = Inter({ subsets: ['latin'] });\n<div className="text-center"><h1 className="bg-clip-text text-transparent">Elevate your workflow</h1></div>\n<div className="grid md:grid-cols-3"><div className="rounded-2xl shadow-lg"><Sparkles /></div></div>`);
 const j=JSON.parse(r.stdout); const ids=new Set(j.findings.map(x=>x.id));
 for(const id of ['T1','T2','CP1','L1','K1','K2']) assert.ok(ids.has(id),`missing ${id}`);
});
test('honors intentional ignore marker',()=>{
 const r=run('clean/intentional.css',`/* avoid-ai-design-ignore-file */\n.hero{background:linear-gradient(#6366f1,#a855f7)}`);
 assert.equal(JSON.parse(r.stdout).findings.length,0);
});
test('returns clean for unrelated source',()=>{
 const r=run('clean/page.html',`<main><h1>Ferry departures</h1><p>Next service 14:20</p></main>`);
 assert.equal(JSON.parse(r.stdout).findings.length,0);
});

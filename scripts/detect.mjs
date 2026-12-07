#!/usr/bin/env node
// Slate's zero-dependency anti-generic-design scanner. Code signals only; it cannot judge rendered pixels.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const RULES = [
  { id:'C1', severity:'P0', name:'Purple/blue gradient token', re:/(?:from-indigo-\d{2,3}[^\n]{0,100}to-(?:purple|violet)-\d{2,3}|linear-gradient\([^)]*(?:#(?:6366f1|7c3aed|8b5cf6|a855f7))[^)]*(?:#(?:6366f1|7c3aed|8b5cf6|a855f7)))/i },
  { id:'T1', severity:'P0', name:'Inter as default font', re:/(?:font-family\s*:\s*['"]?Inter\b|next\/font\/google[^\n]*\bInter\b|Inter\s*\(\s*\{)/i },
  { id:'T2', severity:'P1', name:'Gradient headline text', re:/(?:bg-clip-text\s+text-transparent|background-clip\s*:\s*text)/i },
  { id:'L1', severity:'P0', name:'Centered hero + three-column card template', re:/(?:text-center[^\n]{0,120}(?:hero|text-5xl|text-6xl)|(?:grid-cols-3|md:grid-cols-3)[^\n]{0,120}(?:rounded-2xl|shadow-lg))/i },
  { id:'K1', severity:'P1', name:'Repeated rounded cards and heavy shadows', re:/(?:rounded-2xl[^\n]{0,80}shadow-lg|shadow-lg[^\n]{0,80}rounded-2xl)/i },
  { id:'K2', severity:'P1', name:'Icon pack used as default interface decoration', re:/from\s+['"]lucide-react['"]/i },
  { id:'M1', severity:'P2', name:'Repeated fade-up animation pattern', re:/(?:whileInView\s*=|animate-fade-up|fade-up)/i },
  { id:'CP1', severity:'P1', name:'Generic SaaS headline copy', re:/\b(?:Elevate your workflow|Unlock your potential|Supercharge your productivity)\b/i },
  { id:'M2', severity:'P1', name:'Motion does not show reduced-motion handling', re:/@keyframes|animate-(?:bounce|pulse|ping)/i, needsReduced:true },
  { id:'A4', severity:'P1', name:'Generic error copy', re:/Something went wrong/i },
];
const SKIP = new Set(['node_modules','.git','.next','dist','build','coverage','vendor']);
const EXT = new Set(['.html','.htm','.css','.scss','.sass','.js','.jsx','.ts','.tsx','.vue','.svelte']);
function walk(target, out) {
  let st; try { st=fs.statSync(target); } catch { return; }
  if (st.isFile()) { if (EXT.has(path.extname(target).toLowerCase())) out.push(target); return; }
  if (!st.isDirectory()) return;
  for (const ent of fs.readdirSync(target,{withFileTypes:true})) {
    if (ent.isDirectory() && SKIP.has(ent.name)) continue;
    walk(path.join(target,ent.name),out);
  }
}
function scan(file) {
  const src=fs.readFileSync(file,'utf8');
  if (/avoid-ai-design-ignore-file/.test(src) || /slop-example/.test(src)) return [];
  const lines=src.split(/\r?\n/), found=[];
  for (const rule of RULES) {
    if (rule.needsReduced && /prefers-reduced-motion/.test(src)) continue;
    const hits=[];
    lines.forEach((line,i)=>{
      if (/avoid-ai-design-ignore:\s*[A-Z0-9]+/.test(line)) return;
      if (rule.re.test(line)) hits.push(i+1);
    });
    if (hits.length) found.push({file,id:rule.id,severity:rule.severity,name:rule.name,lines:hits});
  }
  return found;
}
const args=process.argv.slice(2); const json=args.includes('--json'); const paths=args.filter(a=>!a.startsWith('--'));
if (args.includes('--help') || args.includes('-h')) { console.log('Usage: node scripts/detect.mjs [--json] <file-or-folder...>'); process.exit(0); }
const files=[]; for (const p of paths.length?paths:['.']) walk(path.resolve(p),files);
const findings=files.flatMap(f=>{try{return scan(f)}catch(e){console.error(`${f}: ${e.message}`);return[]}});
const summary={P0:0,P1:0,P2:0}; findings.forEach(f=>summary[f.severity]++);
if (json) console.log(JSON.stringify({tool:'slate-avoid-ai-design',version:'1.0.0',filesScanned:files.length,summary,total:findings.length,findings},null,2));
else {
  console.log(`Slate Avoid AI Design scan · ${files.length} files · ${findings.length} findings`);
  for (const f of findings) console.log(`${f.severity} ${f.id} ${f.file}:${f.lines.join(',')} — ${f.name}`);
  console.log(`Summary: P0 ${summary.P0} · P1 ${summary.P1} · P2 ${summary.P2}`);
  console.log('Code signals only. Rendered palette, rhythm, hierarchy, and motion still require visual review.');
}
process.exit(summary.P0+summary.P1>0?2:0);

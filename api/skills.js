// Public UI catalog intentionally masks source skill names and repository details.
const catalog = require('../skills/catalog.json');
let lib = null; // 2,4 MB skill hanya dimuat bila katalog prebuilt tidak ada
const getLib = () => lib || (lib = require('../lib/skills'));

function frontmatterDescription(content) {
  const text = String(content || '');
  const block = text.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!block) return '';
  const lines = block[1].split(/\r?\n/);
  const start = lines.findIndex(line => /^description\s*:\s*/i.test(line));
  if (start < 0) return '';
  const first = lines[start].replace(/^description\s*:\s*/i, '').trim().replace(/^['"]|['"]$/g, '');
  const parts = first && first !== '>' && first !== '|' ? [first] : [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^[A-Za-z][\w-]*\s*:/.test(lines[i])) break;
    const value = lines[i].trim().replace(/^[-*]\s*/, '').replace(/^['"]|['"]$/g, '');
    if (value && value !== '>' && value !== '|') parts.push(value);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 1400);
}
function descriptionsFor(id, sourceDescription) {
  const key = String(id || '').toLowerCase();
  const rules = [
    [/audit|security|threat|vulnerab/, 'MENGANALISIS KUALITAS DAN KEAMANAN PROYEK, MENGIDENTIFIKASI KERENTANAN, KONFIGURASI BERISIKO, SERTA MENYUSUN TEMUAN BERDASARKAN PRIORITAS. MEMBERIKAN SARAN PERBAIKAN DAN LANGKAH MITIGASI AGAR RISIKO DAPAT DITANGANI SECARA TERARAH.', 'ANALYZES PROJECT QUALITY AND SECURITY, IDENTIFIES VULNERABILITIES AND RISKY CONFIGURATIONS, AND ORGANIZES FINDINGS BY PRIORITY. PROVIDES REMEDIATION SUGGESTIONS AND MITIGATION STEPS SO RISKS CAN BE ADDRESSED EFFECTIVELY.'],
    [/review|critic|inspect/, 'MENINJAU KODE, PERUBAHAN, DAN STRUKTUR PROYEK UNTUK MENEMUKAN BUG, MASALAH LOGIKA, RISIKO REGRESI, SERTA KETIDAKSESUAIAN DENGAN KEBUTUHAN. HASILNYA DAPAT BERISI PENJELASAN MASALAH, DAMPAK, DAN SARAN PERBAIKAN.', 'REVIEWS CODE, CHANGES, AND PROJECT STRUCTURE TO FIND BUGS, LOGIC ISSUES, REGRESSION RISKS, AND REQUIREMENT MISMATCHES. RESULTS CAN INCLUDE ISSUE EXPLANATIONS, IMPACT, AND SUGGESTED FIXES.'],
    [/test|qa|spec|e2e/, 'MEMBANTU MENYUSUN STRATEGI PENGUJIAN, MEMILIH SKENARIO, DAN MEMERIKSA PERILAKU FITUR BERDASARKAN KRITERIA YANG DIHARAPKAN. MEMBANTU MENEMUKAN KASUS TEPI DAN MENJELASKAN HASIL PENGUJIAN.', 'HELPS BUILD TEST STRATEGIES, SELECT SCENARIOS, AND CHECK FEATURE BEHAVIOR AGAINST EXPECTED CRITERIA. HELPS IDENTIFY EDGE CASES AND EXPLAIN TEST RESULTS.'],
    [/debug|error|fix|troubleshoot/, 'MENGANALISIS GEJALA KESALAHAN, MENELUSURI KEMUNGKINAN PENYEBAB, DAN MEMBANTU MENENTUKAN LANGKAH DEBUGGING. BERFOKUS PADA AKAR MASALAH, PENGURANGAN DAMPAK, DAN VALIDASI PERBAIKAN.', 'ANALYZES ERROR SYMPTOMS, TRACES POSSIBLE CAUSES, AND HELPS DETERMINE DEBUGGING STEPS. FOCUSES ON ROOT CAUSES, IMPACT REDUCTION, AND FIX VALIDATION.'],
    [/design|ui|ux|frontend|css|taste/, 'MENINGKATKAN KUALITAS ANTARMUKA DAN PENGALAMAN PENGGUNA MELALUI TATA LETAK, HIERARKI VISUAL, KONSISTENSI KOMPONEN, RESPONSIVITAS, DAN AKSESIBILITAS. MEMBANTU MENINJAU DESAIN SERTA MEMBERI ARAHAN IMPLEMENTASI YANG LEBIH RAPI.', 'IMPROVES INTERFACE QUALITY AND USER EXPERIENCE THROUGH LAYOUT, VISUAL HIERARCHY, COMPONENT CONSISTENCY, RESPONSIVENESS, AND ACCESSIBILITY. HELPS REVIEW DESIGNS AND PROVIDE CLEARER IMPLEMENTATION GUIDANCE.'],
    [/write|human|copy|content|docs/, 'MEMBANTU MENULIS, MENYUNTING, DAN MENYUSUN ULANG KONTEN AGAR LEBIH JELAS, ALAMI, KONSISTEN, DAN SESUAI TUJUAN KOMUNIKASI. MEMPERBAIKI ALUR KALIMAT, PILIHAN KATA, NADA, SERTA KETERBACAAN.', 'HELPS WRITE, EDIT, AND RESTRUCTURE CONTENT SO IT IS CLEARER, MORE NATURAL, CONSISTENT, AND ALIGNED WITH COMMUNICATION GOALS. IMPROVES SENTENCE FLOW, WORD CHOICE, TONE, AND READABILITY.'],
    [/git|github|pr|commit/, 'MEMBANTU ALUR KERJA PENGEMBANGAN BERBASIS GIT, TERMASUK MEMAHAMI PERUBAHAN, MENYIAPKAN COMMIT, MENINJAU PULL REQUEST, DAN MENJAGA RIWAYAT KODE TETAP TERSTRUKTUR.', 'SUPPORTS GIT-BASED DEVELOPMENT WORKFLOWS, INCLUDING UNDERSTANDING CHANGES, PREPARING COMMITS, REVIEWING PULL REQUESTS, AND KEEPING CODE HISTORY ORGANIZED.'],
    [/cloudflare|worker|edge|vercel|deploy/, 'MEMBANTU KONFIGURASI PLATFORM DAN LAYANAN WEB, MENYIAPKAN PROSES DEPLOYMENT, SERTA MENGANALISIS MASALAH SAAT APLIKASI DITERBITKAN. BERFOKUS PADA KETERANDALAN KONFIGURASI DAN ALUR RILIS.', 'HELPS CONFIGURE WEB PLATFORMS AND SERVICES, PREPARE DEPLOYMENT WORKFLOWS, AND ANALYZE ISSUES DURING RELEASES. FOCUSES ON RELIABLE CONFIGURATION AND RELEASE PROCESSES.'],
    [/database|sql|data|query/, 'MEMBANTU MERANCANG DAN MEMAHAMI STRUKTUR DATA, MENYUSUN QUERY, SERTA MENINJAU OPERASI PENYIMPANAN DAN PENGAMBILAN DATA. MEMBANTU MENEMUKAN MASALAH KONSISTENSI DAN PELUANG OPTIMASI.', 'HELPS DESIGN AND UNDERSTAND DATA STRUCTURES, WRITE QUERIES, AND REVIEW DATA STORAGE AND RETRIEVAL OPERATIONS. HELPS IDENTIFY CONSISTENCY ISSUES AND OPTIMIZATION OPPORTUNITIES.'],
    [/architect|plan|brainstorm|poly|research/, 'MEMBANTU ANALISIS MASALAH, EKSPLORASI PILIHAN, PERENCANAAN TEKNIS, DAN PENYUSUNAN LANGKAH KERJA. MEMECAH PERSOALAN KOMPLEKS MENJADI BAGIAN YANG LEBIH MUDAH DIEVALUASI.', 'HELPS ANALYZE PROBLEMS, EXPLORE OPTIONS, PLAN TECHNICAL WORK, AND ORGANIZE NEXT STEPS. BREAKS COMPLEX PROBLEMS INTO SMALLER, EVALUABLE PARTS.'],
    [/performance|speed|optimi|gain/, 'MEMBANTU MENGANALISIS KINERJA APLIKASI, MENCARI TITIK LAMBAT, DAN MENGIDENTIFIKASI PELUANG OPTIMASI YANG DAPAT DIUKUR. REKOMENDASI BERFOKUS PADA EFISIENSI, KESTABILAN, DAN KEMUDAHAN PEMELIHARAAN.', 'HELPS ANALYZE APPLICATION PERFORMANCE, FIND BOTTLENECKS, AND IDENTIFY MEASURABLE OPTIMIZATION OPPORTUNITIES. RECOMMENDATIONS FOCUS ON EFFICIENCY, STABILITY, AND MAINTAINABILITY.'],
    [/accessib|a11y/, 'MEMERIKSA AKSESIBILITAS ANTARMUKA, TERMASUK STRUKTUR SEMANTIK, NAVIGASI KEYBOARD, KONTRAS, DAN LABEL KONTROL. TUJUANNYA MEMBUAT FITUR LEBIH MUDAH DIGUNAKAN OLEH BERBAGAI PENGGUNA.', 'CHECKS INTERFACE ACCESSIBILITY, INCLUDING SEMANTIC STRUCTURE, KEYBOARD NAVIGATION, CONTRAST, AND CONTROL LABELS. THE GOAL IS TO MAKE FEATURES EASIER TO USE FOR A WIDER RANGE OF PEOPLE.']
  ];
  for (const [pattern, idText, enText] of rules) if (pattern.test(key)) {
    const source = String(sourceDescription || '').trim();
    return { id: idText, en: source.length > 30 ? source.slice(0, 1400) : enText };
  }
  const source = String(sourceDescription || '').trim();
  return {
    id: 'MEMBANTU TUGAS PENGEMBANGAN PERANGKAT LUNAK DENGAN PANDUAN DAN ALUR KERJA KHUSUS. GUNAKAN SAAT TUGAS MEMBUTUHKAN KEAHLIAN TERKAIT, LALU TINJAU HASILNYA SEBELUM DITERAPKAN.',
    en: source.length > 12 ? source.slice(0, 1400) : 'SUPPORTS SOFTWARE DEVELOPMENT TASKS WITH SPECIALIZED GUIDANCE AND WORKFLOWS. USE IT WHEN A TASK REQUIRES RELATED EXPERTISE, THEN REVIEW THE RESULT BEFORE APPLYING IT.'
  };
}
function iconFor(id) {
  const d = String(id || '').toLowerCase();
  if (/security|audit|threat|vulnerab/.test(d)) return 'shield';
  if (/test|qa|spec|e2e/.test(d)) return 'test';
  if (/design|ui|ux|frontend|css|taste/.test(d)) return 'palette';
  if (/write|human|copy|content|docs/.test(d)) return 'pen';
  if (/deploy|cloudflare|worker|edge|vercel/.test(d)) return 'cloud';
  if (/data|database|sql|query/.test(d)) return 'database';
  if (/performance|speed|optim/.test(d)) return 'gauge';
  if (/review|critic|inspect/.test(d)) return 'scan';
  if (/git|github|commit/.test(d)) return 'git';
  return 'code';
}

let cached = null; // katalog dihitung sekali per instance server, bukan di tiap request
function buildAll() {
  if (cached) return cached;
  try { cached = require('../skills/ui-catalog.json'); return cached; } catch (_) {} // dibuat oleh tools/build-catalog.js
  return (cached = compute());
}
function compute() {
  const raw = getLib().SKILLS.map(skill => {
    const desc = descriptionsFor(skill.id, frontmatterDescription(skill.content) || skill.description);
    return { id: skill.id, description_id: desc.id, description_en: desc.en, icon: iconFor(skill.id) };
  });
  const imported = new Set(raw.map(s => s.id));
  const extras = catalog.skills.filter(s => !imported.has(s.id)).map(s => {
    const desc = descriptionsFor(s.id, s.description);
    return { id: s.id, description_id: desc.id, description_en: desc.en, icon: iconFor(s.id) };
  });
  const all = [...raw, ...extras].map((s, i) => ({
    id: s.id, label: 'Skill ' + String(i + 1).padStart(3, '0'),
    description: s.description_id, description_id: s.description_id,
    description_en: s.description_en, icon: s.icon,
    _k: (s.description_id + ' ' + s.description_en).toLowerCase()
  }));
  return { all, bundled: raw.length, external: extras.length };
}

module.exports = (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const q = String(req.query && req.query.q || '').trim().toLowerCase().slice(0, 100);
  const { all, bundled, external } = buildAll();
  const items = (q ? all.filter(s => s.label.toLowerCase().includes(q) || s._k.includes(q)) : all)
    .map(({ _k, description, ...s }) => s);
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).json({ total: all.length, count: items.length, bundledCount: bundled, externalCount: external, skills: items.slice(0, 1000) });
};

module.exports.compute = compute;

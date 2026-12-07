// Public UI catalog intentionally masks source skill names and repository details.
const { SKILLS } = require('../lib/skills');
const catalog = require('../skills/catalog.json');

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
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 260);
}
function inferDescription(id, description) {
  const key = String(id || '').toLowerCase();
  const known = [
    [/audit|security|threat|vulnerab/, 'Memeriksa kualitas dan keamanan proyek, menemukan risiko, lalu menyusun temuan berdasarkan prioritas.'],
    [/review|critic|inspect/, 'Meninjau perubahan kode, menemukan masalah logika, dan memberi saran perbaikan yang terarah.'],
    [/test|qa|spec|e2e/, 'Membantu merancang dan menjalankan pengujian agar fitur bekerja sesuai harapan.'],
    [/debug|error|fix|troubleshoot/, 'Menganalisis gejala bug, menelusuri penyebab, dan membantu memperbaiki masalah.'],
    [/design|ui|ux|frontend|css|taste/, 'Meningkatkan kualitas antarmuka, konsistensi visual, aksesibilitas, dan pengalaman pengguna.'],
    [/write|human|copy|content|docs/, 'Menyusun atau menyunting teks agar jelas, alami, dan mudah dipahami.'],
    [/git|github|pr|commit/, 'Membantu alur kerja Git, perubahan repository, dan peninjauan pull request.'],
    [/cloudflare|worker|edge|vercel|deploy/, 'Membantu konfigurasi platform, deployment, dan layanan web.'],
    [/database|sql|data|query/, 'Membantu merancang, membaca, dan mengoptimalkan struktur serta operasi data.'],
    [/architect|plan|brainstorm|poly|research/, 'Membantu analisis, perencanaan teknis, dan pemecahan masalah lintas bidang.'],
    [/performance|speed|optimi|gain/, 'Menganalisis performa dan mengidentifikasi peluang optimasi yang terukur.'],
    [/accessib|a11y/, 'Memeriksa aksesibilitas dan membantu membuat fitur lebih mudah digunakan semua orang.']
  ];
  for (const [pattern, text] of known) if (pattern.test(key)) return text;
  const fallback = String(description || '').trim();
  if (fallback && !/^skill dari /i.test(fallback) && fallback.length > 12) return fallback.slice(0, 260);
  return 'Membantu tugas pengembangan perangkat lunak melalui panduan dan alur kerja khusus.';
}
function iconFor(description) {
  const d = String(description || '').toLowerCase();
  if (/keamanan|risiko|audit/.test(d)) return 'shield';
  if (/pengujian|pengujian|test/.test(d)) return 'test';
  if (/antarmuka|visual|pengalaman pengguna/.test(d)) return 'palette';
  if (/teks|menyunting|alami/.test(d)) return 'pen';
  if (/deployment|platform/.test(d)) return 'cloud';
  if (/data|database/.test(d)) return 'database';
  if (/performa|optimasi/.test(d)) return 'gauge';
  if (/meninjau|review/.test(d)) return 'scan';
  if (/git|repository/.test(d)) return 'git';
  return 'code';
}

module.exports = (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  const q = String(req.query && req.query.q || '').trim().toLowerCase().slice(0, 100);
  const raw = SKILLS.map(skill => ({
    id: skill.id,
    description: frontmatterDescription(skill.content) || inferDescription(skill.id, skill.description)
  }));
  const imported = new Set(raw.map(s => s.id));
  const extras = catalog.skills.filter(s => !imported.has(s.id)).map(s => ({
    id: s.id, description: inferDescription(s.id, s.description)
  }));
  const all = [...raw, ...extras].map((s, i) => ({
    id: s.id,
    label: 'Skill ' + String(i + 1).padStart(3, '0'),
    description: s.description || 'Membantu tugas pengembangan perangkat lunak.',
    icon: iconFor(s.description)
  }));
  const items = q ? all.filter(s => (s.label + ' ' + s.description).toLowerCase().includes(q)) : all;
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).json({
    total: all.length, count: items.length,
    bundledCount: raw.length, externalCount: extras.length,
    skills: items.slice(0, 1000)
  });
};

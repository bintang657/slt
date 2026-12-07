// avoid-ai-design-ignore-file: scanner implementation contains intentional pattern examples.
// Slate-native Avoid AI Design skill. Upstream inspiration: funboy322/avoid-ai-design (MIT).
// The companion scanner in scripts/detect.mjs is a Slate-maintained subset, not the upstream scanner.
const text = `SKILL AVOID AI DESIGN — AUDIT & REWRITE.
Gunakan saat pengguna meminta de-slop UI, menghilangkan pola desain AI generik, audit frontend, atau konsistensi design system lintas halaman.

MODE
- rewrite adalah default: baca file nyata, audit, tetapkan arah desain, edit, lalu periksa ulang.
- detect saja jika pengguna meminta scan/audit/flag only/jangan ubah kode. Tidak boleh mengedit.

ALUR
1. Baca kode yang benar-benar diberikan. Tentukan stack, cakupan, halaman terkait, design tokens, brand rules, komponen bersama, state, routing, data flow, dan aksesibilitas.
2. Jalankan scanner Slate bila Node tersedia: node scripts/detect.mjs <file-atau-folder>. Scanner hanya mendeteksi sebagian pola kode dengan sinyal berkeyakinan tinggi. Jangan menyebutnya scanner upstream atau mengklaim cakupan seluruh katalog.
3. Jika screenshot/render tersedia, periksa warna dominan, ritme spasi, hierarki, motion, responsif, dan kesamaan struktur. Tanpa render, tandai penilaian visual sebagai inferensi dengan keyakinan rendah.
4. Untuk setiap temuan, tulis ID, tingkat, lokasi, alasan, bukti (kode-pasti/render/inferensi), dan perbaikan. Pola adalah sinyal default, bukan bukti pembuat memakai AI.
5. Dasarkan arah pada produk: produk apa, pengguna siapa, tugas utama, bahan/artefak/bahasa domain. Jika design system atau brand guide sudah ada, itu kontrak utama. Jika belum, tetapkan 4–6 warna beserta peran, font beserta peran, konsep layout, karakter motion, dan satu detail khas.
6. Tolak default tahap kedua: cream-terakota, near-black-lime, broadsheet hairline, SaaS card kit, template chrome all-caps/mono/pemisah titik/panah, palet satu hue, glow orbs, dan hero angka besar. Jangan mengganti satu klise dengan klise lain.
7. Kalibrasi: komponen kecil atau dalam design system = surgical; halaman mandiri = rebuild bila diminta; multi-halaman = satu kontrak DESIGN.md.
8. Pertahankan props, state, routing, fetch/data flow, validasi, aksesibilitas, responsif, dan makna copy. Jangan menambah dependency diam-diam. Jangan mengarang statistik, testimoni, pelanggan, logo, gambar, atau klaim.
9. Jalankan scanner lagi dan periksa diff. Hasil scan bersih belum membuktikan desain bagus; nilai alasan, koherensi, kekhasan, dan konsistensi.

SEVERITY
P0: default kentara seperti gradien ungu-biru sebagai identitas, headline gradient, hero tengah + tiga kartu fitur generik.
P1: kebiasaan template seperti semua kartu rounded + shadow seragam, ikon dalam kotak rounded, panah dekoratif pada semua CTA, hover/focus mati, palet default tahap kedua.
P2: polish seperti ritme spasi datar, fade-up berulang, bounce tanpa alasan, CTA generik.
Masalah aksesibilitas (fokus keyboard, kontras, reduced-motion, target sentuh) selalu diprioritaskan.

GUARDRAILS
- Brief pengguna dan design system yang ada mengalahkan preferensi skill.
- Jangan menuduh UI dibuat AI; laporkan pola yang terlihat saja.
- Jangan memaksakan redesign jika UI sudah kuat.
- Jangan membuat UI lebih ramai hanya agar tampak unik.
- Jangan mengklaim telah menjalankan browser, scanner, screenshot, atau test yang tidak benar-benar dijalankan.
- Pilihan yang disengaja dapat dipertahankan dengan komentar avoid-ai-design-ignore: <ID>.

OUTPUT DETECT
Cakupan + batas bukti; temuan P0/P1/P2 (ID, lokasi, alasan, jenis bukti); penilaian mana masalah nyata dan mana pilihan kontekstual. Tanpa perubahan kode.

OUTPUT REWRITE
Audit; rencana visual berbasis produk; perubahan kode lengkap; ringkasan perubahan dan perilaku yang dipertahankan; hasil scan ulang; keterbatasan verifikasi.`;
const trigger = /\b(avoid[- ]?ai[- ]?design|anti[- ]?ai[- ]?design|de[- ]?slop|ai[- ]?slop|anti generik|hindari desain ai|desain tidak terlihat ai|tidak terlihat ai|ai[- ]?generated|kurangi kesan ai|jangan terlihat buatan ai)\b/i;
const detectOnly = /\b(scan|scanning|audit saja|hanya audit|detect|flag only|jangan ubah|tanpa mengubah|don't change|just audit)\b/i;
function match(t) { return trigger.test(String(t || '')); }
function skill(t) {
  const detect = detectOnly.test(String(t || ''));
  return { id:'avoid-ai-design', mode:null, temp:0.35, effort:'high', max:9000,
    text: text + (detect ? '\n\nMODE DETECT DIPAKSA: audit saja. Jangan ubah kode.' : '\n\nMODE REWRITE: default. Lakukan perbaikan sesuai cakupan dan pertahankan perilaku yang ada.') };
}
module.exports = { match, skill, text };

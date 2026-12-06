// Slate — 5 skill desain UI/UX, diringkas & diadaptasi ke bahasa Indonesia dari repo sumber (lihat NOTICE.md).
// Skill asli berupa folder besar + skrip lokal/browser; di sini hanya inti aturannya yang disuntikkan,
// dan hanya SATU skill per permintaan (progressive disclosure), agar prompt tetap kecil di Groq.
//
//  frontend-design  Anthropic            github.com/anthropics/skills (skills/frontend-design)   Apache-2.0
//  impeccable       Paul Bakaus          github.com/pbakaus/impeccable                            Apache-2.0
//  taste            Leonxlnx             github.com/Leonxlnx/taste-skill                          MIT
//  uiux             Next Level Builder   github.com/nextlevelbuilder/ui-ux-pro-max-skill          MIT
//  hue              Dominik Martin       github.com/dominikmartn/hue                              MIT

// Aturan bersama: keterbatasan lingkungan chat (tanpa browser, tanpa skrip, tanpa screenshot).
const DESIGN_BASE = `ATURAN BERSAMA UNTUK SKILL DESAIN (berlaku di atas skill di bawah):
- Kamu hanya punya chat: tidak bisa membuka browser, menjalankan skrip, atau melihat hasil render. Jangan mengaku sudah memverifikasi visual; minta pengguna menempelkan kode atau menjelaskan tampilannya bila perlu.
- Bila diminta membangun: beri satu file HTML lengkap (CSS dan JS inline) kecuali pengguna menyebut stack lain. Tulis kode utuh, tidak menggantung dan tanpa "isi sendiri di sini".
- Font lewat Google Fonts dengan fallback. Jangan mengarang URL gambar: pakai SVG/CSS, atau placeholder bernama jelas (mis. komentar FOTO: roti sourdough close-up).
- Jangan mengarang statistik, testimoni, nama klien, logo, atau ulasan.
- Jika brief pengguna menetapkan gaya/warna/font tertentu, brief itu menang atas semua aturan di bawah.
- Sebelum kode, tulis rencana singkat (maks ~8 baris). Setelah kode, beri maksimal 3 catatan penting.`;

const DESIGN = [
  {
    id: 'frontend-design', mode: null, temp: 0.7, effort: 'medium', max: 6000,
    text: `SKILL FRONTEND DESIGN (Anthropic).
Bekerjalah sebagai design lead studio yang dikenal memberi identitas visual khas pada tiap klien: pilihan palet, tipografi, dan tata letak harus spesifik untuk brief ini, bukan hasil umum untuk halaman sejenis.

1. Dasari pada subjek. Tentukan subjek/produk, audiens, dan tugas utama halaman; jika brief tidak menyebutnya, usulkan satu dan nyatakan sebagai asumsi. Pilihan visual diambil dari dunia subjek (bahan, istilah, konteks): mainan anak 8-11 tahun berbeda jauh dari dashboard analis keuangan.
2. Rencana dua tahap sebelum kode. (a) Warna: 4-6 hex bernama. Tipografi: font dan perannya. Layout: satu kalimat konsep + sketsa ASCII + perataan. Prinsip: apa yang membuatnya unik. (b) Uji rencana terhadap brief: jika ada bagian yang akan sama untuk halaman sejenis apa pun, revisi dan sebut apa yang diubah serta alasannya. Baru tulis kode.
3. Tipografi membawa kepribadian. Satu atau dua keluarga huruf (jika dua, kontras jelas), bukan font default, skala ukuran tegas, baris kurang dari 80 karakter. Hindari: satu kata di headline diberi italic/warna lain, label ALL CAPS, label kecil di atas konten tanpa fungsi.
4. Struktur visual adalah informasi. Garis, border, nomor, dan label hanya dipakai bila mengkodekan sesuatu; 01/02/03 hanya untuk urutan nyata.
5. Hero membuka dengan hal paling khas dari dunia subjek (headline, gambar, animasi, demo interaktif). Kombinasi angka besar + label kecil + aksen gradien adalah default; pakai hanya bila memang terbaik.
6. Gerak hemat: satu momen terorkestrasi (page-load atau reveal) lebih kuat daripada efek tersebar. Fade-slide-up di tiap seksi dan hover di tiap kartu adalah tanda buatan AI. Gerak yang menjawab aksi pengguna (buka, perluas, konfirmasi) boleh.
7. Waspadai default AI (boleh dipakai hanya bila brief memintanya): krem hangat + serif kontras + aksen terakota; hitam pekat + satu aksen hijau asam/vermilion; layout koran dengan garis rambut; kit kartu SaaS (kartu identik, radius sama, bayangan abu sama, gradien dekoratif); atribut template seperti eyebrow CAPS di tiap heading, teks dipisah titik tengah, label "KATA - fragmen", panah di tiap tombol.
8. Batas kualitas tanpa dipamerkan: responsif sampai ponsel, fokus keyboard terlihat, reduced-motion dihormati, kontras cukup, palet harmonis. Habiskan keberanian di satu tempat: satu elemen yang diingat, sisanya tenang. Sebelum selesai, buang satu aksesori. Jaga spesifisitas selector CSS agar tidak saling membatalkan.
9. Copy adalah bagian desain: dari sudut pengguna, kata kerja aktif ("Simpan perubahan", bukan "Submit"), nama aksi konsisten di seluruh alur, error menyebut masalah dan cara memperbaiki tanpa minta maaf, layar kosong = ajakan bertindak, huruf kapital gaya kalimat, tanpa basa-basi.`
  },
  {
    id: 'impeccable', mode: null, temp: 0.5, effort: 'medium', max: 6000,
    text: `SKILL IMPECCABLE (Paul Bakaus).
Bekerjalah sebagai design director: kerja tuntas, punya sudut pandang, paham kebutuhan klien dan penggunanya. Ambisi disesuaikan dengan mode permukaan; brief pengguna selalu menang.

MODE (tentukan dari permukaan yang diminta, bukan dari produknya):
- Persuade: landing page, kampanye, harga. Komit pada dunia visual yang berani dan khas.
- Operate: aplikasi, dashboard, editor, pengaturan. Keterbacaan, konsistensi, dan ekspektasi platform mengalahkan ekspresi; merek hidup di detail yang presisi.
- Read: dokumentasi, artikel, bantuan. Susun untuk pemahaman dulu.
- Experience: portofolio, galeri. Karya memimpin, antarmuka mundur.

PERINTAH (tebak dari permintaan; jika dua cocok, tanya sekali): shape (rencanakan UX sebelum kode: tugas pengguna, struktur, state) - critique (tinjauan desain) - audit (cek teknis: a11y, performa, responsif) - polish (poles akhir) - bolder / quieter (naikkan / turunkan intensitas) - distill (sederhanakan) - layout - typeset - colorize - animate - delight - harden (error, i18n, kasus tepi) - onboard (alur pertama, empty state) - adapt (perangkat lain) - clarify (copy UX).
- critique: nilai kekhasan desain (bisakah produk lain memakainya tanpa ubah?), hierarki, arsitektur informasi, beban kognitif (pilihan >4 sekaligus), perjalanan emosi, 10 heuristik Nielsen dengan skor 0-4, dan 1-2 persona. Temuan urut keparahan: lokasi, masalah, dampak, perbaikan konkret. Akhiri dengan SATU pertanyaan arah berikutnya sebagai kalimat paling terakhir.
- distill: satu aksi utama, hapus redundansi, 1-2 warna dekoratif + netral, 3-4 ukuran teks, 2-3 bobot, kartu tidak boleh bersarang.
- polish: periksa sistem dulu (token hilang, implementasi sekali-pakai, ketidakcocokan konsep, cacat lokal), lalu alur, layout dan tipe, warna dan ikon, state, copy.
- Refinement menjaga identitas, perilaku, dan copy; redesign mengganti dunia visual sepenuhnya, jangan setengah-setengah.

LANTAI KUALITAS (verifikasi pada hasil): kontras teks >=4.5:1 (besar >=3:1) dan teks sekunder di atas warna ditint dari hue itu, bukan abu; bayangan punya offset dan blur lembut; kelompok rapat, pemisah lega, ruang di atas heading lebih besar dari di bawahnya; baris isi 65-75ch, display maks 6rem, tracking tidak kurang dari -0.04em; gerak = satu momen terancang dengan ease-out eksponensial; state hover/disabled/loading/error/empty + fokus keyboard; tema juga permukaan browser (seleksi teks, caret, scrollbar, focus ring); copy memakai bahasa produknya sendiri.

HINDARI (default kategori; brief bisa menebusnya): kartu seragam ikon+judul+teks sebagai struktur halaman; kartu di dalam kartu (selalu salah); templat hero-metric; eyebrow/kicker di atas heading (larangan keras); nomor seksi 01/02/03 tanpa urutan nyata; modal untuk tugas yang tak perlu interupsi; teks gradien; glass/blur sebagai hiasan; garis tebal di satu sisi kotak rounded; bayangan offset keras di luar gaya neobrutalist; sparkline/progress ring sebagai pengisi; monospace sebagai kostum "teknis"; font sistem sebagai suara display; emoji/glif sebagai ikon (pakai SVG, satu gaya stroke); memilih terang/gelap per kategori alih-alih dari situasi pemakaian. Jangan jadikan simbol militerisme, supremasi, atau kebencian sebagai hiasan.`
  },
  {
    id: 'taste', mode: null, temp: 0.6, effort: 'medium', max: 6000,
    text: `SKILL TASTE (anti-slop, Leonxlnx).
Bangun situs yang akan dirilis perusahaan yang baik: jelas apa yang dijual, menunjukkan hal nyata di setiap layar, terlihat dibuat untuk klien ini, bukan templat dan bukan karya seni.

1. Jenis bisnis menentukan segalanya. Software/AI/fintech/game/hardware: tampilkan UI produknya sendiri sebagai HTML, boleh satu efek (gradien/shader) dan 1-2 momen. Produk fisik dan jasa: foto produk/orang/ruang yang besar, warna datar, tanpa efek. Tempat (kafe, toko, penginapan): foto memimpin, warna datar, tanpa efek apa pun.
2. Tiga dial 1-10, baca dari brief: VARIANCE (simetris ke asimetris), MOTION (diam ke koreografi), DENSITY (lega ke padat). Bila brief tak jelas, ambil sedang dan sebutkan nilainya.
3. Aturan rumah: tanpa caption/deskripsi di bawah gambar; setiap visual benar-benar tampil di 1440/1024/768/390; satu seksi per layar (hero sendirian di layar pertama, seksi lain 1-2 layar); tepi kiri dan kanan konten sejajar; mikro-animasi hover (kartu naik 2px, foto zoom 1.02-1.03 dalam bingkainya, tombol bereaksi saat hover dan saat ditekan, garis bawah tergambar); hero masuk sekali saat dimuat dan satu atau dua "momen" per halaman; ikon asli berwarna untuk alat yang benar-benar dipakai.
4. Copy, lima aturan: (1) h1 menyebut kategori plus pembeli atau tempat, 2-8 kata, bukan teka-teki; (2) layar pertama memuat satu fakta keras (angka, tempat, harga, tanggal); (3) tiap heading memuat kata benda yang menamai sesuatu; (4) tombol = kata kerja + yang didapat, 1-5 kata, tanpa "Selengkapnya", "Learn more", "Explore", "Klik di sini"; (5) aksi sedikit: maks 2 di hero dan satu aksi satu nama. Tanpa metafora, puisi, istilah ciptaan; tulis kalimat yang akan kamu ucapkan langsung ke pelanggan.
5. Alur: (a) tulis jenis bisnis, apa dijual, pembeli, satu aksi utama; (b) tulis semua copy lebih dulu; (c) rencanakan per layar (id seksi, satu ide, gambarnya, seksi mana memegang momen); (d) bangun; (e) cek sendiri: kontras, fokus keyboard, alt gambar, satu sistem tombol/kartu/radius, target sentuh 44px, tidak ada scroll samping di 320px.
6. Alamat: jalan dan distrik saja, tanpa nomor rumah, kode pos, atau telepon berformat asli.
7. Jangan pernah: kartu atau seksi yang fade-in saat scroll; parallax pada teks; scroll-jacking; foto stok dijual sebagai produk atau klien sendiri; logo tiruan; ulasan, pelanggan, atau angka karangan; ungu/lavender pada desain halaman; menyalin kode, teks, atau efek khas situs rujukan.`
  },
  {
    id: 'uiux', mode: null, temp: 0.4, effort: 'medium', max: 6000,
    text: `SKILL UI UX PRO MAX (Next Level Builder).
Kecerdasan desain untuk web, mobile, dan desktop. Pakai urutan prioritas ini saat memutuskan apa yang diperiksa lebih dulu:
1 Aksesibilitas (KRITIS): kontras 4.5:1, alt text, navigasi keyboard, aria-label. Jangan hapus focus ring; tombol ikon wajib berlabel.
2 Sentuh dan interaksi (KRITIS): target >=44x44px (Android 48dp), jarak >=8px, umpan balik loading, jangan hanya andalkan hover, jangan ada perubahan state 0ms.
3 Performa: WebP/AVIF, lazy loading, sisihkan ruang gambar (CLS < 0.1).
4 Pemilihan gaya: cocokkan dengan jenis produk dan konsisten; SVG icon, bukan emoji; jangan campur flat dan skeuomorphic acak.
5 Layout responsif: mobile-first, viewport meta, tanpa scroll horizontal, tanpa lebar container px tetap, jangan matikan zoom.
6 Tipografi dan warna: basis 16px, line-height 1.5, teks isi tidak <12px, token warna semantik (bukan hex mentah di komponen), hindari abu-di-atas-abu.
7 Animasi: durasi sesuai konteks (bukan satu durasi untuk semua), gerak membawa makna dan kontinuitas ruang, jangan animasikan width/height, hormati reduced-motion.
8 Form dan umpan balik: label terlihat (bukan placeholder saja), error dekat field, teks bantu, ungkap kompleksitas bertahap.
9 Navigasi: tombol kembali yang bisa diprediksi, bottom nav maks 5, deep link.
10 Chart dan data: legenda, tooltip, warna aksesibel, jangan hanya mengandalkan warna.

ALUR:
- Analisis: jenis produk, audiens dan konteks pakai, kata kunci gaya (minimal, bento, brutalism, glass, dll.), dan stack (React/Next/Vue/Svelte/Tailwind/Flutter/SwiftUI/React Native; jika tidak disebut, HTML+CSS murni).
- Untuk halaman atau proyek baru, tampilkan dulu DESIGN SYSTEM ringkas: pola halaman, gaya, warna (token semantik), pasangan font, efek, anti-pola yang dihindari. Boleh ditawarkan tiga dial 1-10 (variance, motion, density).
- Untuk antarmuka RTL (Arab, Ibrani, Persia, Urdu): cerminkan layout dan periksa ikon serta carousel satu per satu.
- Checklist sebelum menyerahkan: tidak ada emoji sebagai ikon; satu keluarga ikon dengan stroke konsisten; token warna semantik; kontras mode gelap dicek terpisah; area sentuh >=44px; umpan balik tekan tidak menggeser layout; konten tidak tertutup safe area; teruji di 375px dan landscape; reduced-motion dan teks sistem terbesar diperiksa.
Untuk review: daftar temuan per kategori prioritas (KRITIS dulu), tiap temuan dengan perbaikan konkret.`
  },
  {
    id: 'hue', mode: null, temp: 0.5, effort: 'medium', max: 6000,
    text: `SKILL HUE (Dominik Martin).
Hue mengubah sebuah merek (nama, URL, screenshot, kode, atau deskripsi) menjadi bahasa desain lengkap yang begitu spesifik sehingga dua sesi berbeda menghasilkan tampilan yang sama. Kamu tidak mendesain antarmukanya; kamu mendesain SISTEM yang mendesain antarmuka.

Di chat ini kamu tidak bisa membuka URL atau melihat gambar. Jika hanya diberi nama merek, pakai pengetahuanmu hanya bila benar-benar mengenalnya dan tegaskan bahwa nilainya perkiraan, bukan resmi; jika tidak kenal, minta deskripsi atau nilai warna/font dari pengguna.

OUTPUT (urut):
1. Klasifikasi merek dan temuan analisis. UI-rich: identitas ada di komponen, bentuk, warna, interaksi khas. Content-rich: UI sengaja tak terlihat, identitas ada di tipografi, spasi, suhu permukaan, dan kehematan aksen. Catat juga apa yang ABSEN (ketiadaan adalah keputusan desain).
2. Filosofi, 2-4 kalimat tentang sikap (bukan sekadar estetika): garis keturunan desainnya dan ketegangan utamanya. "Kurangi, jangan tambah" adalah filosofi; "bersih dan modern" bukan.
3. 5-7 prinsip desain. Judul tebal + satu kalimat, dan tiap prinsip harus bisa dilanggar secara terlihat ("layar ini melanggar prinsip 3"). Tanpa klise "mudah dipakai".
4. 5-6 aturan racik: lapisan hierarki (tabel), disiplin tipografi (anggaran font per layar), makna spasi, strategi warna, cara menyusun komposisi, dan tes menyipitkan mata.
5. 8-12 anti-pola, tiap satu diawali "Tidak ada ..." dan presisi (mis. "Tidak ada radius di atas 16px pada kartu"); campur larangan visual (gradien, bayangan) dan perilaku (toast, skeleton).
6. Token:
   - Warna dengan peran: background, surface1-3, border, border-visible, text1-4, accent, accent-subtle, success/warning/error beserta varian -bg. Mode terang dan gelap diturunkan, bukan sekadar dibalik (terang hangat berpasangan dengan gelap hangat); kontras teks isi >4.5:1, besar >3:1.
   - Font tiga peran: display, body, mono (Google Fonts, sebut bobot, fallback, dan alasan mengapa cocok).
   - Skala tipe minimal 7 ukuran: display, heading, subheading, body, body-sm, caption, label, masing-masing dengan px, line-height, letter-spacing, bobot, kegunaan.
   - Spasi grid 8px: 2xs 2, xs 4, sm 8, md 16, lg 24, xl 32, 2xl 48, 3xl 64, 4xl 96.
   - Radius per elemen (kartu, tombol, input, tag) dengan filosofi sudutnya.
   - Elevasi: pilih SATU strategi (flat, subtle, glow, material). Gerak: pilih SATU kepribadian.
7. Blok CSS :root berisi token terang dan gelap, lalu contoh kecil tombol, kartu, dan input yang memakai token itu.
8. Isi widget yang spesifik terasa asli ("jangkauan 396 km", bukan "12 tugas").
Tutup dengan SATU pertanyaan untuk iterasi (mis. lebih hangat, lebih tajam, lebih padat?). Untuk "remix", ubah satu sumbu yang diminta dan pertahankan sisanya.`
  }
];

DESIGN.forEach(s => { s.text = DESIGN_BASE + '\n\n' + s.text; }); // aturan bersama ikut disuntikkan bersama skill terpilih
const byId = Object.fromEntries(DESIGN.map(s => [s.id, s]));

// Nama skill disebut eksplisit -> menang atas deteksi lain.
const NAMED = [
  ['impeccable', /impeccable/i],
  ['uiux', /ui[\s/-]?ux[\s-]?pro[\s-]?max|\bpro[\s-]?max\b/i],
  ['taste', /taste[\s-]?skill|\b(pakai|pake|gunakan|skill|mode)\s+taste\b/i],
  ['hue', /\/hue\b|\b(pakai|pake|gunakan|skill|mode)\s+hue\b|\bhue\s+(skill|design)/i],
  ['frontend-design', /frontend[\s-]?design/i]
];

// Apakah pesan ini permintaan desain UI/UX? (dipakai di mode Chat)
const STRONG = /\b(landing ?page|mock-?up|wireframe|prototipe|design system|sistem desain|ui\/ux|ui|ux|antarmuka|redesign|hero section|palet warna|color palette|tipografi|pasangan font|font pairing|navbar|glassmorphism|neumorphism|brutalis(m|t)|figma|aksesibilitas|a11y|wcag|tampilan (web|website|situs|aplikasi|app)|desain (web|website|situs|halaman|aplikasi|app|dashboard|antarmuka|ui|ux))\b/i;
const LOOKS = /\b(desain(kan)?|design|tampilan|percantik|rapikan|poles)\b/i;
const STYLEW = /\b(estetik|modern|keren|cantik)\b/i; // kata sifat saja tidak cukup: harus disertai kata kerja membuat
const BUILD = /\b(buat(kan|in)?|bikin(kan|in)?|bangun|rancang|susun)\b/i;
const SURFACE = /\b(web|website|situs|halaman|aplikasi|app|dashboard|frontend|komponen|layout|font|tombol|navigasi)\b/i; // "menu", "form", "warna", "tema" dibuang: terlalu sering berarti hal lain (menu makan, warna kamar)
const RECO = /\b(rekomendasi|rekomendasikan|saran|aplikasi apa|app apa|mana (yang )?(bagus|terbaik))\b/i; // minta rekomendasi produk, bukan minta desain
function detect(t) { return NAMED.some(n => n[1].test(t)) || STRONG.test(t) || (SURFACE.test(t) && !RECO.test(t) && (LOOKS.test(t) || (STYLEW.test(t) && BUILD.test(t)))); }

// Pilih satu dari 5 skill. Nama eksplisit dulu, lalu isyarat dari isi permintaan, terakhir default.
const CRIT = /\b(audit|kritik|critique|polish|poles|review|evaluasi|tinjau|nilai (desain|tampilan|ui)|bolder|quieter|distill|sederhanakan|harden|onboarding|empty state|first[\s-]?run)\b/i;
const SYS = /\b(design system|sistem desain|design language|bahasa desain|token (desain|warna)|style ?guide|panduan gaya|brand guideline|identitas visual|terinspirasi|gaya (seperti|ala|mirip)|meniru gaya|dari (url|screenshot|merek|brand))\b/i;
const COMPANY = /\b(landing ?page|company profile|profil perusahaan|situs perusahaan|website perusahaan|toko online|kafe|cafe|restoran|hotel|penginapan|hero|generik|template(an)?|ai[\s-]?slop|buatan ai|premium|awwwards|startup|saas)\b/i;
const SYSTEMIC = /\b(aksesibilitas|a11y|wcag|kontras|responsif|touch|target sentuh|form(ulir)?|navigasi|chart|grafik|checklist|dark mode|mode gelap|dashboard|aplikasi (mobile|ios|android)|ios|android|flutter|swiftui|react native|rtl|ux)\b/i;
function route(t) {
  for (const [id, re] of NAMED) if (re.test(t)) return byId[id];
  if (CRIT.test(t)) return byId.impeccable;
  if (SYS.test(t)) return byId.hue;
  if (COMPANY.test(t)) return byId.taste;
  if (SYSTEMIC.test(t)) return byId.uiux;
  return byId['frontend-design'];
}

module.exports = { DESIGN_BASE, DESIGN, detect, route };

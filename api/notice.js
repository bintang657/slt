// Publik, hanya baca: pemberitahuan & status maintenance dari website admin.
// Cek koneksi: buka /api/notice di browser -> "configured":true berarti Redis tersambung.
const st = require('../lib/store');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, s-maxage=4, stale-while-revalidate=10');
  const s = await st.get(); res.json({ configured: st.ok, maint: s.maint, notices: s.notices.slice(0, 5) });
};

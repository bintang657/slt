// Publik, hanya baca: pemberitahuan & status maintenance dari website admin.
const st = require('../lib/store');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=30');
  const s = await st.get(); res.json({ maint: s.maint, notices: s.notices.slice(0, 5) });
};

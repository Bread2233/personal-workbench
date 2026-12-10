// 日程重复规则判定（none/daily/weekly/monthly）
function occursOn(e, ds) {
  const rule = e.repeat_rule || 'none';
  if (rule === 'none') return e.date === ds;
  if (ds < e.date) return false;
  if (rule === 'daily') return true;
  if (rule === 'weekly') {
    const b = new Date(e.date + 'T00:00:00');
    const d = new Date(ds + 'T00:00:00');
    return b.getDay() === d.getDay();
  }
  if (rule === 'monthly') return e.date.slice(8) === ds.slice(8);
  return false;
}

module.exports = { occursOn };

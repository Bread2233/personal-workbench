const { Notification } = require('electron');
const db = require('../db');

let timer = null;

function today() {
  return db.get().prepare("SELECT date('now','localtime') AS v").get().v;
}

function hhmm() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function weekday() {
  const w = db.get().prepare("SELECT CAST(strftime('%w','now','localtime') AS INTEGER) AS w").get().w;
  return w === 0 ? 7 : w;
}

function elapsedMinutes(sinceStr) {
  if (!sinceStr) return 0;
  const ts = new Date(String(sinceStr).replace(' ', 'T')).getTime();
  return (Date.now() - ts) / 60000;
}

// 扫描启用的重复提醒并弹桌面通知
// interval：距上次触发（或创建）满 interval_minutes 触发
// daily：到点且当天未触发
// weekly：到点、周几匹配且当天未触发
// once：到点触发一次后自动停用
function check() {
  const d = db.get();
  const now = hhmm();
  const tday = today();
  const wd = weekday();
  const list = d.prepare('SELECT * FROM reminders WHERE enabled = 1 AND deleted_at IS NULL').all();
  for (const r of list) {
    let fire = false;
    if (r.repeat_type === 'interval') {
      const base = r.last_triggered || r.created_at;
      fire = elapsedMinutes(base) >= (r.interval_minutes || 60);
    } else if (r.repeat_type === 'daily') {
      fire = now === (r.time || '09:00') && (!r.last_triggered || String(r.last_triggered).slice(0, 10) !== tday);
    } else if (r.repeat_type === 'weekly') {
      fire = wd === r.weekday && now === (r.time || '09:00') && (!r.last_triggered || String(r.last_triggered).slice(0, 10) !== tday);
    } else {
      fire = now >= (r.time || '09:00') && !r.last_triggered;
    }
    if (fire) {
      d.prepare(
        "UPDATE reminders SET last_triggered = ?, enabled = CASE WHEN repeat_type = 'once' THEN 0 ELSE enabled END WHERE id = ?"
      ).run(`${tday} ${now}:00`, r.id);
      new Notification({ title: '重复提醒', body: r.message }).show();
    }
  }
}

function start() {
  check();
  timer = setInterval(check, 30000);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, check };

const { Notification } = require('electron');
const db = require('../db');
const { occursOn } = require('./recurrence');

let timer = null;

function hhmm() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function addMinutes(t, mins) {
  const [h, m] = t.split(':').map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(((total % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(
    ((total % 60) + 60) % 60
  ).padStart(2, '0')}`;
}

// 扫描到期事件并弹桌面通知。
// 单次事件：remind_triggered=1 后不再提醒；
// 重复事件：同一发生日只提醒一次（remind_triggered + last_remind_date 联合去重），次日重新可提醒。
function check() {
  const d = db.get();
  const today = d.prepare("SELECT date('now','localtime') AS v").get().v;
  const now = hhmm();
  const events = d
    .prepare(
      "SELECT * FROM events WHERE deleted_at IS NULL AND (remind_before IS NULL OR remind_before > 0) AND start_time IS NOT NULL AND start_time != ''"
    )
    .all();
  for (const ev of events) {
    if (!occursOn(ev, today)) continue;
    const remindAt = addMinutes(ev.start_time, -(ev.remind_before || 10));
    if (now < remindAt || now > ev.start_time) continue;
    const repeat = (ev.repeat_rule || 'none') !== 'none';
    if (repeat && ev.remind_triggered === 1 && ev.last_remind_date === today) continue;
    if (!repeat && ev.remind_triggered === 1) continue;
    d.prepare('UPDATE events SET remind_triggered = 1, last_remind_date = ? WHERE id = ?').run(today, ev.id);
    new Notification({
      title: '日程提醒',
      body: `${ev.title}（${ev.start_time}${ev.end_time ? ' - ' + ev.end_time : ''}）`,
    }).show();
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

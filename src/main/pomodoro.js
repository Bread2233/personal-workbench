const { Notification } = require('electron');
const db = require('../db');

const state = {
  running: false,
  type: 'work', // work | short_break | long_break
  total: 0,
  remaining: 0,
  finishedWork: 0,
  timerId: null,
  timerName: '',
};

let timer = null;
let win = null;

function attach(w) {
  win = w;
}

// ---------- 多番茄钟 ----------

function ensureDefaultTimer() {
  const d = db.get();
  const n = d.prepare('SELECT COUNT(*) AS c FROM pomodoro_timers').get().c;
  if (n === 0) {
    const old = d.prepare('SELECT * FROM pomodoro_settings WHERE id = 1').get();
    const s = old || { work_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, sessions_before_long: 4 };
    d.prepare(
      'INSERT INTO pomodoro_timers (name, work_minutes, short_break_minutes, long_break_minutes, sessions_before_long) VALUES (?, ?, ?, ?, ?)'
    ).run('默认钟', s.work_minutes, s.short_break_minutes, s.long_break_minutes, s.sessions_before_long);
  }
}

function getActiveId() {
  const d = db.get();
  const row = d.prepare("SELECT value FROM settings WHERE key = 'pomodoro.activeTimer'").get();
  const id = row ? Number(row.value) : 0;
  if (id && d.prepare('SELECT id FROM pomodoro_timers WHERE id = ?').get(id)) return id;
  const first = d.prepare('SELECT id FROM pomodoro_timers ORDER BY sort_order, id LIMIT 1').get();
  return first ? first.id : null;
}

function getActiveTimer() {
  ensureDefaultTimer();
  const id = getActiveId();
  const t = id
    ? db.get().prepare('SELECT * FROM pomodoro_timers WHERE id = ?').get(id)
    : null;
  return t || db.get().prepare('SELECT * FROM pomodoro_timers ORDER BY sort_order, id LIMIT 1').get();
}

function setActive(id) {
  ensureDefaultTimer();
  if (!db.get().prepare('SELECT id FROM pomodoro_timers WHERE id = ?').get(id)) return false;
  db.get()
    .prepare("INSERT INTO settings (key, value) VALUES ('pomodoro.activeTimer', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(String(id));
  if (state.running) {
    const t = db.get().prepare('SELECT * FROM pomodoro_timers WHERE id = ?').get(id);
    state.timerId = t.id;
    state.timerName = t.name;
  }
  return true;
}

function listTimers() {
  ensureDefaultTimer();
  const active = getActiveId();
  return db.get().prepare('SELECT * FROM pomodoro_timers ORDER BY sort_order, id').all().map((t) => ({
    ...t,
    active: t.id === active,
  }));
}

function createTimer(data) {
  ensureDefaultTimer();
  const name = String(data.name || '').trim() || '番茄钟';
  const info = db
    .get()
    .prepare(
      'INSERT INTO pomodoro_timers (name, work_minutes, short_break_minutes, long_break_minutes, sessions_before_long) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      name,
      clamp(data.work_minutes, 1, 120, 25),
      clamp(data.short_break_minutes, 1, 60, 5),
      clamp(data.long_break_minutes, 1, 90, 15),
      clamp(data.sessions_before_long, 1, 12, 4)
    );
  const id = info.lastInsertRowid;
  setActive(id);
  return { ok: true, id };
}

function updateTimer(id, data) {
  const sets = [];
  const args = [];
  const field = (col, fn) => {
    if (data[col] != null) {
      sets.push(`${col} = ?`);
      args.push(fn(data[col]));
    }
  };
  field('name', (v) => String(v).trim() || '番茄钟');
  field('work_minutes', (v) => clamp(v, 1, 120, 25));
  field('short_break_minutes', (v) => clamp(v, 1, 60, 5));
  field('long_break_minutes', (v) => clamp(v, 1, 90, 15));
  field('sessions_before_long', (v) => clamp(v, 1, 12, 4));
  if (sets.length) db.get().prepare(`UPDATE pomodoro_timers SET ${sets.join(', ')} WHERE id = ?`).run(...args, id);
  return { ok: true };
}

function removeTimer(id) {
  ensureDefaultTimer();
  const d = db.get();
  if (state.running && state.timerId === id) stop();
  d.prepare('DELETE FROM pomodoro_timers WHERE id = ?').run(id);
  const left = d.prepare('SELECT COUNT(*) AS c FROM pomodoro_timers').get().c;
  if (left === 0) {
    ensureDefaultTimer();
    setActive(d.prepare('SELECT id FROM pomodoro_timers LIMIT 1').get().id);
  } else if (getActiveId() === null) {
    setActive(d.prepare('SELECT id FROM pomodoro_timers ORDER BY sort_order, id LIMIT 1').get().id);
  }
  return { ok: true };
}

function clamp(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// ---------- 计时 ----------

function workCountToday() {
  const today = db.get().prepare("SELECT date('now','localtime') AS v").get().v;
  return db
    .get()
    .prepare("SELECT COUNT(*) AS c FROM pomodoro_records WHERE type = 'work' AND started_at LIKE ? || '%'")
    .get(today).c;
}

function notify(title, body) {
  new Notification({ title, body }).show();
}

function emit() {
  if (win && typeof win.isDestroyed === 'function' && !win.isDestroyed()) {
    win.webContents.send('pomodoro:tick', getState());
  }
}

function setRunning(running) {
  state.running = running;
  emit();
}

function start(type) {
  const t = getActiveTimer();
  state.type = type;
  state.timerId = t.id;
  state.timerName = t.name;
  state.total =
    type === 'work'
      ? t.work_minutes * 60
      : type === 'long_break'
        ? t.long_break_minutes * 60
        : t.short_break_minutes * 60;
  state.remaining = state.total;
  state.finishedWork = workCountToday();
  setRunning(true);
}

function stop() {
  setRunning(false);
}

function onComplete() {
  const now = new Date().toLocaleString('sv-SE').replace('T', ' ');
  if (state.type === 'work') {
    db.get()
      .prepare('INSERT INTO pomodoro_records (type, started_at, ended_at) VALUES (?, ?, ?)')
      .run('work', now, now);
    const t = getActiveTimer();
    const count = workCountToday();
    const isLong = count % t.sessions_before_long === 0;
    notify('番茄钟', `已完成第 ${count} 个番茄，${isLong ? '开始长休息' : '休息一下'}`);
    start(isLong ? 'long_break' : 'short_break');
  } else {
    notify('番茄钟', '休息结束，准备开始下一个番茄吧');
    setRunning(false);
    emit();
  }
}

function tick() {
  if (!state.running) return;
  state.remaining--;
  if (state.remaining <= 0) {
    state.remaining = 0;
    onComplete();
  }
  emit();
}

function ensureTimer() {
  if (!timer) timer = setInterval(tick, 1000);
}

function startLoop() {
  ensureTimer();
}

// 近 7 天（含今天）每日完成的番茄数
function weeklyStats() {
  const rows = db
    .get()
    .prepare(
      "SELECT substr(started_at,1,10) AS day, COUNT(*) AS c FROM pomodoro_records WHERE type = 'work' AND started_at >= date('now','localtime','-6 days') GROUP BY day"
    )
    .all();
  const map = {};
  for (const r of rows) map[r.day] = r.c;
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const day = db
      .get()
      .prepare("SELECT date('now','localtime', ?) AS v")
      .get(`-${i} days`).v;
    out.push({ day: day.slice(5), date: day, count: map[day] || 0 });
  }
  return out;
}

function getState() {
  return { ...state, finishedWork: workCountToday() };
}

module.exports = {
  attach,
  start,
  stop,
  startLoop,
  getState,
  listTimers,
  createTimer,
  updateTimer,
  removeTimer,
  setActive,
  weeklyStats,
};

const path = require('path');
const fs = require('fs');
const db = require('../db');

const MAX_KEEP = 7;
const INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 小时

let timer = null;

function defaultDir() {
  return path.join(db.getDbPath(), '..', 'backups');
}

function backupDir() {
  const row = db.get().prepare('SELECT value FROM settings WHERE key = ?').get('backup.dir');
  const custom = row ? row.value : null;
  const dir = custom || defaultDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function setDir(dir) {
  db.get()
    .prepare("INSERT INTO settings (key, value) VALUES ('backup.dir', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(dir);
  return backupDir();
}

function resetDir() {
  db.get().prepare("DELETE FROM settings WHERE key = 'backup.dir'").run();
  return backupDir();
}

function ts() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function backupNow() {
  try {
    const dest = path.join(backupDir(), `workbench-${ts()}.db`);
    db.backupTo(dest);
    rotate();
    return { ok: true, path: dest };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

function rotate() {
  const dir = backupDir();
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^workbench-\d{8}-\d{6}\.db$/.test(f))
    .sort();
  const toRemove = files.length - MAX_KEEP;
  for (let i = 0; i < toRemove; i++) {
    try {
      fs.unlinkSync(path.join(dir, files[i]));
    } catch {}
  }
}

function list() {
  const dir = backupDir();
  return fs
    .readdirSync(dir)
    .filter((f) => /^workbench-\d{8}-\d{6}\.db$/.test(f))
    .sort()
    .reverse()
    .map((f) => ({ name: f, path: path.join(dir, f) }));
}

function start() {
  backupNow();
  timer = setInterval(backupNow, INTERVAL_MS);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, backupNow, list, backupDir, setDir, resetDir, defaultDir };

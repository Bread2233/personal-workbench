const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const Database = require('better-sqlite3');

let db = null;

function getDbPath() {
  return path.join(app.getPath('userData'), 'workbench.db');
}

// 幂等迁移：为已有表补充新列（ALTER TABLE 不支持 IF NOT EXISTS）
function ensureColumn(d, table, col, decl) {
  const names = d.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!names.includes(col)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${decl}`);
}

function migrate(d) {
  // 软删除列（回收站）
  ensureColumn(d, 'todos', 'deleted_at', 'TEXT');
  ensureColumn(d, 'notes', 'deleted_at', 'TEXT');
  ensureColumn(d, 'events', 'deleted_at', 'TEXT');
  ensureColumn(d, 'captures', 'deleted_at', 'TEXT');
  ensureColumn(d, 'reminders', 'deleted_at', 'TEXT');
  ensureColumn(d, 'shortcuts', 'deleted_at', 'TEXT');
  // 业务扩展列
  ensureColumn(d, 'todos', 'category', "TEXT DEFAULT ''");
  ensureColumn(d, 'clipboard_history', 'pinned', 'INTEGER DEFAULT 0');
  ensureColumn(d, 'clipboard_history', 'tag', 'TEXT');
  ensureColumn(d, 'captures', 'attachment', 'TEXT');
  ensureColumn(d, 'captures', 'color', 'TEXT');
  ensureColumn(d, 'events', 'last_remind_date', 'TEXT');

  // 天气缓存：旧单行(id=1) → 新按城市主键
  const wcCols = d.prepare('PRAGMA table_info(weather_cache)').all().map((c) => c.name);
  if (wcCols.includes('id')) {
    const old = d.prepare('SELECT * FROM weather_cache WHERE id = 1').get();
    d.exec('DROP TABLE weather_cache');
    d.exec('CREATE TABLE weather_cache (city TEXT PRIMARY KEY, json TEXT, updated_at TEXT)');
    if (old && old.city) {
      d.prepare('INSERT OR REPLACE INTO weather_cache (city, json, updated_at) VALUES (?, ?, ?)').run(
        old.city,
        old.json,
        old.updated_at
      );
    }
  }
}

function init() {
  db = new Database(getDbPath());
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  migrate(db);
  return db;
}

function get() {
  if (!db) init();
  return db;
}

function close() {
  if (db) {
    db.close();
    db = null;
  }
}

function backupTo(destPath) {
  const d = get();
  d.pragma('wal_checkpoint(TRUNCATE)');
  fs.copyFileSync(getDbPath(), destPath);
  return true;
}

function restoreFrom(srcPath) {
  const tmp = new Database(srcPath, { readonly: true });
  const hasTables = tmp
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('todos','notes','events')")
    .all().length;
  tmp.close();
  if (!hasTables) throw new Error('所选文件不是有效的工作台备份');
  if (db) db.close();
  fs.copyFileSync(srcPath, getDbPath());
  db = new Database(getDbPath());
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return true;
}

module.exports = { init, get, getDbPath, close, backupTo, restoreFrom };

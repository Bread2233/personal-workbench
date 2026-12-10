-- 个人工作台 数据库结构
-- 说明：每张表对应一个功能模块，建表语句为幂等（IF NOT EXISTS），可安全重复执行。

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 全局设置 key/value
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- 模块1：待办/任务
CREATE TABLE IF NOT EXISTS todos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  note         TEXT DEFAULT '',
  priority     INTEGER DEFAULT 1,      -- 0低 1中 2高
  due_date     TEXT,                   -- YYYY-MM-DD，可为空
  status       INTEGER DEFAULT 0,      -- 0未完成 1已完成
  completed_at TEXT,
  sort_order   INTEGER DEFAULT 0,
  created_at   TEXT DEFAULT (datetime('now','localtime')),
  updated_at   TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块2：笔记/备忘录（Markdown 内容）
CREATE TABLE IF NOT EXISTS notes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL DEFAULT '',
  content    TEXT DEFAULT '',
  tags       TEXT DEFAULT '',          -- 逗号分隔
  pinned     INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now','localtime')),
  updated_at TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块3：日程/日历
CREATE TABLE IF NOT EXISTS events (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  title             TEXT NOT NULL,
  date              TEXT NOT NULL,     -- YYYY-MM-DD
  start_time        TEXT,              -- HH:MM
  end_time          TEXT,              -- HH:MM
  all_day           INTEGER DEFAULT 0,
  color             TEXT DEFAULT '#4f8cff',
  remind_before     INTEGER DEFAULT 10,-- 提前N分钟提醒
  remind_triggered  INTEGER DEFAULT 0,
  repeat_rule       TEXT DEFAULT 'none', -- none/daily/weekly/monthly
  created_at        TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块4：快捷启动
CREATE TABLE IF NOT EXISTS shortcuts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  target     TEXT NOT NULL,            -- 路径或URL
  type       TEXT DEFAULT 'app',       -- app/file/url
  category   TEXT DEFAULT '默认',
  created_at TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块5：剪贴板历史
CREATE TABLE IF NOT EXISTS clipboard_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  content    TEXT NOT NULL,
  type       TEXT DEFAULT 'text',
  tag        TEXT,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块6：快捷捕获便签
CREATE TABLE IF NOT EXISTS captures (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  content    TEXT NOT NULL,
  kind       TEXT DEFAULT 'note',      -- note 快速想法 / todo 转待办 / image 图片附件
  todo_id    INTEGER,
  attachment TEXT,                      -- 图片附件绝对路径（kind = image 时使用）
  color      TEXT,                      -- 颜色标签（自动识别或手动标记）
  created_at TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块7：重复提醒
CREATE TABLE IF NOT EXISTS reminders (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  message         TEXT NOT NULL,
  repeat_type     TEXT DEFAULT 'once', -- once/interval/daily/weekly
  interval_minutes INTEGER,            -- interval 使用
  time            TEXT,                -- HH:MM，daily/weekly 使用
  weekday         INTEGER,             -- 1-7(周一=1)，weekly 使用
  enabled         INTEGER DEFAULT 1,
  last_triggered  TEXT,
  created_at      TEXT DEFAULT (datetime('now','localtime'))
);

-- 模块8：番茄钟设置（单行表，id 恒为 1）
CREATE TABLE IF NOT EXISTS pomodoro_settings (
  id                      INTEGER PRIMARY KEY CHECK (id = 1),
  work_minutes            INTEGER DEFAULT 25,
  short_break_minutes     INTEGER DEFAULT 5,
  long_break_minutes      INTEGER DEFAULT 15,
  sessions_before_long    INTEGER DEFAULT 4
);
INSERT OR IGNORE INTO pomodoro_settings (id) VALUES (1);

-- 模块8：番茄钟记录
CREATE TABLE IF NOT EXISTS pomodoro_records (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT NOT NULL,            -- work/short_break/long_break
  started_at TEXT,
  ended_at   TEXT
);

-- 模块9：天气缓存（按城市存储，city 主键）
CREATE TABLE IF NOT EXISTS weather_cache (
  city        TEXT PRIMARY KEY,
  json        TEXT,
  updated_at  TEXT
);

-- 模块8：多番茄钟（可增删多个独立计时器）
CREATE TABLE IF NOT EXISTS pomodoro_timers (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  name                    TEXT NOT NULL DEFAULT '番茄钟',
  work_minutes            INTEGER DEFAULT 25,
  short_break_minutes     INTEGER DEFAULT 5,
  long_break_minutes      INTEGER DEFAULT 15,
  sessions_before_long    INTEGER DEFAULT 4,
  sort_order              INTEGER DEFAULT 0,
  created_at              TEXT DEFAULT (datetime('now','localtime'))
);

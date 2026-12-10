const { ipcMain, app, shell, dialog, clipboard, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const db = require('../../db');
const weather = require('../weather');
const monitor = require('../monitor');
const pomodoro = require('../pomodoro');
const notifier = require('../notifier');
const reminders = require('../reminders');
const clipwatch = require('../clipboard');
const autobackup = require('../autobackup');
const { occursOn } = require('../recurrence');
const { deriveTag } = require('../tag');

const MODULES = [
  'todos',
  'notes',
  'events',
  'shortcuts',
  'clipboard',
  'captures',
  'reminders',
  'pomodoro',
  'weather',
];

// 通用 CRUD 工厂：为每个模块表生成增删改查 + 全量查询的 IPC 通道
// opts: { searchable:[], soft=true, orderBy='id DESC' }
// soft 表额外注册 trash / restore / purge / purgeAll；列名一律取自 PRAGMA 白名单，防注入
function registerCrud(moduleName, tableName, opts = []) {
  const soft = !Array.isArray(opts) && opts.soft === false ? false : true;
  const orderBy = Array.isArray(opts) || !opts.orderBy ? 'id DESC' : opts.orderBy;
  const d = db.get();
  const cols = d.prepare(`PRAGMA table_info(${tableName})`).all().map((c) => c.name);
  const hasDeleted = cols.includes('deleted_at');
  const active = soft && hasDeleted ? ' WHERE deleted_at IS NULL' : '';

  ipcMain.handle(`${moduleName}:list`, () => {
    return db.get().prepare(`SELECT * FROM ${tableName}${active} ORDER BY ${orderBy}`).all();
  });

  ipcMain.handle(`${moduleName}:create`, (e, data) => {
    const safe = {};
    for (const [k, v] of Object.entries(data || {})) if (cols.includes(k)) safe[k] = v;
    const keys = Object.keys(safe);
    if (!keys.length) throw new Error('no valid fields');
    const info = db
      .get()
      .prepare(`INSERT INTO ${tableName} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
      .run(...keys.map((k) => safe[k]));
    return db.get().prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(info.lastInsertRowid);
  });

  ipcMain.handle(`${moduleName}:update`, (e, id, data) => {
    const safe = {};
    for (const [k, v] of Object.entries(data || {})) if (cols.includes(k)) safe[k] = v;
    const keys = Object.keys(safe);
    if (!keys.length) return db.get().prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(id);
    db.get()
      .prepare(`UPDATE ${tableName} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
      .run(...keys.map((k) => safe[k]), id);
    return db.get().prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(id);
  });

  ipcMain.handle(`${moduleName}:remove`, (e, id) => {
    const dbh = db.get();
    if (soft && hasDeleted) {
      dbh.prepare(`UPDATE ${tableName} SET deleted_at = datetime('now','localtime') WHERE id = ?`).run(id);
    } else {
      dbh.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);
    }
    return { ok: true };
  });

  if (soft && hasDeleted) {
    ipcMain.handle(`${moduleName}:trash`, () => {
      return db
        .get()
        .prepare(`SELECT * FROM ${tableName} WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 200`)
        .all();
    });
    ipcMain.handle(`${moduleName}:restore`, (e, id) => {
      db.get().prepare(`UPDATE ${tableName} SET deleted_at = NULL WHERE id = ?`).run(id);
      return { ok: true };
    });
    ipcMain.handle(`${moduleName}:purge`, (e, id) => {
      db.get().prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);
      return { ok: true };
    });
    ipcMain.handle(`${moduleName}:purgeAll`, () => {
      db.get().prepare(`DELETE FROM ${tableName} WHERE deleted_at IS NOT NULL`).run();
      return { ok: true };
    });
  }
}

function registerIpc() {
  const d = db.get();
  if (!d) {
    console.error('[ipc] DB not initialized, aborting IPC registration');
    return;
  }

  // 渲染层 IPC 失败回传：preload 捕获后转成轻提示事件，页面无需为每处调用写 try/catch
  ipcMain.on('app:ipc-error', (event, payload) => {
    if (!payload || !event.sender) return;
    event.sender.send('app:ipc-error', {
      channel: String(payload.channel || ''),
      message: String(payload.message || '').slice(0, 400),
    });
  });

  registerCrud('todos', 'todos', { searchable: ['title', 'note'] });
  registerCrud('notes', 'notes', { searchable: ['title', 'content'] });
  registerCrud('events', 'events', { searchable: ['title'] });
  registerCrud('shortcuts', 'shortcuts', { searchable: ['name'] });
  registerCrud('clipboard', 'clipboard_history', { searchable: ['content'], soft: false, orderBy: 'pinned DESC, id DESC' });
  registerCrud('captures', 'captures', { searchable: ['content'] });

  // 快捷捕获：保存粘贴的图片为附件
  ipcMain.handle('captures:saveImage', (e, buffer, name) => {
    const dir = path.join(app.getPath('userData'), 'attachments');
    fs.mkdirSync(dir, { recursive: true });
    const safe = String(name || 'capture').replace(/[\\/:*?"<>|]/g, '_');
    const file = path.join(dir, safe);
    fs.writeFileSync(file, Buffer.from(buffer));
    const shot = db
      .get()
      .prepare("INSERT INTO captures (content, kind, attachment, color) VALUES ('', 'image', ?, ?)")
      .run(file, null);
    return { ok: true, path: file, id: shot.lastInsertRowid };
  });
  registerCrud('reminders', 'reminders', { searchable: ['message'] });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    userData: app.getPath('userData'),
    dbPath: require('../../db').getDbPath(),
  }));

  ipcMain.handle('db:ping', () => {
    const dbh = db.get();
    const c = dbh.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
    return { ok: true, settings: c };
  });

  // settings 读写
  ipcMain.handle('settings:get', (e, key) => {
    const row = db.get().prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : null;
  });
  ipcMain.handle('settings:set', (e, key, value) => {
    db.get()
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, String(value));
    return { ok: true };
  });

  // 笔记 Markdown 导出 / 导入
  ipcMain.handle('notes:export', async (e, id) => {
    const note = db.get().prepare('SELECT * FROM notes WHERE id = ?').get(id);
    if (!note) return { ok: false, error: '笔记不存在' };
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出为 Markdown',
      defaultPath: `${sanitizeName(note.title) || `note-${note.id}`}.md`,
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    try {
      fs.writeFileSync(filePath, note.content || '', 'utf8');
      return { ok: true, path: filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('notes:exportAll', async () => {
    const notes = db.get().prepare('SELECT * FROM notes ORDER BY id DESC').all();
    if (!notes.length) return { ok: false, error: '没有可导出的笔记' };
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: '选择导出目录',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths.length) return { canceled: true };
    const dir = filePaths[0];
    const written = [];
    for (const n of notes) {
      const name = sanitizeName(n.title) || `note-${n.id}`;
      let file = path.join(dir, `${name}.md`);
      let i = 1;
      while (fs.existsSync(file)) {
        file = path.join(dir, `${name}-${i}.md`);
        i += 1;
      }
      fs.writeFileSync(file, n.content || '', 'utf8');
      written.push(file);
    }
    return { ok: true, count: written.length, files: written };
  });

  ipcMain.handle('notes:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: '选择要导入的 Markdown 文件',
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
      properties: ['openFile', 'multiSelections'],
    });
    if (canceled || !filePaths.length) return { canceled: true };
    const insert = db.get().prepare('INSERT INTO notes (title, content, created_at, updated_at) VALUES (?, ?, datetime(\'now\',\'localtime\'), datetime(\'now\',\'localtime\'))');
    let count = 0;
    for (const file of filePaths) {
      try {
        const content = fs.readFileSync(file, 'utf8');
        const title = path.basename(file, path.extname(file)).trim() || '未命名笔记';
        insert.run(title, content);
        count += 1;
      } catch (err) {
        return { ok: false, error: `${path.basename(file)} 读取失败：${err.message}` };
      }
    }
    return { ok: true, count };
  });

  function sanitizeName(name) {
    return String(name || '')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .slice(0, 80)
      .trim();
  }

  // 番茄钟
  ipcMain.handle('pomodoro:state', () => pomodoro.getState());
  ipcMain.handle('pomodoro:start', (e, type) => {
    pomodoro.start(type);
    return pomodoro.getState();
  });
  ipcMain.handle('pomodoro:stop', () => {
    pomodoro.stop();
    return pomodoro.getState();
  });
  ipcMain.handle('pomodoro:listTimers', () => pomodoro.listTimers());
  ipcMain.handle('pomodoro:createTimer', (e, data) => pomodoro.createTimer(data));
  ipcMain.handle('pomodoro:updateTimer', (e, id, data) => pomodoro.updateTimer(id, data));
  ipcMain.handle('pomodoro:removeTimer', (e, id) => pomodoro.removeTimer(id));
  ipcMain.handle('pomodoro:setActive', (e, id) => pomodoro.setActive(id));
  ipcMain.handle('pomodoro:weeklyStats', () => pomodoro.weeklyStats());

  // 天气/农历
  ipcMain.handle('weather:get', (e, opts) => weather.getWeather({ refresh: true, ...(opts || {}) }));
  ipcMain.handle('weather:getCached', (e, opts) => weather.getWeather({ allowFetch: false, ...(opts || {}) }));
  ipcMain.handle('weather:setCity', (e, city) => weather.setCity(city));
  ipcMain.handle('weather:getCity', () => weather.getCity());
  ipcMain.handle('weather:listCities', () => weather.listCities());
  ipcMain.handle('weather:addCity', (e, city) => weather.addCity(city));
  ipcMain.handle('weather:removeCity', (e, city) => weather.removeCity(city));
  ipcMain.handle('weather:setDays', (e, n) => weather.setForecastDays(n));
  ipcMain.handle('weather:getDays', () => weather.getForecastDays());

  // 快捷启动
  ipcMain.handle('launcher:launch', async (e, id) => {
    const s = db.get().prepare('SELECT * FROM shortcuts WHERE id = ?').get(id);
    if (!s) return { ok: false, error: '未找到快捷方式' };
    if (s.type === 'url') {
      let target;
      try {
        target = new URL(String(s.target));
      } catch {
        return { ok: false, error: '网址格式无效' };
      }
      if (target.protocol !== 'http:' && target.protocol !== 'https:') {
        return { ok: false, error: '仅支持 http/https 链接' };
      }
      await shell.openExternal(target.href);
      return { ok: true };
    }
    const err = await shell.openPath(s.target);
    return err ? { ok: false, error: err } : { ok: true };
  });
  ipcMain.handle('launcher:pickFile', async () => {
    const r = await dialog.showOpenDialog({
      properties: ['openFile'],
      title: '选择要启动的程序或文件',
    });
    return r.canceled ? null : r.filePaths[0];
  });

  // 剪贴板历史
  ipcMain.handle('clipboard:copyBack', (e, content) => {
    clipboard.writeText(String(content));
    return { ok: true };
  });
  ipcMain.handle('clipboard:clear', () => {
    db.get().prepare('DELETE FROM clipboard_history').run();
    return { ok: true };
  });
  // 剪贴板智能标签
  ipcMain.handle('clipboard:tags', () => {
    const rows = db
      .get()
      .prepare('SELECT tag, COUNT(*) AS c FROM clipboard_history WHERE tag IS NOT NULL GROUP BY tag ORDER BY c DESC')
      .all();
    return rows.map((r) => ({ tag: r.tag, count: r.c }));
  });
  ipcMain.handle('clipboard:tagAll', () => {
    const d = db.get();
    const rows = d.prepare('SELECT id, content FROM clipboard_history WHERE tag IS NULL OR tag = \'\'').all();
    const upd = d.prepare('UPDATE clipboard_history SET tag = ? WHERE id = ?');
    for (const r of rows) upd.run(deriveTag(r.content), r.id);
    return { ok: true, count: rows.length };
  });

  // 系统监控（渲染层通过 monitor:tick 推送订阅，此处提供主动拉取）
  ipcMain.handle('monitor:stats', () => monitor.collect());

  // 全局搜索：跨主要表按关键词模糊匹配
  ipcMain.handle('search:all', (e, q) => {
    const s = String(q || '').trim();
    if (!s) return {};
    const like = `%${s}%`;
    const limit = 8;
    const d = db.get();
    return {
      todos: d
        .prepare("SELECT id, title, status FROM todos WHERE deleted_at IS NULL AND (title LIKE ? OR note LIKE ?) ORDER BY status, id DESC LIMIT ?")
        .all(like, like, limit),
      notes: d
        .prepare("SELECT id, title, content FROM notes WHERE deleted_at IS NULL AND (title LIKE ? OR content LIKE ?) LIMIT ?")
        .all(like, like, limit),
      events: d
        .prepare("SELECT id, title, date FROM events WHERE deleted_at IS NULL AND title LIKE ? LIMIT ?")
        .all(like, limit),
      shortcuts: d
        .prepare("SELECT id, name, target FROM shortcuts WHERE deleted_at IS NULL AND (name LIKE ? OR target LIKE ?) LIMIT ?")
        .all(like, like, limit),
      captures: d
        .prepare("SELECT id, content, kind FROM captures WHERE deleted_at IS NULL AND content LIKE ? LIMIT ?")
        .all(like, limit),
      reminders: d
        .prepare("SELECT id, message, repeat_type FROM reminders WHERE deleted_at IS NULL AND message LIKE ? LIMIT ?")
        .all(like, limit),
    };
  });

  // 数据备份/恢复（restore 时暂停所有定时写入器，结束后重启）
  ipcMain.handle('backup:create', async (e, targetPath) => {
    let dest = targetPath;
    if (!dest) {
      const r = await dialog.showSaveDialog({
        title: '备份数据库',
        defaultPath: `workbench-backup-${new Date().toISOString().slice(0, 10)}.db`,
        filters: [{ name: 'SQLite 数据库', extensions: ['db'] }],
      });
      if (r.canceled || !r.filePath) return { canceled: true };
      dest = r.filePath;
    }
    db.backupTo(dest);
    return { ok: true, path: dest };
  });

  ipcMain.handle('backup:restore', async (e, srcPath) => {
    let src = srcPath;
    if (!src) {
      const r = await dialog.showOpenDialog({
        title: '选择备份文件',
        filters: [{ name: 'SQLite 数据库', extensions: ['db'] }],
      });
      if (r.canceled || !r.filePaths[0]) return { canceled: true };
      src = r.filePaths[0];
    }
    const clipCb = () => {
      for (const w of BrowserWindow.getAllWindows()) {
        if (!w.isDestroyed()) w.webContents.send('clipboard:update');
      }
    };
    notifier.stop();
    reminders.stop();
    clipwatch.stop();
    pomodoro.stop();
    try {
      db.restoreFrom(src);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      notifier.start();
      reminders.start();
      clipwatch.start(clipCb);
    }
  });

  ipcMain.handle('backup:list', () => autobackup.list());
  ipcMain.handle('backup:autoCreate', () => autobackup.backupNow());
  ipcMain.handle('backup:getDir', () => autobackup.backupDir());
  ipcMain.handle('backup:resetDir', () => ({ ok: true, dir: autobackup.resetDir() }));
  ipcMain.handle('backup:setDir', async () => {
    const r = await dialog.showOpenDialog({
      title: '选择自动备份文件夹',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    return { ok: true, dir: autobackup.setDir(r.filePaths[0]) };
  });

  // 数据统计：各表行数（设置页展示）
  ipcMain.handle('data:stats', () => {
    const d = db.get();
    const count = (t) => d.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c;
    return {
      todos: count('todos'),
      notes: count('notes'),
      events: count('events'),
      shortcuts: count('shortcuts'),
      clipboard_history: count('clipboard_history'),
      captures: count('captures'),
      reminders: count('reminders'),
      pomodoro_records: count('pomodoro_records'),
    };
  });

  // 一键清理"可丢弃数据"：已完成待办/过期日程/番茄记录/剪贴板/已停用单次提醒
  ipcMain.handle('data:clearTrash', () => {
    const d = db.get();
    const today = d.prepare("SELECT date('now','localtime') AS v").get().v;
    const del = (sql, ...args) => d.prepare(sql).run(...args).changes;
    const result = {
      todos: del('DELETE FROM todos WHERE status = 1'),
      events: del("DELETE FROM events WHERE date < ? AND (repeat_rule IS NULL OR repeat_rule = 'none')", today),
      pomodoro_records: del('DELETE FROM pomodoro_records'),
      clipboard_history: del('DELETE FROM clipboard_history'),
      reminders: del("DELETE FROM reminders WHERE repeat_type = 'once' AND enabled = 0"),
    };
    return { ok: true, removed: result };
  });

  // 今日总览：一次聚合今日待办/日程/番茄/天气农历数据
  ipcMain.handle('dashboard:overview', async () => {
    const d = db.get();
    const today = d.prepare(`SELECT date('now','localtime') AS v`).get().v;

    const pending = d
      .prepare('SELECT COUNT(*) AS c FROM todos WHERE status = 0 AND deleted_at IS NULL')
      .get().c;
    const dueToday = d
      .prepare('SELECT COUNT(*) AS c FROM todos WHERE status = 0 AND due_date = ? AND deleted_at IS NULL')
      .get(today).c;
    const overdue = d
      .prepare("SELECT COUNT(*) AS c FROM todos WHERE status = 0 AND deleted_at IS NULL AND due_date IS NOT NULL AND due_date < ?")
      .get(today).c;
    const doneToday = d
      .prepare("SELECT COUNT(*) AS c FROM todos WHERE status = 1 AND deleted_at IS NULL AND completed_at LIKE ? || '%'")
      .get(today).c;

    const todayTodos = d
      .prepare('SELECT * FROM todos WHERE status = 0 AND due_date = ? AND deleted_at IS NULL ORDER BY priority DESC, id ASC LIMIT 8')
      .all(today);
    const recentTodos = d
      .prepare('SELECT * FROM todos WHERE status = 0 AND deleted_at IS NULL ORDER BY priority DESC, id ASC LIMIT 5')
      .all();

    const todayEventsAll = d
      .prepare('SELECT * FROM events WHERE deleted_at IS NULL ORDER BY start_time ASC, id ASC')
      .all();
    const todayEvents = todayEventsAll.filter((e) => occursOn(e, today)).slice(0, 6);
    const pomodoroToday = d
      .prepare("SELECT COUNT(*) AS c FROM pomodoro_records WHERE type = 'work' AND started_at LIKE ? || '%'")
      .get(today).c;

    const w = await weather.getWeather({ allowFetch: false });

    return {
      today,
      todos: { pending, dueToday, overdue, doneToday, todayTodos, recentTodos },
      events: todayEvents,
      pomodoro: { doneToday: pomodoroToday },
      weather: w.weather,
      weatherError: w.error,
      lunar: w.lunar,
    };
  });
}

module.exports = { registerIpc, MODULES };

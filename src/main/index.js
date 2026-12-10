const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const db = require('../db');
const { registerIpc } = require('./ipc');
const { createTray } = require('./tray');
const notifier = require('./notifier');
const monitor = require('./monitor');
const clipwatch = require('./clipboard');
const pomodoro = require('./pomodoro');
const capture = require('./capture');
const reminders = require('./reminders');
const autobackup = require('./autobackup');

const SMOKE = process.argv.includes('--smoke');
const SMOKE_DATA_DIR = SMOKE ? createSmokeDir() : null;

// 清理上一次冒烟测试遗留的临时目录（进程退出后文件锁才会释放）
function createSmokeDir() {
  const base = os.tmpdir();
  try {
    for (const name of fs.readdirSync(base)) {
      if (!name.startsWith('workbench-smoke-')) continue;
      try {
        fs.rmSync(path.join(base, name), { recursive: true, force: true });
      } catch {
        /* 仍被占用则留到下次 */
      }
    }
  } catch {
    /* ignore */
  }
  return fs.mkdtempSync(path.join(base, 'workbench-smoke-'));
}

// 冒烟测试始终使用临时 userData，避免清空开发/正式数据
// 开发态（未打包）把全部运行时数据收拢到项目内 _data/，不污染系统 AppData
if (SMOKE_DATA_DIR) {
  app.setPath('userData', SMOKE_DATA_DIR);
} else if (!app.isPackaged) {
  const dataDir = path.join(__dirname, '..', '..', '_data');
  fs.mkdirSync(dataDir, { recursive: true });
  app.setPath('userData', dataDir);
}

function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// 页面内链接一律交给系统浏览器，禁止把应用窗口导航走
function hardenWebContents(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  wc.on('will-navigate', (event, url) => {
    if (url === wc.getURL()) return;
    event.preventDefault();
    if (isHttpUrl(url)) shell.openExternal(url).catch(() => {});
  });
}

let mainWindow = null;
let boundsSaveTimer = null;

function loadWindowState() {
  const row = db.get().prepare("SELECT value FROM settings WHERE key = 'window.bounds'").get();
  if (!row) return null;
  try {
    const b = JSON.parse(row.value);
    return typeof b === 'object' && b.x != null ? b : null;
  } catch {
    return null;
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isFullScreen()) return;
  const b = mainWindow.getNormalBounds();
  db.get()
    .prepare(
      "INSERT INTO settings (key, value) VALUES ('window.bounds', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
    .run(JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, maximized: mainWindow.isMaximized() }));
}

function scheduleSaveBounds() {
  if (boundsSaveTimer) clearTimeout(boundsSaveTimer);
  boundsSaveTimer = setTimeout(saveWindowState, 600);
}

function createWindow() {
  const saved = loadWindowState();
  mainWindow = new BrowserWindow({
    width: saved ? saved.width : 1280,
    height: saved ? saved.height : 820,
    x: saved ? saved.x : undefined,
    y: saved ? saved.y : undefined,
    minWidth: 1000,
    minHeight: 640,
    title: '个人工作台',
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    backgroundColor: '#f4f5f7',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  hardenWebContents(mainWindow.webContents);

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => {
    if (saved && saved.maximized) mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.on('resize', scheduleSaveBounds);
  mainWindow.on('move', scheduleSaveBounds);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  return mainWindow;
}

function runSmoke() {
  const failures = [];
  let total = 0;
  const check = (ok, label) => {
    total += 1;
    if (!ok) failures.push(label);
  };
  const rendererErrors = [];
  let settled = false;
  const timeout = setTimeout(() => finish(new Error('冒烟测试超时（60s）')), 60 * 1000);
  timeout.unref();

  function cleanup() {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    if (SMOKE_DATA_DIR) {
      try {
        fs.rmSync(SMOKE_DATA_DIR, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }

  function finish(err) {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    if (err) console.error(`[SMOKE] FAIL: ${err.message}`);
    cleanup();
    if (err || failures.length) {
      if (failures.length) console.error(`[SMOKE] ${failures.length} 项断言失败:\n  - ${failures.join('\n  - ')}`);
      app.exit(1);
    } else {
      console.log('[SMOKE] PASS');
      app.exit(0);
    }
  }

  const d = db.get();
  const ping = d.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
  console.log(`[SMOKE] db-ok settings=${ping}`);
  console.log(`[SMOKE] db-path=${db.getDbPath()}`);

  // 渲染层端到端检查：加载页面 → 验证 preload 桥与模块注册 → 真实调用 IPC
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  hardenWebContents(win.webContents);
  win.webContents.on('console-message', (...args) => {
    const details = args[1];
    const level = details && typeof details === 'object' ? details.level : args[1];
    const message = details && typeof details === 'object' ? details.message : args[2];
    if (level === 'error' || level === 3) rendererErrors.push(String(message));
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')).then(async () => {
    const result = await win.webContents.executeJavaScript(
      `(async () => {
        const list = await window.api.invoke('todos:list');
        const created = await window.api.invoke('todos:create', { title: '__smoke__', priority: 1 });
        const updated = await window.api.invoke('todos:update', created.id, { title: '__smoke__2' });
        await window.api.invoke('todos:remove', created.id);
        const stillThere = (await window.api.invoke('todos:list')).some((t) => t.id === created.id);
        const overview = await window.api.invoke('dashboard:overview');

        const note = await window.api.invoke('notes:create', { title: '__smoke__', content: '# 测试', tags: 'smoke', pinned: 0 });
        const noteUpd = await window.api.invoke('notes:update', note.id, { title: '__smoke__2' });
        await window.api.invoke('notes:remove', note.id);
        const noteGone = (await window.api.invoke('notes:list')).some((n) => n.id === note.id);

        const ev = await window.api.invoke('events:create', { title: '__smoke__', date: '2099-01-01', all_day: 0 });
        await window.api.invoke('events:update', ev.id, { title: '__smoke__2' });
        await window.api.invoke('events:remove', ev.id);
        const evGone = (await window.api.invoke('events:list')).some((e) => e.id === ev.id);

        const sc = await window.api.invoke('shortcuts:create', { name: '__smoke__', target: 'https://example.com', type: 'url', category: '默认' });
        await window.api.invoke('shortcuts:remove', sc.id);
        const scGone = (await window.api.invoke('shortcuts:list')).some((s) => s.id === sc.id);

        const stats = await window.api.invoke('monitor:stats');

        const cb = await window.api.invoke('clipboard:create', { content: '__smoke__', type: 'text' });
        await window.api.invoke('clipboard:remove', cb.id);
        const cbGone = (await window.api.invoke('clipboard:list')).some((c) => c.id === cb.id);

        const po = await window.api.invoke('pomodoro:state');
        const poTimers = await window.api.invoke('pomodoro:listTimers');
        const poWeekly = await window.api.invoke('pomodoro:weeklyStats');

        const cap = await window.api.invoke('captures:create', { content: '__smoke__', kind: 'note', todo_id: null });
        await window.api.invoke('captures:remove', cap.id);
        const capGone = (await window.api.invoke('captures:list')).some((c) => c.id === cap.id);

        const rm = await window.api.invoke('reminders:create', { message: '__smoke__', repeat_type: 'daily', time: '09:00' });
        await window.api.invoke('reminders:remove', rm.id);
        const rmGone = (await window.api.invoke('reminders:list')).some((r) => r.id === rm.id);

        const sTodo = await window.api.invoke('todos:create', { title: 'zzz_smoke_search_marker', priority: 1 });
        const search = await window.api.invoke('search:all', 'zzz_smoke_search_marker');
        await window.api.invoke('todos:remove', sTodo.id);

        // 阶段3：天气多城市 + 预报天数
        await window.api.invoke('weather:addCity', '__smoke_city__');
        await window.api.invoke('weather:setCity', '__smoke_city__');
        const wxCities = await window.api.invoke('weather:listCities');
        await window.api.invoke('weather:removeCity', '__smoke_city__');
        const wxDays = await window.api.invoke('weather:setDays', 15);
        const wxDaysGet = await window.api.invoke('weather:getDays');

        // 阶段4：待办分类
        const catTodo = await window.api.invoke('todos:create', { title: '__smoke_cat__', priority: 1, category: '__cat__' });
        await window.api.invoke('todos:remove', catTodo.id);

        // 阶段5：剪贴板置顶 + 日程列表数据
        const cbPin = await window.api.invoke('clipboard:create', { content: '__smoke_pin__', type: 'text' });
        await window.api.invoke('clipboard:update', cbPin.id, { pinned: 1 });
        const cbPinBack = (await window.api.invoke('clipboard:list')).find((c) => c.id === cbPin.id);
        await window.api.invoke('clipboard:remove', cbPin.id);

        // 阶段6：自动备份 + 备份目录
        const autoBk = await window.api.invoke('backup:autoCreate');
        const autoBkList = await window.api.invoke('backup:list');
        const bkDir = await window.api.invoke('backup:getDir');
        const bkDirReset = await window.api.invoke('backup:resetDir');

        // 阶段7：强调色设置（自定义取色持久化）
        await window.api.invoke('settings:set', 'app.accent', '#12ab34');
        const accent = await window.api.invoke('settings:get', 'app.accent');

        const info = await window.api.invoke('app:info');
        const bkPath = info.userData + '/smoke-backup.db';
        const bk = await window.api.invoke('backup:create', bkPath);
        const rs = await window.api.invoke('backup:restore', bkPath);

        await window.api.invoke('todos:create', { title: '__smoke_done__', priority: 1, status: 1 });
        await window.api.invoke('events:create', { title: '__smoke_past__', date: '2000-01-01', all_day: 1 });
        const statsBefore = await window.api.invoke('data:stats');
        const cleared = await window.api.invoke('data:clearTrash');
        const statsAfter = await window.api.invoke('data:stats');

        // 统一错误提示：故意触发一次失败，验证 preload → 主进程 → 轻提示整条链路
        let ipcErrorToast = false;
        try {
          await window.api.invoke('todos:create', {});
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 400));
          const host = document.getElementById('toast-host');
          ipcErrorToast = !!host && host.querySelectorAll('.toast-error').length > 0 && host.textContent.includes('失败');
        }

        return {
          api: typeof window.api,
          ui: { toast: typeof window.toast, ipcErrorToast },
          modules: Object.keys(window.Modules || {}),
          todos: list.length,
          crud: { created: !!created.id, updated: updated.title, removed: !stillThere },
          notes: {
            created: !!note.id,
            updated: noteUpd.title,
            removed: !noteGone,
            marked: typeof window.marked,
            purify: typeof window.DOMPurify,
          },
          events: { created: !!ev.id, removed: !evGone },
          launcher: { created: !!sc.id, removed: !scGone, launch: typeof window.api.invoke },
          monitor: { cpu: typeof stats.cpu, mem: typeof stats.mem.percent, disk: typeof stats.disk.percent },
          clipboard: { created: !!cb.id, removed: !cbGone, copyBack: typeof window.api.invoke },
          pomodoro: {
            running: po.running === false,
            timers: poTimers.length >= 1,
            weekly: poWeekly.length === 7,
          },
          capture: { created: !!cap.id, removed: !capGone },
          reminder: { created: !!rm.id, removed: !rmGone },
          search: { found: (search.todos || []).length > 0 },
          weather: {
            cityAdded: wxCities.includes('__smoke_city__'),
            cityRemoved: !(await (await window.api.invoke('weather:listCities')).includes('__smoke_city__')),
            days: wxDaysGet === 15,
          },
          todosExt: { category: catTodo.category === '__cat__' },
          clipboardExt: { pinned: cbPinBack && cbPinBack.pinned === 1 },
          autobackup: { created: !!autoBk.ok, listed: (autoBkList || []).length > 0, dir: typeof bkDir === 'string' && bkDir.length > 0, dirReset: typeof (bkDirReset && bkDirReset.dir) === 'string' },
          accent: accent === '#12ab34',
          backup: { created: !!bk.ok, restored: rs.ok },
          settings: {
            stats: typeof statsBefore.todos === 'number',
            cleared: cleared.ok,
            doneTodoRemoved: cleared.removed.todos >= 1,
            pastEventRemoved: cleared.removed.events >= 1,
            countAfter: statsAfter.todos,
          },
          dashboard: {
            today: overview.today,
            pending: overview.todos.pending,
            pomodoro: overview.pomodoro.doneToday,
          },
        };
      })()`
    );
    const r = result;
    check(r.api === 'object', 'preload 桥未注入');
    check(Array.isArray(r.modules) && r.modules.length >= 12, '页面模块注册不全');
    check(typeof r.todos === 'number', 'todos:list 返回异常');
    check(r.crud.created && r.crud.updated === '__smoke__2' && r.crud.removed, '待办 CRUD');
    check(r.notes.created && r.notes.updated === '__smoke__2' && r.notes.removed, '笔记 CRUD');
    check(r.notes.marked !== 'undefined' && r.notes.purify !== 'undefined', 'Markdown/消毒库未加载');
    check(r.events.created && r.events.removed, '日程 CRUD');
    check(r.launcher.created && r.launcher.removed, '快捷启动 CRUD');
    check(
      r.monitor.cpu !== 'undefined' && r.monitor.mem !== 'undefined' && r.monitor.disk !== 'undefined',
      '系统监控数据异常'
    );
    check(r.clipboard.created && r.clipboard.removed, '剪贴板 CRUD');
    check(r.pomodoro.running && r.pomodoro.timers && r.pomodoro.weekly, '番茄钟状态/多钟/周统计');
    check(r.capture.created && r.capture.removed, '快捷捕获 CRUD');
    check(r.reminder.created && r.reminder.removed, '重复提醒 CRUD');
    check(r.search.found, '全局搜索未命中');
    check(r.weather.cityAdded && r.weather.cityRemoved && r.weather.days, '天气多城市/预报天数');
    check(r.todosExt.category, '待办分类');
    check(r.clipboardExt.pinned, '剪贴板置顶');
    check(
      r.autobackup.created && r.autobackup.listed && r.autobackup.dir && r.autobackup.dirReset,
      '自动备份/备份目录'
    );
    check(r.accent, '强调色持久化');
    check(r.backup.created && r.backup.restored, '备份/恢复');
    check(
      r.settings.stats && r.settings.cleared && r.settings.doneTodoRemoved && r.settings.pastEventRemoved,
      '数据统计/一键清理'
    );
    check(r.dashboard.today && r.dashboard.pending >= 0 && r.dashboard.pomodoro >= 0, '今日总览聚合');

    check(r.ui && r.ui.toast === 'function' && r.ui.ipcErrorToast, '统一错误提示未生效');
    console.log(`[SMOKE] checks=${total - failures.length}/${total}`);
    console.log(`[SMOKE] renderer=${JSON.stringify(result)}`);
    if (rendererErrors.length) console.log(`[SMOKE] renderer-errors=${JSON.stringify(rendererErrors)}`);
    finish();
  })
    .catch(finish);
}

app.whenReady().then(() => {
  db.init();
  registerIpc();

  // Windows 桌面通知需要 AppUserModelId
  app.setAppUserModelId('com.workbench.app');

  if (SMOKE) {
    runSmoke();
    return;
  }

  createTray();
  createWindow();
  capture.registerHotkey();
  notifier.start();
  reminders.start();
  monitor.start(mainWindow);
  pomodoro.attach(mainWindow);
  pomodoro.startLoop();
  autobackup.start();
  clipwatch.start(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('clipboard:update');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('show-main-window', () => {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// 生成 README 截图：临时 userData + 演示数据，不触碰 _data/
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const DATA_DIR = createDataDir();

function createDataDir() {
  const base = os.tmpdir();
  try {
    for (const name of fs.readdirSync(base)) {
      if (!name.startsWith('workbench-shots-')) continue;
      try {
        fs.rmSync(path.join(base, name), { recursive: true, force: true });
      } catch {
        /* 仍被占用则留到下次 */
      }
    }
  } catch {
    /* ignore */
  }
  return fs.mkdtempSync(path.join(base, 'workbench-shots-'));
}

app.disableHardwareAcceleration();
app.setPath('userData', DATA_DIR);

const db = require(path.join(ROOT, 'src', 'db'));
const { registerIpc } = require(path.join(ROOT, 'src', 'main', 'ipc'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function seed() {
  const d = db.get();
  const run = (sql, ...args) => d.prepare(sql).run(...args);
  const today = d.prepare("SELECT date('now','localtime') AS v").get().v;
  const day = (mod) => d.prepare("SELECT date('now','localtime',?) AS v").get(mod).v;
  const at = (mod) => d.prepare("SELECT datetime('now','localtime',?) AS v").get(mod).v;

  const todos = [
    ['完成产品需求评审', '与设计、研发对齐本期范围，输出结论', 2, today, 0, '工作'],
    ['写本周周报并同步团队', '', 1, today, 0, '工作'],
    ['修复登录页偶发白屏', '复现步骤见缺陷单 #128', 2, day('-1 day'), 0, '工作'],
    ['整理《深度工作》读书笔记', '重点：专注块与注意力残留', 0, day('+2 day'), 0, '学习'],
    ['预约年度体检', '', 1, day('+5 day'), 0, '生活'],
    ['给爸妈打电话', '', 1, today, 0, '生活'],
    ['备份重要资料到移动硬盘', '照片 + 项目代码', 0, null, 0, '生活'],
    ['完成 30 分钟有氧训练', '', 1, today, 1, '健康'],
    ['复盘上周番茄钟数据', '', 0, day('-1 day'), 1, '工作'],
  ];
  todos.forEach((t, i) => {
    run(
      `INSERT INTO todos (title, note, priority, due_date, status, completed_at, category, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      t[0],
      t[1],
      t[2],
      t[3],
      t[4],
      t[4] ? at('-2 hours') : null,
      t[5],
      100 - i,
      at(`-${i + 1} day`),
      at(`-${i} hour`)
    );
  });

  const notes = [
    [
      'Electron 主进程与渲染进程通信笔记',
      '## 三条原则\n\n1. **数据只写在主进程**：渲染层一律通过 IPC 调用。\n2. **不要暴露 Node**：`contextIsolation: true` + `nodeIntegration: false`。\n3. **收窄通道**：preload 只暴露 `invoke` / `on` 两个方法。\n\n```js\nconst list = await window.api.invoke(\'todos:list\');\n```\n\n> 需要跨页面常驻的计时器放在主进程，页面只负责渲染。',
      '技术,Electron',
      1,
    ],
    [
      '本周复盘',
      '## 做得好的\n- 需求评审一次通过\n- 番茄钟完成 18 个，专注时长约 7.5 小时\n\n## 待改进\n- 上午容易被临时会议打断\n- 周报拖到周五下午才开始写\n\n## 下周动作\n- [ ] 每天 10:00 前完成最重要的一件事\n- [ ] 周三前写完周报初稿',
      '复盘',
      0,
    ],
    [
      '读书摘录：深度工作',
      '> 深度工作是在无干扰状态下专注进行职业活动，使个人认知能力达到极限。\n\n- 注意力残留会显著降低下一项任务的表现\n- 为深度工作设定固定的时间块\n- 把「忙碌」与「产出」区分开',
      '阅读',
      0,
    ],
    [
      '旅行清单 · 杭州',
      '- 身份证、充电宝、雨伞\n- 西湖：清晨人少\n- 灵隐寺：提前预约\n- 龙井村：尝尝明前茶',
      '生活',
      0,
    ],
  ];
  notes.forEach((n, i) => {
    run(
      `INSERT INTO notes (title, content, tags, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      n[0],
      n[1],
      n[2],
      n[3],
      at(`-${i + 2} day`),
      at(`-${i} hour`)
    );
  });

  const events = [
    ['每日站会', today, '09:30', '10:00', '#4f8cff'],
    ['产品需求评审', today, '14:00', '15:30', '#8b5cf6'],
    ['健身 · 力量训练', today, '19:30', '20:30', '#22c55e'],
    ['牙医复诊', day('+1 day'), '10:00', '10:40', '#f59e0b'],
    ['朋友生日聚餐', day('+3 day'), '18:30', '21:00', '#ef4444'],
    ['项目上线窗口', day('-2 day'), '22:00', '23:00', '#0ea5e9'],
  ];
  events.forEach((e) => {
    run(
      `INSERT INTO events (title, date, start_time, end_time, all_day, color, remind_before, repeat_rule)
       VALUES (?, ?, ?, ?, 0, ?, 10, 'none')`,
      e[0],
      e[1],
      e[2],
      e[3],
      e[4]
    );
  });

  const shortcuts = [
    ['VS Code', 'C:\\Program Files\\Microsoft VS Code\\Code.exe', 'app', '开发'],
    ['GitHub', 'https://github.com', 'url', '常用'],
    ['项目目录', 'M:\\个人工作台', 'file', '开发'],
    ['Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'app', '常用'],
    ['终端', 'C:\\Windows\\System32\\cmd.exe', 'app', '开发'],
    ['设计规范', 'https://developer.mozilla.org/zh-CN/', 'url', '常用'],
  ];
  shortcuts.forEach((s) => {
    run('INSERT INTO shortcuts (name, target, type, category) VALUES (?, ?, ?, ?)', s[0], s[1], s[2], s[3]);
  });

  const captures = [
    ['想法：把周报模板做成可复用片段', 'note', 'yellow'],
    ['记得对比一下 better-sqlite3 的升级说明', 'note', 'blue'],
    ['给产品同步：本周五前给出排期', 'note', 'green'],
  ];
  captures.forEach((c, i) => {
    run('INSERT INTO captures (content, kind, color, created_at) VALUES (?, ?, ?, ?)', c[0], c[1], c[2], at(`-${i + 1} hour`));
  });

  const clips = [
    ['https://www.electronjs.org/docs/latest/tutorial/security', '链接'],
    ['review@example.com', '邮箱'],
    ['npm run rebuild', '短文本'],
    ['const rows = db.prepare(\'SELECT * FROM todos\').all();', '代码'],
    ['周五 15:00 前提交季度复盘', '普通文本'],
    ['https://github.com/electron/electron/releases', '链接'],
  ];
  clips.forEach((c, i) => {
    run('INSERT INTO clipboard_history (content, type, tag, pinned, created_at) VALUES (?, \'text\', ?, 0, ?)', c[0], c[1], at(`-${i * 20 + 5} minute`));
  });

  const reminders = [
    ['喝水', 'interval', 45, null, null],
    ['每日站会', 'daily', null, '09:25', null],
    ['周五提交周报', 'weekly', null, '17:00', 5],
  ];
  reminders.forEach((r) => {
    run(
      'INSERT INTO reminders (message, repeat_type, interval_minutes, time, weekday, enabled) VALUES (?, ?, ?, ?, ?, 1)',
      r[0],
      r[1],
      r[2],
      r[3],
      r[4]
    );
  });

  const perDay = [3, 4, 2, 5, 1, 3, 2];
  for (let i = 0; i < perDay.length; i += 1) {
    for (let j = 0; j < perDay[i]; j += 1) {
      run(
        "INSERT INTO pomodoro_records (type, started_at, ended_at) VALUES ('work', datetime('now','localtime',?), datetime('now','localtime',?))",
        `-${i} day`,
        `-${i} day`
      );
    }
  }

  const forecast = {
    city: '杭州',
    days: 7,
    temp: 18,
    feels: 17,
    wind: 9,
    code: 2,
    text: '多云',
    high: 21,
    low: 12,
    daily: [0, 1, 2, 3, 4, 5, 6].map((i) => ({
      date: day(`+${i} day`),
      text: ['多云', '晴', '小雨', '阴', '晴', '多云', '小雨'][i],
      code: [2, 0, 61, 3, 0, 2, 61][i],
      high: [21, 23, 19, 17, 22, 24, 18][i],
      low: [12, 13, 14, 11, 12, 15, 13][i],
    })),
  };
  run("INSERT OR REPLACE INTO weather_cache (city, json, updated_at) VALUES ('杭州', ?, datetime('now','localtime'))", JSON.stringify(forecast));
  run("INSERT INTO settings (key, value) VALUES ('weather.cities', ?)", JSON.stringify(['杭州', '上海']));
  run("INSERT INTO settings (key, value) VALUES ('weather.city', '杭州')");
}

async function capture(win, pageId, file) {
  await win.webContents.executeJavaScript(`window.App.switchPage(${JSON.stringify(pageId)})`);
  await sleep(900);
  if (pageId === 'notes') {
    await win.webContents.executeJavaScript("document.querySelector('.note-item')?.click()");
    await sleep(400);
  }
  const image = await win.webContents.capturePage();
  fs.writeFileSync(file, image.toPNG());
  const { width, height } = image.getSize();
  console.log(`[shot] ${path.basename(file)} ${width}x${height} ${fs.statSync(file).size}b`);
}

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  db.init();
  registerIpc();
  seed();

  // 截图统一使用演示数据，天气走缓存，不依赖网络
  const weather = require(path.join(ROOT, 'src', 'main', 'weather'));
  ipcMain.removeHandler('weather:get');
  ipcMain.handle('weather:get', () => weather.getWeather({ allowFetch: false }));
  ipcMain.removeHandler('backup:getDir');
  ipcMain.handle('backup:getDir', () => 'D:\\Backup\\工作台备份');

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#f4f5f7',
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
  win.showInactive();
  await sleep(800);

  const pages = ['dashboard', 'todos', 'notes', 'calendar', 'launcher', 'pomodoro', 'clipboard', 'weather', 'settings'];
  for (const page of pages) {
    await capture(win, page, path.join(OUT, `${page}.png`));
  }

  await win.webContents.executeJavaScript("localStorage.setItem('theme','dark')");
  await win.webContents.reload();
  await sleep(1000);
  await capture(win, 'dashboard', path.join(OUT, 'dashboard-dark.png'));

  win.destroy();
  db.close();
  try {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
  app.exit(0);
});

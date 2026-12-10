# 个人工作台 · 开发文档（AGENTS）

> 本文件是开发本项目的唯一权威上下文来源。每次会话开始请先阅读本文件，
> 并阅读 `docs/PROGRESS.md` 了解当前进度与遗留事项。
> 架构总纲见根目录 `架构.md`（分层/存储约定/决策记录）。

## 项目定位

Electron 桌面应用，打包为 `个人工作台.exe`。个人效率工具，含 11 个功能模块。

## 技术栈

- **Electron 43**（Node 24 运行时），原生 HTML/CSS/JS，无前端框架
- **better-sqlite3** 本地数据库（同步 API，主进程内使用）
- **electron-builder** 打包 .exe（Win NSIS 安装包）
- 关键安全配置：`contextIsolation: true`、`nodeIntegration: false`、sandbox 关闭、preload 暴露 `window.api`

## 目录结构

```
src/
├─ main/
│  ├─ index.js        # 入口：窗口/生命周期/--smoke 冒烟测试
│  ├─ tray.js         # 系统托盘
│  ├─ weather.js      # 天气/农历（open-meteo + lunar-javascript）
│  ├─ notifier.js     # 事件到期提醒定时器（30s 扫描 + 桌面通知）
│  ├─ monitor.js      # 系统监控采集（CPU采样差值/内存/磁盘），2s 推送 monitor:tick
│  ├─ clipboard.js    # 剪贴板监听（1s 轮询去重入库，上限300条）
│  ├─ pomodoro.js     # 番茄钟主进程计时器（跨页面运行，1s tick，结束通知）
│  └─ capture.js      # 快捷捕获小窗（全局热键 Ctrl+Alt+N）
│  └─ reminders.js    # 重复提醒定时器（30s 扫描 + 桌面通知）
│  └─ ipc/index.js    # IPC 注册，含通用 CRUD 工厂
├─ preload/index.js   # contextBridge 暴露 window.api
├─ renderer/
│  ├─ index.html      # 侧边栏 + 内容区
│  ├─ app.js          # 导航/页面切换/主题/DB 状态
│  ├─ styles/main.css # 全局样式 + 深色主题变量
│  └─ pages/          # 各模块页面脚本（按迭代添加）
└─ db/
   ├─ index.js        # sqlite 初始化
   └─ schema.sql      # 全部表结构（幂等）
assets/               # icon.png(256) tray.png(32)
docs/                 # 见下方文档清单
_downloads/           # 所有网络下载缓存（可整体删除，重新下载即可）
_cleanup/             # 完成后可删除的构建产物（打包输出等）
_data/                # 应用运行时数据：数据库+Electron缓存（不可删）
scripts/setup.cmd     # 下载/缓存环境配置（--download 重新拉取 electron）
架构.md               # 架构总纲（分层/存储约定/决策记录）
```

## 下载与清理约定

- **`_downloads/`**：全部网络下载集中于此，含 `npm-cache`（npm 包缓存，由 `.npmrc` 配置）、
  `electron-cache`（electron 二进制，由 setup.cmd 配置）、`builder-cache`（打包工具缓存）。
  该目录可随时整体删除，需要时 `npm run setup:download` 重新拉取。
- **`_cleanup/`**：全部可删除产物，含 `dist/`（electron-builder 输出，安装包+未打包目录）。
  打包完成后整体删除即可。
- **`_data/`**：应用运行时数据。开发态 `userData` 已重定向至此（见 `src/main/index.js`），
  DB 文件 `_data/workbench.db` 与 Electron 缓存都在这里。**含用户数据，勿删**。
- 装依赖后如需下载 electron 二进制，执行 `npm run setup:download`（若 `npm start` 报找不到
  Electron 二进制）。`.npmrc` 只保留 npm 认识的 `cache` 键，其余由 setup.cmd 管理。

## 常用命令

| 命令 | 说明 |
|---|---|
| `npm start` | 启动应用 |
| `npm test` | 单元测试 + 冒烟测试：临时数据目录 + 23 项断言，失败退出码非 0 |
| `npm run test:unit` | 只跑单元测试（`node --test`） |
| `npm run test:e2e` | 只跑冒烟测试（`electron . --smoke`） |
| `npm run lint` | ESLint 检查 |
| `npm run screenshots` | 用演示数据重新生成 `docs/screenshots/` |
| `npm run rebuild` | 原生模块（better-sqlite3）针对 Electron 重建，装/升级依赖后必须执行 |
| `npm run pack` | electron-builder 输出未打包目录（调试打包配置） |
| `npm run dist` | 生成 Windows 安装包 |

> 注意：本机 PowerShell 禁用 npm.ps1，须用 `npm.cmd` 调用。

## 架构约定

- **数据访问只发生在主进程**。渲染进程一律通过 `window.api.invoke(channel, ...args)` 走 IPC。
- **通用 CRUD 工厂**：`registerCrud(module, table, searchable)` 会自动注册
  `module:list` / `module:create` / `module:update` / `module:remove` 四个通道。
- 每个模块的开发步骤固定为：① 定义/复用表（schema.sql）→ ② 主进程 IPC → ③ 渲染层页面。
- 新增模块时同步更新：`PAGES`（app.js）、本文件模块清单、docs 三件套、PROGRESS.md。

## 模块清单（11 个）

| ID | 模块 | 数据表 | 状态 |
|---|---|---|---|
| dashboard | 今日总览 | 聚合各表 | 已完成 |
| todos | 待办 | todos | 已完成 |
| notes | 笔记 | notes | 已完成 |
| calendar | 日程 | events | 已完成 |
| launcher | 快捷启动 | shortcuts | 已完成 |
| monitor | 系统监控 | 无表（os 实时采集） | 已完成 |
| pomodoro | 番茄钟 | pomodoro_timers, pomodoro_records | 已完成（多钟+周统计） |
| clipboard | 剪贴板历史 | clipboard_history | 已完成 |
| capture | 快捷捕获便签 | captures | 已完成 |
| reminders | 重复提醒 | reminders | 已完成 |
| weather | 天气/农历 | weather_cache | 已完成 |
| settings | 设置 | 无表（聚合各表） | 已完成 |

## 横切能力（迭代 12 ✅ + 增强批次）

全局搜索 Ctrl+K / 三态主题（跟随系统/浅色/深色）+ 强调色 / 备份恢复 + 自动备份轮转 / 托盘 / 桌面通知 / 全局快捷键 / 窗口状态记忆

## 迭代顺序

0 脚手架(已完成) → 1 待办 → 2 今日总览 → 3 天气农历 → 4 笔记 → 5 日程 → 6 快捷启动
→ 7 系统监控 → 8 剪贴板 → 9 番茄钟 → 10 快捷捕获 → 11 重复提醒 → 12 横切能力 → 13 打包

全部完成 ✅。遗留事项见 `docs/PROGRESS.md`。

## 文档索引

- `使用教程.md` — 面向最终用户的操作手册（安装、各模块、快捷键、备份恢复）
- `架构.md` — 架构总纲（分层/存储约定/决策记录），改架构先改它
- `开发流程.md` — 开发流程（模块开发四步法、验证、完成标准、文档维护）
- `docs/DATA_SCHEMA.md` — 全部表结构字段说明
- `docs/IPC_API.md` — 全部 IPC 通道及参数
- `docs/PROGRESS.md` — 迭代进度、已完成/进行中/遗留事项

## 代码规范

- 不写无关注释；函数/变量用英文命名，UI 文案用中文。
- 渲染层单文件组织，模块脚本放 `pages/<id>.js`，在 index.html 引入。
- IPC 通道命名 `<module>:<action>`。
- 数据库时间统一用 `datetime('now','localtime')` 格式 `YYYY-MM-DD HH:MM:SS`。
- 完成一个模块必须：验证可运行（`npm start` 或 `--smoke`）并更新 PROGRESS.md。

## 开发注意事项（新增/修改功能前必读）

> 由历史 bug 沉淀的预防规则（详见 `bug解决.md`），开发时必须遵守，避免同类问题复发。

**渲染层**
- 输入框所在工具栏「静态化」：只渲染一次；动态列表放独立容器（如 `#xxx-wrap`）单独刷新。
- 禁止在 `input` 事件内对整个含输入框的容器做 `innerHTML` 重建（会销毁输入框、丢焦点，表现为「只能输入一次」）。
- 任何重建 DOM 的操作，若涉及用户正聚焦的元素，重建后主动恢复焦点 + 光标（`el.focus()` / `setSelectionRange`）。

**状态管理**
- 循环/推进类逻辑每次从唯一数据源读取（localStorage / state / store），不用 `const` 闭包快照（否则只生效一次）。
- 页面统一 `state → render() → bindEvents()` 结构，避免散落的零散 DOM 修改与状态漂移。

**验证**
- 每次改动跑 `npm run lint` + `npm test`（冒烟测试使用临时数据目录，不会动 `_data/`）。
- 渲染层交互类改动必须 `npm start` 手动回归（冒烟测试覆盖不到交互细节）。
- 新 bug / 新坑立即按模板追加到 `bug解决.md`，根因写透。

<div align="center">

<img src="assets/icon.png" width="96" alt="个人工作台" />

# 个人工作台

**一个本地优先的桌面效率工作台：待办、笔记、日程、番茄钟、剪贴板、天气农历，全部数据保存在本地 SQLite。**

[![Electron](https://img.shields.io/badge/Electron-43-47848f?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?logo=windows&logoColor=white)](#已知限制)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.4.1-4f8cff)](../../releases)
[![CI](https://github.com/Bread2233/personal-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/Bread2233/personal-workbench/actions/workflows/ci.yml)

[中文](README.md) | [English](README.en.md)

</div>

![今日总览](docs/screenshots/dashboard.png)

## 为什么是它

市面上的效率工具大多需要一个账号、一次同步、一份订阅。**个人工作台选择把数据留在你自己的硬盘上**：

- **本地优先**：SQLite 单文件数据库，断网可用，不登录、不上传、无遥测。
- **一个窗口管一天**：今日总览聚合待办、日程、番茄钟、天气与农历，不用在多个 App 之间跳。
- **桌面能力拉满**：全局搜索 `Ctrl+K`、快捷捕获 `Ctrl+Alt+N`、托盘常驻、系统通知、窗口状态记忆。
- **数据可带走**：一键备份/恢复数据库，自动备份每 6 小时轮转保留 7 份；笔记支持 Markdown 导入导出。

> 项目从 0 到 1 的完整开发记录见 [docs/PROGRESS.md](docs/PROGRESS.md)，架构决策见 [架构.md](架构.md)。

## 功能模块

| 模块 | 能力 |
|---|---|
| **今日总览** | 今日待办统计、优先待办、今日日程、番茄进度、天气/农历、快捷入口 |
| **待办** | 分类、优先级、截止日期、拖拽排序、批量操作、逾期高亮、回收站 |
| **笔记** | Markdown 编辑/分屏/预览、标签、搜索、置顶、`.md` 导入导出、回收站 |
| **日程** | 月视图/列表、颜色标签、提前提醒、重复事件（日/周/月）、回收站 |
| **快捷启动** | 程序 / 文件 / 网址卡片，分类与搜索，双击启动 |
| **系统监控** | CPU 采样、内存、磁盘占用、开机时长，2 秒实时刷新 |
| **剪贴板** | 自动记录、搜索、置顶、回粘贴、智能分类（链接/邮箱/代码…） |
| **番茄钟** | 多计时器、自定义时长、长短休、近 7 天统计、结束通知 |
| **快捷捕获** | `Ctrl+Alt+N` 呼出小窗，Enter 存便签、Ctrl+Enter 转待办，支持粘贴图片 |
| **重复提醒** | 单次 / 间隔 / 每日 / 每周，桌面通知 |
| **天气农历** | 多城市、7/15 天预报、农历、干支、节气、黄历宜忌、节假日 |
| **设置** | 三态主题、强调色、备份恢复、自动备份目录、数据统计与清理、回收站 |

横切能力：全局搜索 `Ctrl+K`、三态主题（跟随系统/浅色/深色）、自定义强调色、托盘、桌面通知、单实例、窗口位置记忆。

## 界面预览

| 待办 | 笔记 |
|---|---|
| ![待办](docs/screenshots/todos.png) | ![笔记](docs/screenshots/notes.png) |

| 日程 | 番茄钟 |
|---|---|
| ![日程](docs/screenshots/calendar.png) | ![番茄钟](docs/screenshots/pomodoro.png) |

| 天气农历 | 深色主题 |
|---|---|
| ![天气农历](docs/screenshots/weather.png) | ![深色主题](docs/screenshots/dashboard-dark.png) |

> 截图由 `npm run screenshots` 使用演示数据自动生成，不会读写你的真实数据库。

## 技术栈

- **Electron 43**（Node 24 运行时）+ 原生 HTML/CSS/JS，无前端框架、无构建步骤
- **better-sqlite3** 同步数据库，所有读写都在主进程
- **marked + DOMPurify** 渲染 Markdown 并消毒
- **lunar-javascript** 农历/黄历
- **electron-builder** 打包 Windows NSIS 安装包

## 快速开始

需要 Node.js 22+（推荐 22/24）。

```bash
npm install        # 安装依赖
npm run rebuild    # better-sqlite3 针对 Electron 重编译（首次必做）
npm start          # 启动应用
```

> 若启动时报找不到 Electron 二进制，执行 `npm run setup:download` 重新下载。

### 常用命令

| 命令 | 说明 |
|---|---|
| `npm start` | 启动应用 |
| `npm run lint` | ESLint 检查 |
| `npm test` | 单元测试 + 冒烟测试（临时数据库 + 23 项端到端断言），失败时退出码非 0 |
| `npm run test:unit` | 只跑单元测试（`node --test`，覆盖重复规则与剪贴板智能分类） |
| `npm run test:e2e` | 只跑冒烟测试（`electron . --smoke`） |
| `npm run screenshots` | 用演示数据重新生成 `docs/screenshots/` |
| `npm run rebuild` | 原生模块重编译 |
| `npm run pack` | 输出未打包目录到 `_cleanup/dist` |
| `npm run dist` | 生成 Windows 安装包 |

## 项目结构

```
src/
├─ main/            # 主进程：窗口、托盘、通知、计时器、采集、IPC
│  ├─ index.js      # 入口 / 生命周期 / --smoke 冒烟测试
│  ├─ ipc/index.js  # IPC 注册 + 通用 CRUD 工厂
│  ├─ weather.js    # 天气 / 农历 / 缓存
│  ├─ notifier.js   # 日程提醒
│  ├─ reminders.js  # 周期提醒
│  ├─ pomodoro.js   # 番茄钟（跨页面）
│  ├─ clipboard.js  # 剪贴板监听
│  ├─ monitor.js    # 系统监控
│  ├─ capture.js    # 全局热键捕获小窗
│  └─ autobackup.js # 自动备份轮转
├─ preload/         # contextBridge 暴露 window.api
├─ renderer/        # 页面与样式（每模块一个 pages/<id>.js）
└─ db/              # schema.sql + 初始化 / 迁移 / 备份恢复
docs/               # 数据结构、IPC、进度、截图
```

## 架构与安全

```mermaid
flowchart LR
  UI["渲染进程<br/>原生 HTML / CSS / JS"] -->|window.api.invoke| P["preload<br/>contextBridge"]
  P --> M["主进程 IPC"]
  M --> DB[("SQLite<br/>本地单文件")]
  M --> OS["托盘 / 通知 / 全局热键"]
  M --> NET["Open-Meteo / ipwho.is"]
```

- **数据只写在主进程**：渲染层没有任何 Node 能力，一律走 IPC。
- **安全基线**：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`、CSP 限制资源来源。
- **导航收口**：页面内链接交给系统浏览器，禁止把应用窗口导航走。
- **SQL 安全**：CRUD 工厂的列名取自 `PRAGMA table_info` 白名单，值全部参数化。
- **备份安全**：恢复前校验表结构，恢复期间暂停所有定时写入器。

### 数据位置

| 场景 | 路径 |
|---|---|
| 开发态 | 项目内 `_data/workbench.db` |
| 安装版 | `%APPDATA%\个人工作台\workbench.db` |
| 自动备份 | 默认 `userData/backups/`，可在设置中修改，保留 7 份 |

## 隐私

- 无账号、无云同步、无埋点、无崩溃上报。
- 剪贴板历史只保存在本地 SQLite；可在「设置 → 一键清理」中随时删除。
- 只有获取天气/定位时会访问 Open-Meteo 与 ipwho.is，且不会携带本地数据。
- 项目内置「快捷捕获」会读取剪贴板图片，仅存到本地 `userData/attachments/`。

## 已知限制

- 目前仅提供 **Windows** 安装包（NSIS），macOS/Linux 未适配。
- 安装包**未做代码签名**，首次运行可能触发 SmartScreen「未知发布者」，选择「更多信息 → 仍要运行」即可。
- 未接入自动更新。
- 剪贴板目前只记录文本，不含图片与文件。

## Roadmap

- [ ] 剪贴板图片 / 文件类型
- [ ] 系统监控历史曲线
- [ ] 番茄钟月度趋势与导出
- [ ] 快捷键自定义
- [ ] JSON / CSV 数据导入导出
- [ ] 自动更新与代码签名
- [ ] macOS / Linux 适配

## 参与贡献

欢迎 Issue 与 PR。提交前请确保：

```bash
npm run lint
npm test
```

渲染层交互类改动建议再执行 `npm start` 手动回归。

## 许可证

[MIT](LICENSE)。第三方组件与数据来源见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

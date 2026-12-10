# 迭代进度（PROGRESS）

> 每次完成一个模块/迭代，更新本文件并同步 AGENTS.md 与 docs/IPC_API.md、DATA_SCHEMA.md。

## 工程化批次 — 统一错误提示 + 单元测试 ✅（2026-12-10，版本 0.4.1）

**已完成**
- 渲染层统一错误提示：新增 `src/renderer/errors.js`，把 IPC 失败收敛为右下角轻提示。
  链路为 preload 捕获 `ipcRenderer.invoke` 失败 → `app:ipc-error` 上报 → 主进程回传窗口 → 提示；
  140 余处 `window.api.invoke` 调用无需逐个加 try/catch，失败语义（rethrow）保持不变
- 未捕获的 Promise 拒绝与页面运行时异常同样转成提示；同类错误 1.5 秒内去重，最多同屏 4 条，可手动关闭
- 冒烟测试新增「统一错误提示」断言：故意触发一次 `todos:create` 失败，校验提示 DOM 出现，断言总数 22 → 23
- 单元测试：`node --test` 覆盖 `recurrence.js`（none/daily/weekly/monthly、开始日期之前、31 日边界、未知规则）
  与 `tag.js`（链接/邮箱/手机号/身份证/日期/密钥/长短文本/多行只看首行），共 14 项
- 脚本调整：`npm test` = `test:unit` + `test:e2e`；新增 `test:unit` / `test:e2e`；`npm run lint` 覆盖 `test/` 与 `scripts/`
- 引擎要求提升到 Node.js 22+（`node --test` 的 glob 参数需要）
- 版本 0.4.1，Rollup：Release 附带 Windows 安装包

**验证**
- `npm run lint` 0 错误 0 警告
- `npm run test`：14 项单元测试 + 23 项冒烟断言全部通过
- 打包态 exe `--smoke` 通过

**遗留事项**
- 仅错误有统一提示，成功反馈仍是各页面自行处理（可在关键动作调用 `window.toast('已保存', 'success')`）
- 主进程错误信息直接展示给用户，后续可引入错误码与友好文案映射

## 缺陷修复 — 主题切换与输入失焦 ✅（2026-08-10）

**问题1 主题只能在每次打开时切换一次**
- 根因：`app.js` 主题按钮点击处理读取初始化时的常量 `mode`，`next` 永远相同
- 修复：点击时从 `localStorage.getItem('theme')` 重新读取当前模式再计算下一个，可连续循环切换

**问题2 每次打开只能进行一次文字输入，之后无响应**
- 根因：`clipboard.js` / `launcher.js` 搜索框的 `input` 事件调用 `render()` 重建整个 `body.innerHTML`，
  销毁正在输入的 `<input>` 并丢失焦点，后续按键落在 body 上无反应
- 修复：按 `notes.js` 模式拆分为静态工具栏 + 动态列表容器（`#cb-list-wrap` / `#la-grid-wrap`），
  搜索输入只刷新列表，输入框保持焦点；另在 `todos.js` 添加待办后恢复输入框焦点

**遗留事项**
- 未重新打包（待下次版本变更时一并打包）；渲染层交互修复需 `npm start` 手动验证

## 增强批次 — 阶段 3~10 ✅（2026-08-10，版本 0.3.0）

**阶段3 天气多城市**
- `weather_cache` 改为按城市主键，旧单行自动迁移；新增城市列表/切换/增删、7/15 天预报切换
- IPC：`weather:getCity/listCities/addCity/removeCity/setDays/getDays`；`weather:get/getCached` 支持 {city, days}
- 页面：城市标签切换/删除/内联添加、预报天数切换、未来 N 天预报列表

**阶段4 待办分类 + 批量操作**
- 待办新增 `category` 字段：添加/编辑/过滤/分类下拉，新建时分类可从已有分类补全
- 待办批量模式：全选、批量完成、批量删除；笔记批量模式：勾选多项批量删除

**阶段5 剪贴板置顶 + 日程列表视图**
- 剪贴板条目可置顶，置顶项不受 300 条裁剪影响，置顶优先排序展示
- 日程新增列表视图（月/列表切换），按日期分组展示全部日程

**阶段6 窗口记忆 + 自动备份轮转 + 托盘快速新建**
- 窗口位置/大小/最大化状态记忆恢复（settings.window.bounds）
- `autobackup.js`：每 6 小时自动备份到 `_data/backups`，保留 7 份轮转；设置页可立即备份/恢复历史自动备份
- 托盘菜单新增「快捷捕获（Ctrl+Alt+N）」

**阶段7 主题跟随系统 + 自定义强调色**
- 主题三态：跟随系统（实时响应）/ 浅色 / 深色，侧边栏按钮循环切换
- 设置页外观卡片：7 种预设强调色，实时生效并持久化（settings.app.accent）

**阶段8 ESLint + 多尺寸 .ico**
- 引入 ESLint 10 flat config，`npm run lint` 全绿（main/renderer 分别配置 Node/浏览器全局）
- 生成 7 尺寸 `assets/icon.ico`（16~256），electron-builder 改用 .ico 打包

**阶段9 冒烟全量扩展 + 打包 0.3.0**
- 冒烟新增断言：天气城市增删/预报天数、待办分类、剪贴板置顶、自动备份、强调色设置
- 版本升至 0.3.0，`npm run dist` 生成 `_cleanup\dist\个人工作台 Setup 0.3.0.exe`
- 打包态 exe 冒烟测试全绿

**遗留事项**
- 备份目录支持自定义（见下「增强批次二」）
- 强调色支持自由取色（见下「增强批次二」）

## 增强批次二 — 自定义备份目录 + 自由取色 ✅（2026-08-10，版本 0.3.1）

**已完成**
- 自动备份目录可自定义：`backup:getDir/setDir/resetDir` 三个 IPC；设置页「备份文件夹」可弹窗选择或恢复默认
- 强调色自由取色：外观卡片新增 `<input type="color">` 自定义取色，任意颜色持久化并实时生效（非预设色时预设圆点不点亮）
- 冒烟断言扩展：备份目录可读/可重置、自定义强调色持久化

**遗留事项**
- 无

## 功能增强 — 多番茄钟与每周统计 ✅（2026-08-10）

**已完成**
- 新表 `pomodoro_timers`（多钟）：名称/工作时长/短休/长休/长休间隔/排序；
  旧 `pomodoro_settings` 首次启动自动迁移为「默认钟」，不再依赖单行设置
- 主进程 `pomodoro.js`：钟的列表/新建/编辑/删除/切换当前钟；删除运行中的钟先停止并自动重选；
  当前钟记录在 settings 表 `pomodoro.activeTimer`；新增 `weeklyStats` 近 7 天完成数
- IPC：新增 `pomodoro:listTimers`、`pomodoro:createTimer`、`pomodoro:updateTimer`、
  `pomodoro:removeTimer`、`pomodoro:setActive`、`pomodoro:weeklyStats`；
  移除旧 `pomodoro:getSettings` / `pomodoro:saveSettings`
- 页面 `pages/pomodoro.js`：顶部钟条（点选切换/删除/内联新建）、当前钟设置卡片保存、
  近 7 天番茄柱状图；冒烟测试同步改为校验 timers/weekly
- 冒烟测试全绿（11 模块 + 多钟逻辑功能脚本验证通过）

**遗留事项**
- 迁移后旧 `pomodoro_settings` 表保留（空表，不再使用），数据无丢失

## 功能增强 — 设置页与一键数据清理 ✅（2026-08-10）

**已完成**
- 新增「设置」导航页（PAGES 第 12 项，今日总览快捷入口同步加入）：
  - **数据管理**：展示各表行数 +「一键清理可丢弃数据」（二次确认），清理范围为
    已完成待办、过期日程、全部番茄钟记录、全部剪贴板历史、已停用的单次提醒；
    笔记/便签/未完成待办不受影响，清理后返回各类删除条数
  - **备份恢复**：复用 `backup:create/restore`（原今日总览备份卡片保留）
  - **快捷键与说明**：Ctrl+K / Ctrl+Alt+N / Ctrl+S / Esc / 托盘说明
- 新增 IPC：`data:stats`、`data:clearTrash`
- 冒烟测试新增：建已完成待办+过期日程 → clearTrash → 断言删除成功且计数归零

**遗留事项**
- 清理动作本身不进回收站，不可撤销（已有二次确认兜底）

## 迭代 13 — 打包 ✅（2026-08-10）

**已完成**
- `electron-builder.yml` 调优确认：NSIS 安装包、输出 `_cleanup/dist`、可选安装目录、桌面快捷方式
- `package.json` 增加 `productName: 个人工作台`，打包态 userData 落到 `%APPDATA%\个人工作台`
- `npm run pack`：未打包目录 `win-unpacked`，better-sqlite3 经 @electron/rebuild 重建并自动
  放入 `app.asar.unpacked`
- `npm run dist`：生成安装包 `_cleanup\dist\个人工作台 Setup 0.1.0.exe`（约 104 MB）
- 打包版 exe 冒烟测试全绿（11 模块、CRUD、搜索、备份恢复全部通过），原生模块加载正常

**遗留事项**
- 安装包未做实机安装验证（需手动安装确认快捷方式/卸载）
- 未配置应用数字签名与自动更新（个人使用可不做）
- 图标为 256px PNG，未制作多尺寸 .ico（安装程序图标可用但非最佳）

## 迭代 12 — 横切能力 ✅（2026-08-10）

**已完成**
- 全局搜索 `Ctrl+K`：跨 待办/笔记/日程/快捷启动/便签/提醒 模糊搜索，弹层内 ↑↓ 选择、Enter 跳转、Esc 关闭
- 备份/恢复：`backup:create`（WAL 检查点后复制 .db）与 `backup:restore`（校验表结构后覆盖，
  恢复期间暂停 notifier/reminders/clipboard/pomodoro 写入器，结束后重启）；今日总览页新增数据备份卡片
- 托盘/桌面通知/深色主题/全局快捷键（Ctrl+Alt+N、Ctrl+K）此前各迭代已具备，本轮统一复核

**遗留事项**
- 搜索未索引剪贴板历史（噪声大，有意排除）
- 恢复备份不刷新已打开页面的旧数据（重新激活页面即刷新）

## 迭代 11 — 重复提醒 ✅（2026-08-10）

**已完成**
- 主进程 `reminders.js`：30s 扫描 + 桌面通知；四种类型
  - `interval` 每 N 分钟（距上次触发/创建计时）
  - `daily` 每天到点（当天未触发防重复）
  - `weekly` 每周固定周几到点（周一到周日=1..7）
  - `once` 单次到点触发后自动停用
- 页面 `pages/reminders.js`：新建（按类型动态表单）、启用/停用、删除
- 冒烟测试新增 reminders 创建/删除校验

**遗留事项**
- 无"下次触发时间"预览（可在横切能力期加）

## 迭代 10 — 快捷捕获便签 ✅（2026-08-10）

**已完成**
- 主进程 `capture.js`：全局热键 `Ctrl+Alt+N` 弹出右上角无边框置顶小窗（自动聚焦，可再次触发聚焦已有窗）
- 捕获窗 `capture.html/capture.js`：Enter 存为便签、Ctrl+Enter 存为待办（自动建 todos 并回填 todo_id）、Esc 关闭
- 页面 `pages/capture.js`：捕获历史列表、类型徽标、一键转待办、删除
- 冒烟测试新增 captures 创建/删除校验

**遗留事项**
- 快捷键不可改（可做成设置，见横切能力期）
- 小窗无防重复提交

## 迭代 9 — 番茄钟 ✅（2026-08-10）

**已完成**
- 主进程 `pomodoro.js`：1s 计时器跨页面运行，工作完成入库 pomodoro_records 并自动进入
  短/长休息（按今日完成数与 sessions_before_long 判断），结束弹桌面通知，每秒推送 `pomodoro:tick`
- IPC：`pomodoro:state`、`pomodoro:start(type)`、`pomodoro:stop`，+ 既有设置读写
- 页面 `pages/pomodoro.js`：大号倒计时、进度条（工作红/短休绿/长休蓝）、开始按钮、停止、
  今日完成数、时长/间隔设置
- 冒烟测试新增 pomodoro 状态与设置校验

**遗留事项**
- 记录无 begin/end 明细（同一行 started/ended 相同）
- 无历史统计图表（可在横切能力期做）

## 迭代 8 — 剪贴板历史 ✅（2026-08-10）

**已完成**
- 主进程 `clipboard.js`：1s 轮询系统剪贴板，非空且非连续重复则入库，上限 300 条自动裁剪；
  新条目推 `clipboard:update` 给渲染层
- IPC：`clipboard:copyBack`（写回剪贴板）、`clipboard:clear`（清空）；增删查用通用 CRUD
- 页面 `pages/clipboard.js`：历史列表（等宽字体、展开预览）、搜索、一键复制（带反馈）、单条删除、清空全部
- 冒烟测试新增 clipboard CRUD 校验

**遗留事项**
- 仅文本，不含图片/文件
- 启动应用前复制的内容不追溯

## 迭代 7 — 系统监控 ✅（2026-08-10）

**已完成**
- 主进程 `monitor.js`：CPU 采样差值计算、内存（os）、磁盘（fs.statfsSync 系统盘）、开机时长/主机/平台；
  每 2s 向渲染层推送 `monitor:tick`
- IPC `monitor:stats` 主动拉取；`main/index.js` 启动监控推送
- 页面 `pages/monitor.js`：CPU/内存/磁盘进度条（超标变色）、CPU 型号核数、内存/磁盘用量、系统信息
- 冒烟测试新增 monitor:stats 校验

**遗留事项**
- 磁盘仅系统盘；未做所有磁盘
- 无历史曲线（如需可存 samples 表）

## 迭代 6 — 快捷启动 ✅（2026-08-10）

**已完成**
- 主进程 IPC：`launcher:launch`（url→openExternal，app/file→openPath）、`launcher:pickFile`（系统文件选择框）
- 页面 `pages/launcher.js`：卡片网格、双击启动、搜索/分类过滤、弹窗新建/编辑（名称/类型/目标+浏览/分类）、
  类型徽标（应用/文件/网址）
- 冒烟测试新增 shortcuts CRUD 回环

**遗留事项**
- 卡片单点暂不启动（需双击），可在设置里改
- 未做图标提取（直接用类型徽标）

## 迭代 5 — 日程 ✅（2026-08-10）

**已完成**
- 主进程 `notifier.js`：30s 扫描当日到期事件，到提醒时间弹桌面通知，置 remind_triggered 防重复；
  `main/index.js` 设置 AppUserModelId（Windows 通知必需）
- 页面 `pages/calendar.js`：月视图（周一起始、今天/选中高亮、单格事件+更多）、左右分栏、
  弹窗新建/编辑/删除日程（标题/日期/全天/起止时间/颜色/提前提醒）、提醒重置
- 冒烟测试新增 events CRUD 回环

**遗留事项**
- 不支持重复事件（repeat_rule 字段预留未用）
- 月视图不跨月连续显示上/下月日期
- 通知仅在应用运行时触发（应用关闭则无提醒）

## 迭代 4 — 笔记 ✅（2026-08-10）

**已完成**
- 安装 `marked`（Markdown 解析）+ `dompurify`（XSS 消毒），浏览器版 vendor 到 `src/renderer/lib/`
- 页面 `pages/notes.js`：左右分栏（列表/编辑器）、编辑/分屏/预览三模式、标题+标签（逗号分隔）、
  搜索过滤（标题/内容/标签）、置顶排序、新建/保存(Ctrl+S)/删除、切换时自动保存、dirty 保存按钮高亮
- Markdown 预览经 DOMPurify 消毒后渲染；样式含完整 md 排版（标题/代码/表格/引用/图片）
- 冒烟测试新增笔记 CRUD 回环 + marked/purify 全局检查

**遗留事项**
- 无回收站（删除即物理删除，迭代 12 横切能力可考虑软删除）
- 不支持图片粘贴/附件
- 编辑器为纯文本 textarea（非所见即所得）

## 迭代 3 — 天气农历 ✅（2026-08-10）

**已完成**
- 安装 `lunar-javascript`（纯 JS 农历库，主进程使用，无原生编译）
- 主进程 `src/main/weather.js`：open-meteo 天气（地理编码/预报）+ IP 自动定位（ipwho.is）+
  lunar-javascript 农历/干支/节日/法定节假日 + 30 分钟缓存（weather_cache 表）
- IPC：`weather:get`（刷新拉取）、`weather:getCached`（只读缓存，今日总览用）、`weather:setCity`
- 页面 `pages/weather.js`：城市设置、今日天气卡（温度/体感/风速/高低）、农历卡（日期/干支/节日/法定休班）
- 今日总览天气卡接入真实天气+农历（未设置城市时提示）
- 冒烟测试验证 `weather` 模块注册正常

**遗留事项**
- 天气仅今天（forecast_days=1），未做多天预报
- 城市一经 IP 自动定位后不写回 settings（每次重新定位，行为可接受）
- 网络异常时优雅降级为缓存/提示

## 迭代 2 — 今日总览 ✅（2026-08-10）

**已完成**
- 主进程新增 `dashboard:overview` 聚合 IPC：一次返回今日待办统计（进行中/今日到期/逾期/今日完成）、
  今日到期待办列表、今日日程、今日番茄完成数
- 页面 `pages/dashboard.js`：日期星期、4 张统计卡片、今日待办、今日日程、番茄钟、天气占位、快捷入口
- `app.js` 暴露 `window.App.switchPage`，快捷入口可跳转任意模块
- 冒烟测试新增 dashboard 校验；`window.Modules` 现含 dashboard

**遗留事项**
- 天气/农历卡片为占位（迭代 3 填充）
- 番茄钟数据需迭代 9 完成后才有真实数据
- 快捷入口跳转目标模块多为占位页

## 迭代 1 — 待办模块 ✅（2026-08-10）

**已完成**
- 渲染层模块机制：app.js 增加页面激活（`window.Modules[id].activate`），已开发页填充内容、未开发页占位
- 页面 `pages/todos.js`：添加（含优先级/备注/截止日期）、勾选完成、内联编辑、删除、
  过滤（全部/进行中/已完成）、完成统计、逾期标红
- 样式：工具栏/过滤栏/待办列表/优先级三色/逾期红，均复用 CSS 变量适配深色主题
- 冒烟测试升级：新增渲染层端到端检查（加载页面→验证 api 桥与模块注册→CRUD 回环建改删）
- 新增根目录 `开发流程.md`（模块开发四步法/验证/完成标准/文档维护）

**遗留事项**
- 待办搜索、批量操作、排序拖拽（后续迭代按需）
- 过期提醒通知（依赖迭代 12 的通知能力）

## 迭代 0 — 脚手架 ✅（2026-08-10）

**已完成**
- 初始化 npm 项目，安装 electron 43 / electron-builder / better-sqlite3 / @electron/rebuild
- better-sqlite3 已针对 Electron 重建（`npm run rebuild` 通过）
- 目录结构、主进程入口（窗口 + --smoke 冒烟测试）、托盘、preload IPC 桥
- 通用 CRUD 工厂 `registerCrud`，已接入 7 张业务表
- sqlite 初始化 + 全量表结构 schema.sql（11 模块的表一次建齐）
- 渲染层骨架：侧边栏导航 11 模块、页面切换、深色/浅色主题切换、DB 状态徽标
- 文档：AGENTS.md、DATA_SCHEMA.md、IPC_API.md、PROGRESS.md
- 生成图标 assets/icon.png(256)、assets/tray.png(32)
- 下载缓存统一收拢到 `_downloads/`，可删除构建产物统一到 `_cleanup/`
  （.npmrc 指向 npm-cache，setup.cmd 管理 electron/builder 缓存，builder 输出到 _cleanup/dist）
- 新建根目录 `架构.md`（架构总纲 + 决策记录 ADR）
- 应用运行时数据重定向：开发态 `userData` → 项目内 `_data/`（DB + Electron 缓存全在项目内），
  已清理历史污染 `%APPDATA%\workbench`；pack/dist 脚本前置 setup.cmd 锁定打包缓存

**遗留事项**
- electron-builder.yml 已建基础配置（NSIS 安装包，输出 _cleanup/dist），详细调优留到迭代 13
- `.gitignore` 已配置（node_modules、_downloads、_cleanup）
- 各模块页面均为占位（见模块清单状态）

## 待办（迭代顺序）

1. ~~**待办** — 页面：增删改查、优先级、截止日期、完成状态、过滤~~ ✅
2. ~~**今日总览** — 聚合今日待办/日程/番茄状态，快捷入口~~ ✅
3. ~~**天气农历** — 天气接口 + 农历/节假日展示~~ ✅
4. ~~**笔记** — Markdown 编辑/预览、标签、搜索、置顶~~ ✅
5. ~~**日程** — 月视图、事件增删改、到期提醒通知~~ ✅
6. ~~**快捷启动** — 快捷方式管理、双击启动外部程序/打开文件/URL~~ ✅
7. ~~**系统监控** — CPU/内存/磁盘实时采集~~ ✅
8. ~~**剪贴板** — 监听复制、历史列表、回粘贴、搜索~~ ✅
9. ~~**番茄钟** — 计时、自定义时长、结束通知~~ ✅
10. ~~**快捷捕获** — 全局热键弹窗秒存便签~~ ✅
11. ~~**重复提醒** — 自定义周期提醒（每小时/每天/每周）~~ ✅
12. ~~**横切能力** — 全局搜索 Ctrl+K / 深色主题 / 备份恢复 / 托盘 / 桌面通知 / 全局快捷键~~ ✅
13. ~~**打包** — electron-builder 生成安装包~~ ✅

---

全部 11 个模块 + 横切能力 + 打包均已完成。后续维护见各文档「遗留事项」。

## 增强批次三 — 效率增强四连 ✅（2026-08-13，版本 0.4.0）

1. **日程重复事件** — events 表新增 `repeat_rule`；新增 `src/main/recurrence.js`（occurrence 生成）；
   日历月视图/今日视图/搜索/仪表盘联动，仅显示当日该发生的实例；通知按实例时间触发；数据清理跳过重复事件
2. **待办手动排序** — todos 表新增 `sort_order`；「手动排序」模式支持拖拽调整顺序并持久化
3. **笔记 Markdown 导入/导出** — 单篇导出（存为 .md）、全部导出（按目录）、批量导入（多选 .md）
4. **剪贴板智能分类** — clipboard_history 新增 `tag` 列；`src/main/tag.js` 规则化分类
   （链接/邮箱/手机号/日期/代码/短文本/普通文本…）；页面标签栏过滤 + 新条目自动打标
5. **快捷捕获增强** — captures 新增 `attachment`（图片附件绝对路径）与 `color` 列；
   捕获窗支持粘贴图片直接存为图片便签（存至 userData/attachments）、文本按 红/橙/黄/绿/蓝/紫 开头自动配色
6. **天气农历增强** — 农历卡片新增黄历「宜/忌」（lunar-javascript getDayYi/Ji）

**验证**：`npm run lint` 0 错误 0 警告；`npx electron . --smoke` 通过。

**遗留事项**

- 渲染层交互（拖拽排序、图片粘贴、导入导出对话框）建议 `npm start` 手动回归
- 剪贴板 tag 规则后续可按需扩充（如 银行卡号、JSON 等）

## 问题与决策记录

- （无）

## 开源发布准备 ✅（2026-12-10，版本 0.4.0）

**已完成**
- 冒烟测试隔离与断言：`--smoke` 改用系统临时 `userData`，不再清空 `_data/`；
  新增 22 项端到端断言、60s 超时与失败退出码；新增 `npm test`
- 安全加固：窗口 `sandbox: true`；`will-navigate` / `setWindowOpenHandler` 统一交给系统浏览器；
  `launcher:launch` 仅允许 http/https 并校验 URL
- 新增 `LICENSE`（MIT）、`THIRD_PARTY_NOTICES.md`、
  `.github/workflows/ci.yml`（Windows CI：lint + smoke + 未打包构建）
- README 重写为中文主文档 + `README.en.md`：徽章、截图、架构图、隐私说明、已知限制、Roadmap
- 新增 `scripts/screenshots.js` 与 `npm run screenshots`：演示数据自动生成 9 张截图到 `docs/screenshots/`
- `.gitignore` 补充 `*.db` / `*.sqlite` / `*.bak`，避免误提交运行时数据库
- 初始化 Git 仓库并按文件分组提交

**遗留事项**
- 安装包未签名、未接入自动更新（已在 README「已知限制」中说明）
- 截图脚本运行时会短暂显示应用窗口，属正常现象
- 渲染层错误处理仍偏少（150 处 IPC 调用仅 2 处 try/catch），后续可加全局错误提示

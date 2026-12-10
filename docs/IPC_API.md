# IPC API

> 渲染进程一律通过 `window.api.invoke(channel, ...args)` 调用主进程。
> 主进程推送使用 `window.api.on(channel, callback)`，返回取消订阅函数。
> 通用 CRUD 由 `registerCrud(module, table, searchable)` 工厂生成（见 `src/main/ipc/index.js`）。

## 通用 CRUD 通道（每个模块一套）

以下以 todos 为例，notes/events/shortcuts/clipboard/captures/reminders 同构。

| 通道 | 参数 | 返回 |
|---|---|---|
| `todos:list` | (filter?) | 全部记录数组（按 id 倒序） |
| `todos:create` | (data: Object) | 新记录对象 |
| `todos:update` | (id, data: Object) | 更新后记录对象 |
| `todos:remove` | (id) | `{ ok: true }` |

已注册模块对照表：

| 通道前缀 | 数据表 |
|---|---|
| `todos` | todos |
| `notes` | notes |
| `events` | events |
| `shortcuts` | shortcuts |
| `clipboard` | clipboard_history |
| `captures` | captures |
| `reminders` | reminders |

## 基础通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `app:info` | — | `{ version, platform, userData, dbPath }` |
| `db:ping` | — | `{ ok, settings }`（settings 表行数） |

## 设置通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `settings:get` | (key) | value 字符串或 null |
| `settings:set` | (key, value) | `{ ok: true }` |

## 番茄钟通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `pomodoro:state` | — | `{ running, type, total, remaining, finishedWork, timerId, timerName }` |
| `pomodoro:start` | (type: work/short_break/long_break) | 最新状态对象 |
| `pomodoro:stop` | — | 最新状态对象 |
| `pomodoro:listTimers` | — | 钟数组（含 `active` 布尔，按 sort_order 排序） |
| `pomodoro:createTimer` | (data: { name, work_minutes, short_break_minutes, long_break_minutes, sessions_before_long }) | `{ ok, id }`，自动设为当前钟 |
| `pomodoro:updateTimer` | (id, data) | `{ ok: true }` |
| `pomodoro:removeTimer` | (id) | `{ ok: true }`，删除当前运行钟会先停止；删除后自动重选当前钟 |
| `pomodoro:setActive` | (id) | 布尔 |
| `pomodoro:weeklyStats` | — | 近 7 天（含今天）`[{ day:'MM-DD', date, count }]` |
| `pomodoro:tick` | （主进程推送） | 每秒推送最新状态对象 |

## 今日总览通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `dashboard:overview` | — | 聚合对象：`{ today, todos:{pending,dueToday,overdue,doneToday,todayTodos,recentTodos}, events, pomodoro:{doneToday}, weather, weatherError, lunar }` |

## 搜索 / 备份通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `search:all` | (q: string) | 分组结果：`{ todos[], notes[], events[], shortcuts[], captures[], reminders[] }`（LIKE 模糊，每组限 8 条；不含剪贴板） |
| `backup:create` | (targetPath?) | 有 path 直接写该文件；无则弹保存对话框。返回 `{ ok, path }` 或 `{ canceled }` |
| `backup:restore` | (srcPath?) | 有 path 直接恢复；无则弹打开对话框。校验表结构后覆盖 DB，期间暂停定时写入器。返回 `{ ok }` 或 `{ ok:false, error }` 或 `{ canceled }` |
| `backup:list` | — | 自动备份列表 `[{ name, path }]`（最多 7 份，倒序） |
| `backup:autoCreate` | — | 立即执行一次自动备份 `{ ok, path }` |
| `backup:getDir` | — | 当前自动备份文件夹路径（无自定义时为默认目录） |
| `backup:setDir` | — | 弹文件夹选择框；返回 `{ ok, dir }` 或 `{ canceled }` |
| `backup:resetDir` | — | 恢复默认备份目录 `{ ok, dir }` |

## 数据统计 / 清理通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `data:stats` | — | `{ todos, notes, events, shortcuts, clipboard_history, captures, reminders, pomodoro_records }`（各表行数） |
| `data:clearTrash` | — | `{ ok, removed:{ todos, events, pomodoro_records, clipboard_history, reminders } }`（各表删除条数）。范围：已完成待办、过期日程、全部番茄记录与剪贴板历史、已停用单次提醒。重复日程（repeat_rule 非 none）不删 |

## 扩展功能通道（增强批次三）

| 通道 | 参数 | 返回 |
|---|---|---|
| `todos:update` 支持 `sort_order` | (id, { sort_order }) | 手动排序持久化（页面拖拽后按显示顺序写 0..n） |
| `notes:export` | (id) | 弹保存对话框导出单篇为 .md。`{ ok, path }` 或 `{ canceled }` 或 `{ ok:false, error }` |
| `notes:exportAll` | — | 弹目录选择框，全部笔记逐个写入 .md（重名自动追加 -1/-2）。`{ ok, count, files[] }` |
| `notes:import` | — | 弹打开对话框（多选 .md/.markdown/.txt），逐文件建笔记（标题=文件名）。`{ ok, count }` |
| `clipboard:tags` | — | 标签分布 `[{ tag, count }]`（按条数倒序） |
| `clipboard:tagAll` | — | 为所有未打标签的历史补打标签 `{ ok, count }` |
| `captures:saveImage` | (buffer: Uint8Array, name) | 保存图片到 `userData/attachments`，插入 `kind='image'` 记录。`{ ok, path, id }` |

## 天气农历通道

| 通道 | 参数 | 返回 |
|---|---|---|
| `weather:get` | (opts?: { city, days }) | `{ weather:{city,temp,feels,wind,code,text,high,low,daily[]} \| null, error, lunar }`（daily 为未来 N 天预报数组；lunar 含 `text/ganzhi/festivals/jieqi/yi/ji/holiday/isWork`，`yi/ji` 为黄历宜忌数组） |
| `weather:getCached` | (opts?) | 同上，但只读缓存、不发网络请求（今日总览用） |
| `weather:getCity` | — | 当前城市名 |
| `weather:setCity` | (city) | `{ ok }`，设为当前并加入列表 |
| `weather:listCities` | — | 城市列表数组 |
| `weather:addCity` | (city) | `{ ok }` |
| `weather:removeCity` | (city) | `{ ok }`，删除当前城市后自动切换到列表首项 |
| `weather:setDays` | (n: 7/15) | `{ ok }` |
| `weather:getDays` | — | 预报天数 |

# 数据结构（DATA_SCHEMA）

> 定义文件：`src/db/schema.sql`，全部建表语句幂等。数据库文件位于
> `app.getPath('userData')/workbench.db`（Windows 一般为 `%APPDATA%/workbench/workbench.db`）。

时间统一 `datetime('now','localtime')`，格式 `YYYY-MM-DD HH:MM:SS`；日期字段 `YYYY-MM-DD`，时刻字段 `HH:MM`。

## settings — 全局设置

| 字段 | 类型 | 说明 |
|---|---|---|
| key | TEXT PK | 设置名 |
| value | TEXT | 设置值（字符串） |

## todos — 待办/任务

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| title | TEXT | 标题 |
| note | TEXT | 备注 |
| priority | INTEGER | 0低 1中 2高，默认1 |
| due_date | TEXT | 截止日期 YYYY-MM-DD，可空 |
| category | TEXT | 分类（可空，页面支持分类过滤与批量操作） |
| status | INTEGER | 0未完成 1已完成 |
| completed_at | TEXT | 完成时间 |
| sort_order | INTEGER | 排序 |
| created_at / updated_at | TEXT | 创建/更新时间 |

## notes — 笔记

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| title | TEXT | 标题 |
| content | TEXT | Markdown 内容 |
| tags | TEXT | 逗号分隔标签 |
| pinned | INTEGER | 0/1 置顶 |
| created_at / updated_at | TEXT | |

## events — 日程

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| title | TEXT | 标题 |
| date | TEXT | 日期 YYYY-MM-DD |
| start_time / end_time | TEXT | 起止时刻 HH:MM |
| all_day | INTEGER | 0/1 全天 |
| color | TEXT | 颜色 #rrggbb |
| remind_before | INTEGER | 提前 N 分钟提醒 |
| remind_triggered | INTEGER | 是否已提醒 |
| repeat_rule | TEXT | none/daily/weekly/monthly |
| created_at | TEXT | |

## shortcuts — 快捷启动

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT | 显示名 |
| target | TEXT | 程序路径 / 文件路径 / URL |
| type | TEXT | app / file / url |
| category | TEXT | 分类 |
| created_at | TEXT | |

## clipboard_history — 剪贴板历史

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| content | TEXT | 复制内容 |
| type | TEXT | text（暂只支持文本） |
| tag | TEXT | 智能分类标签（链接/邮箱/手机号/日期/代码/短文本/普通文本…） |
| pinned | INTEGER | 0/1 置顶 |
| created_at | TEXT | |

## captures — 快捷捕获便签

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| content | TEXT | 内容 |
| kind | TEXT | note（想法）/ todo（转待办）/ image（图片附件） |
| todo_id | INTEGER | kind=todo 时对应 todos.id |
| attachment | TEXT | 图片附件绝对路径（kind=image 时使用，存于 userData/attachments） |
| color | TEXT | 颜色标签 #rrggbb（文本以 红/橙/黄/绿/蓝/紫 等开头自动识别） |
| deleted_at | TEXT | 软删除 |
| created_at | TEXT | |

## reminders — 重复提醒

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| message | TEXT | 提醒内容 |
| repeat_type | TEXT | once / interval / daily / weekly |
| interval_minutes | INTEGER | interval 用：间隔分钟 |
| time | TEXT | daily/weekly 用：HH:MM |
| weekday | INTEGER | weekly 用：1-7（周一=1） |
| enabled | INTEGER | 0/1 |
| last_triggered | TEXT | 上次触发时间 |
| created_at | TEXT | |

## pomodoro_timers — 番茄钟（多钟）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT | 钟的名称，默认「番茄钟」 |
| work_minutes | INTEGER | 工作时长，默认25 |
| short_break_minutes | INTEGER | 短休息，默认5 |
| long_break_minutes | INTEGER | 长休息，默认15 |
| sessions_before_long | INTEGER | 几个工作段后长休息，默认4 |
| sort_order | INTEGER | 排序 |
| created_at | TEXT | |

> 首次启动（或 pomodoro_timers 为空时）自动用旧 `pomodoro_settings`（若存在）创建
> 「默认钟」并设为当前钟。当前选中钟保存在 `settings` 表 `pomodoro.activeTimer`。

## pomodoro_records — 番茄钟记录

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| type | TEXT | work / short_break / long_break |
| started_at / ended_at | TEXT | 起止时间 |

## weather_cache — 天气缓存（按城市）

| 字段 | 类型 | 说明 |
|---|---|---|
| city | TEXT PK | 城市名 |
| json | TEXT | 天气数据 JSON（含 daily 预报数组） |
| updated_at | TEXT | 缓存时间 |

> 旧版单行（id=1）结构启动时自动迁移为按城市主键。设置项：`weather.city`（当前城市）、
> `weather.cities`（城市列表 JSON）、`weather.days`（预报天数 7/15）。

<div align="center">

<img src="assets/icon.png" width="96" alt="Personal Workbench" />

# Personal Workbench

**A local-first desktop productivity suite: todos, notes, calendar, Pomodoro, clipboard history and weather — all data stays in a local SQLite file.**

[![Electron](https://img.shields.io/badge/Electron-43-47848f?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?logo=windows&logoColor=white)](#known-limitations)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.4.1-4f8cff)](../../releases)
[![CI](https://github.com/Bread2233/personal-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/Bread2233/personal-workbench/actions/workflows/ci.yml)

[中文](README.md) | [English](README.en.md)

</div>

![Dashboard](docs/screenshots/dashboard.png)

## Highlights

- **Local-first** — one SQLite file, works offline, no account, no cloud, no telemetry.
- **One window for the day** — dashboard aggregates todos, events, Pomodoro progress, weather and the Chinese lunar calendar.
- **Desktop-native** — global search (`Ctrl+K`), quick capture hotkey (`Ctrl+Alt+N`), tray, native notifications, window state restore.
- **Your data is portable** — one-click DB backup/restore, rotating auto-backups, Markdown import/export for notes.

## Modules

| Module | What it does |
|---|---|
| **Dashboard** | Today's todo stats, priority list, events, Pomodoro progress, weather/lunar, quick links |
| **Todos** | Categories, priorities, due dates, drag-and-drop ordering, batch actions, overdue highlight, trash |
| **Notes** | Markdown edit/split/preview, tags, search, pin, `.md` import/export, trash |
| **Calendar** | Month/list view, color labels, reminders, recurring events (daily/weekly/monthly), trash |
| **Launcher** | Cards for apps / files / URLs, categories, search, double-click to launch |
| **Monitor** | CPU sampling, memory, disk, uptime, refreshed every 2s |
| **Clipboard** | Auto history, search, pin, copy back, smart tags (link/email/code…) |
| **Pomodoro** | Multiple timers, custom durations, short/long breaks, 7-day stats, notifications |
| **Quick capture** | `Ctrl+Alt+N` mini window; Enter → note, Ctrl+Enter → todo; paste images |
| **Reminders** | Once / interval / daily / weekly, desktop notifications |
| **Weather & lunar** | Multiple cities, 7/15-day forecast, lunar date, solar terms, almanac, holidays |
| **Settings** | Three-state theme, accent color, backup/restore, auto-backup folder, data stats/cleanup, trash |

Cross-cutting: global search `Ctrl+K`, system/light/dark theme, custom accent color, tray, notifications, single instance, window bounds memory.

## Screenshots

| Todos | Notes |
|---|---|
| ![Todos](docs/screenshots/todos.png) | ![Notes](docs/screenshots/notes.png) |

| Calendar | Pomodoro |
|---|---|
| ![Calendar](docs/screenshots/calendar.png) | ![Pomodoro](docs/screenshots/pomodoro.png) |

| Weather & lunar | Dark theme |
|---|---|
| ![Weather](docs/screenshots/weather.png) | ![Dark](docs/screenshots/dashboard-dark.png) |

> Screenshots are generated from demo data by `npm run screenshots`; they never touch your real database.

## Tech stack

- **Electron 43** (Node 24 runtime) + vanilla HTML/CSS/JS — no framework, no bundler
- **better-sqlite3** for synchronous SQLite access, exclusively in the main process
- **marked + DOMPurify** for sanitized Markdown rendering
- **lunar-javascript** for the Chinese lunar calendar
- **electron-builder** for the Windows NSIS installer

## Getting started

Requires Node.js 22+ (22/24 recommended).

```bash
npm install        # install dependencies
npm run rebuild    # rebuild better-sqlite3 for Electron (required once)
npm start          # launch the app
```

### Commands

| Command | Description |
|---|---|
| `npm start` | Launch the app |
| `npm run lint` | ESLint |
| `npm test` | Unit tests + smoke test (temp database, 23 end-to-end assertions), non-zero exit on failure |
| `npm run test:unit` | Unit tests only (`node --test`: recurrence rules and clipboard auto-tagging) |
| `npm run test:e2e` | Smoke test only (`electron . --smoke`) |
| `npm run screenshots` | Regenerate `docs/screenshots/` with demo data |
| `npm run rebuild` | Rebuild native modules |
| `npm run pack` | Unpacked build into `_cleanup/dist` |
| `npm run dist` | Build the Windows installer |

## Architecture & security

```mermaid
flowchart LR
  UI["Renderer<br/>vanilla HTML / CSS / JS"] -->|window.api.invoke| P["preload<br/>contextBridge"]
  P --> M["Main process IPC"]
  M --> DB[("SQLite<br/>local file")]
  M --> OS["Tray / notifications / hotkeys"]
  M --> NET["Open-Meteo / ipwho.is"]
```

- All data access happens in the main process; the renderer only uses IPC.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and a restrictive CSP.
- In-app links open in the system browser; the app window cannot be navigated away.
- Column names come from a `PRAGMA table_info` allow-list and every value is parameterized.
- Backups are validated before restore; background writers are paused during restore.

### Data locations

| Case | Path |
|---|---|
| Development | `_data/workbench.db` inside the repo |
| Installed | `%APPDATA%\个人工作台\workbench.db` |
| Auto backups | `userData/backups/` by default (configurable, 7 kept) |

## Privacy

No account, no sync, no analytics, no crash reporting. Clipboard history stays in the local SQLite file and can be cleared at any time. Only weather/geolocation requests reach Open-Meteo and ipwho.is, and they never include local data.

## Known limitations

- **Windows only** for now (NSIS installer).
- The installer is **unsigned**; SmartScreen may warn about an unknown publisher.
- No auto-update yet.
- Clipboard history is text-only.

## Roadmap

- [ ] Clipboard images / files
- [ ] System monitor history charts
- [ ] Monthly Pomodoro trends and export
- [ ] Configurable keyboard shortcuts
- [ ] JSON / CSV import & export
- [ ] Auto-update and code signing
- [ ] macOS / Linux support

## Contributing

Issues and pull requests are welcome. Before submitting:

```bash
npm run lint
npm test
```

For renderer interaction changes, please also run `npm start` and verify manually.

## License

[MIT](LICENSE). Third-party components and data sources are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

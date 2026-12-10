# 第三方组件与数据来源

本项目使用了以下开源组件与外部服务，特此致谢。

## 运行时依赖

| 组件 | 用途 | 许可证 |
|---|---|---|
| [Electron](https://www.electronjs.org/) | 桌面应用运行时 | MIT |
| [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | 本地 SQLite 数据库 | MIT |
| [marked](https://github.com/markedjs/marked) | Markdown 解析 | MIT |
| [DOMPurify](https://github.com/cure53/DOMPurify) | HTML 消毒（防 XSS） | Apache-2.0 OR MPL-2.0 |
| [lunar-javascript](https://github.com/6tail/lunar-javascript) | 农历、干支、黄历宜忌 | MIT |

## 开发依赖

| 组件 | 用途 | 许可证 |
|---|---|---|
| [electron-builder](https://www.electron.build/) | Windows 安装包构建 | MIT |
| [@electron/rebuild](https://github.com/electron/rebuild) | 原生模块重编译 | MIT |
| [ESLint](https://eslint.org/) | 代码检查 | MIT |

## 外部数据服务

- **天气数据**：[Open-Meteo](https://open-meteo.com/)。数据以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供；
  免费接口仅限非商业用途，商业使用需遵守其订阅条款。
- **IP 定位**：[ipwho.is](https://ipwho.is/)，仅在未设置城市时用于自动定位。
- **地理编码**：Open-Meteo Geocoding API。

应用只在获取天气/定位时访问上述服务，不会上传本地数据。

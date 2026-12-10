const { Tray, Menu, app, nativeImage } = require('electron');
const path = require('path');
const capture = require('./capture');

let tray = null;

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', '..', 'assets', 'tray.png'));
  tray = new Tray(icon);
  tray.setToolTip('个人工作台');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '打开工作台', click: () => app.emit('show-main-window') },
      { type: 'separator' },
      { label: '快捷捕获（Ctrl+Alt+N）', click: () => capture.createWindow() },
      { type: 'separator' },
      { label: '退出', click: () => app.quit() },
    ])
  );
  tray.on('click', () => app.emit('show-main-window'));
  return tray;
}

module.exports = { createTray };

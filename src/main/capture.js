const { globalShortcut, BrowserWindow, screen } = require('electron');
const path = require('path');

let win = null;

function createWindow() {
  if (win && !win.isDestroyed()) {
    win.show();
    win.focus();
    return win;
  }
  const area = screen.getPrimaryDisplay().workArea;
  const width = 400;
  const height = 280;
  win = new BrowserWindow({
    width,
    height,
    x: area.x + area.width - width - 24,
    y: area.y + 36,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    title: '快捷捕获',
    backgroundColor: '#1d2128',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'capture.html'));
  win.on('closed', () => {
    win = null;
  });
  return win;
}

function registerHotkey() {
  globalShortcut.register('CommandOrControl+Alt+N', createWindow);
}

module.exports = { registerHotkey, createWindow };

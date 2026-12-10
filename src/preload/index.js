const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // 调用主进程 handler：window.api.invoke('todos:list') / ('todos:create', {...})
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),

  // 订阅主进程推送：window.api.on('channel', payload => ...)，返回取消订阅函数
  on: (channel, callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});

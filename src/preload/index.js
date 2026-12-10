const { contextBridge, ipcRenderer } = require('electron');

// 统一的失败上报：主进程 handler 抛错时，先把可读信息转发给渲染层做轻提示，再把原异常抛回去
function invoke(channel, ...args) {
  return ipcRenderer.invoke(channel, ...args).catch((err) => {
    try {
      ipcRenderer.send('app:ipc-error', {
        channel: String(channel),
        message: err && err.message ? String(err.message) : String(err),
      });
    } catch {
      /* 上报失败不影响原有调用语义 */
    }
    throw err;
  });
}

contextBridge.exposeInMainWorld('api', {
  // 调用主进程 handler：window.api.invoke('todos:list') / ('todos:create', {...})
  invoke,

  // 订阅主进程推送：window.api.on('channel', payload => ...)，返回取消订阅函数
  on: (channel, callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});

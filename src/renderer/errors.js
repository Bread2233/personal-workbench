// 渲染层统一错误提示：IPC 失败与未捕获异常都收敛到右下角轻提示，不打断当前操作
(function () {
  const LABELS = {
    dashboard: '今日总览',
    todos: '待办',
    notes: '笔记',
    events: '日程',
    shortcuts: '快捷启动',
    monitor: '系统监控',
    clipboard: '剪贴板',
    pomodoro: '番茄钟',
    captures: '便签',
    reminders: '提醒',
    weather: '天气',
    settings: '设置',
    backup: '备份',
    autobackup: '自动备份',
    search: '全局搜索',
    db: '数据库',
    app: '应用',
  };

  const MAX_TOASTS = 4;
  const DEDUPE_MS = 1500;
  const TTL_MS = 5000;

  let host = null;
  let lastMessage = '';
  let lastAt = 0;

  function isDuplicate(message) {
    const now = Date.now();
    const dup = message === lastMessage && now - lastAt < DEDUPE_MS;
    lastMessage = message;
    lastAt = now;
    return dup;
  }

  function ensureHost() {
    if (host && host.isConnected) return host;
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'toast-host';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    (document.body || document.documentElement).appendChild(host);
    return host;
  }

  // toast('已备份', 'success') / toast('保存失败', 'error')
  function toast(message, type = 'error') {
    const box = ensureHost();
    const item = document.createElement('div');
    item.className = 'toast toast-' + type;

    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = String(message);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast-close';
    close.title = '关闭';
    close.textContent = '×';

    let done = false;
    const remove = () => {
      if (done) return;
      done = true;
      item.classList.add('toast-out');
      setTimeout(() => item.remove(), 180);
    };
    close.addEventListener('click', remove);

    item.append(text, close);
    box.appendChild(item);
    while (box.children.length > MAX_TOASTS) box.firstElementChild.remove();
    setTimeout(remove, TTL_MS);
    return remove;
  }

  function cleanMessage(err) {
    return String((err && err.message) || err || '')
      .replace(/^Error invoking remote method '[^']*':\s*/, '')
      .replace(/^Error:\s*/, '')
      .trim();
  }

  function describe(channel) {
    const mod = String(channel || '').split(':')[0];
    return LABELS[mod] || mod || '操作';
  }

  function report(channel, err) {
    const message = cleanMessage(err) || '未知错误';
    console.error('[ipc]', channel, err);
    if (isDuplicate(message)) return;
    toast(`${describe(channel)}失败：${message}`, 'error');
  }

  if (window.api && typeof window.api.on === 'function') {
    window.api.on('app:ipc-error', (payload) => {
      if (!payload) return;
      report(payload.channel, payload.message);
    });
  }

  // 页面里 await 未包 try/catch 的调用走到这里，同样给出提示而不是静默失败
  window.addEventListener('unhandledrejection', (event) => {
    const message = cleanMessage(event && event.reason);
    if (!message || isDuplicate(message)) return;
    toast(`操作失败：${message}`, 'error');
  });

  window.addEventListener('error', (event) => {
    if (!event || !event.message || event.target !== window) return;
    if (isDuplicate(event.message)) return;
    toast(`页面出错：${event.message}`, 'error');
  });

  window.toast = toast;
})();

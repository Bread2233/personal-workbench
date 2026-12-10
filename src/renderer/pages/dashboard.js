(function () {
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  const WMO_EMOJI = {
    0: '☀️',
    1: '🌤️',
    2: '⛅',
    3: '☁️',
    45: '🌫️',
    48: '🌫️',
    51: '🌦️',
    53: '🌦️',
    55: '🌧️',
    61: '🌧️',
    63: '🌧️',
    65: '🌧️',
    71: '🌨️',
    73: '🌨️',
    75: '❄️',
    77: '🌨️',
    80: '🌦️',
    81: '🌧️',
    82: '⛈️',
    85: '🌨️',
    86: '🌨️',
    95: '⛈️',
    96: '⛈️',
    99: '⛈️',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function priLabel(v) {
    return v === 2 ? '高' : v === 0 ? '低' : '中';
  }

  function timeLabel(e) {
    return e.all_day ? '全天' : e.start_time || '—';
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return '夜深了';
    if (h < 9) return '早上好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function weatherEmoji(code) {
    return WMO_EMOJI[code] || '🌡️';
  }

  async function activate() {
    const data = await window.api.invoke('dashboard:overview');
    const body = document.getElementById('body-dashboard');
    if (!body) return;
    const now = new Date();

    const statCards = [
      { label: '进行中', value: data.todos.pending, icon: '📋', cls: 'blue' },
      { label: '今日到期', value: data.todos.dueToday, icon: '⏰', cls: 'orange' },
      { label: '已逾期', value: data.todos.overdue, icon: '⚠️', cls: 'red' },
      { label: '今日完成', value: data.todos.doneToday, icon: '✅', cls: 'green' },
    ];

    const totalProgress = data.todos.doneToday + data.todos.pending;
    const pct = totalProgress ? Math.round((data.todos.doneToday / totalProgress) * 100) : 0;

    const lunarLine = data.lunar
      ? `农历${esc(data.lunar.text)}${data.lunar.holiday ? ' · ' + esc(data.lunar.holiday) : ''}`
      : '';

    const pomoGoal = 8;
    const pomoCnt = data.pomodoro.doneToday;
    const pomoPct = Math.min(1, pomoCnt / pomoGoal);
    const ringC = 2 * Math.PI * 52;

    const quickEntries = [
      ['todos', '待办', '⚡'],
      ['notes', '笔记', '📝'],
      ['calendar', '日程', '📅'],
      ['launcher', '快捷启动', '🚀'],
      ['pomodoro', '番茄钟', '🍅'],
      ['clipboard', '剪贴板', '📋'],
      ['capture', '便签', '📌'],
      ['reminders', '提醒', '🔔'],
      ['weather', '天气', '🌤'],
      ['monitor', '监控', '📊'],
      ['settings', '设置', '⚙️'],
    ];

    body.innerHTML = `
      <div class="dash-grid">
        <div class="dash-hero">
          <div class="dash-hero-main">
            <div class="dash-hero-greet">${greeting()}，欢迎回来</div>
            <div class="dash-hero-date">${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日</div>
            <div class="dash-hero-sub">星期${WEEKDAYS[now.getDay()]}${lunarLine ? ' · ' + lunarLine : ''}</div>
          </div>
          <div class="dash-hero-deco">📅</div>
        </div>

        ${statCards
          .map(
            (s) => `
          <div class="dash-card dash-stat ${s.cls}">
            <div class="dash-stat-icon">${s.icon}</div>
            <div class="dash-stat-value">${s.value}</div>
            <div class="dash-stat-label">${s.label}</div>
          </div>`
          )
          .join('')}

        <div class="dash-card dash-progress">
          <div class="dash-card-head">
            <span class="dash-card-title">今日进度</span>
            <span class="dash-progress-num">${data.todos.doneToday} / ${totalProgress}</span>
          </div>
          <div class="dash-progress-bar"><div class="dash-progress-fill" style="width:${pct}%"></div></div>
          ${
            data.todos.recentTodos && data.todos.recentTodos.length
              ? `<div class="dash-mini-title">优先待办</div><ul class="dash-list dash-mini">${data.todos.recentTodos
                  .slice(0, 3)
                  .map(
                    (t) => `
                  <li class="dash-item">
                    <span class="dash-pri p${t.priority}">${priLabel(t.priority)}</span>
                    <span class="dash-item-main">${esc(t.title)}</span>
                  </li>`
                  )
                  .join('')}</ul>`
              : ''
          }
        </div>

        <div class="dash-card">
          <div class="dash-card-head">
            <span class="dash-card-title">今日待办</span>
            <button class="mini-btn dash-more" data-goto="todos">全部</button>
          </div>
          ${
            data.todos.todayTodos.length
              ? `<ul class="dash-list">${data.todos.todayTodos
                  .map(
                    (t) => `
                  <li class="dash-item">
                    <span class="dash-pri p${t.priority}">${priLabel(t.priority)}</span>
                    <span class="dash-item-main">${esc(t.title)}</span>
                    ${t.category ? `<span class="dash-cat">${esc(t.category)}</span>` : ''}
                    <button class="mini-btn dash-focus" data-id="${t.id}" title="开始专注">⏱</button>
                  </li>`
                  )
                  .join('')}</ul>`
              : `<div class="dash-empty">今天没有到期待办 🎉</div>`
          }
        </div>

        <div class="dash-card">
          <div class="dash-card-head">
            <span class="dash-card-title">今日日程</span>
            <button class="mini-btn dash-more" data-goto="calendar">全部</button>
          </div>
          ${
            data.events.length
              ? `<ul class="dash-list">${data.events
                  .map(
                    (e) => `
                  <li class="dash-item dash-ev">
                    <span class="dash-dot" style="background:${esc(e.color || 'var(--accent)')}"></span>
                    <span class="dash-ev-time">${timeLabel(e)}</span>
                    <span class="dash-item-main">${esc(e.title)}</span>
                  </li>`
                  )
                  .join('')}</ul>`
              : `<div class="dash-empty">今天暂无日程</div>`
          }
        </div>

        <div class="dash-card dash-pomo">
          <div class="dash-card-title">番茄钟</div>
          <div class="dash-ring-wrap">
            <svg class="dash-ring" viewBox="0 0 120 120">
              <circle class="dash-ring-bg" cx="60" cy="60" r="52"></circle>
              <circle class="dash-ring-fg" cx="60" cy="60" r="52" style="stroke-dasharray:${ringC};stroke-dashoffset:${ringC * (1 - pomoPct)}"></circle>
            </svg>
            <div class="dash-ring-center">
              <span class="dash-ring-emoji">🍅</span>
              <span class="dash-ring-num">${pomoCnt}</span>
            </div>
          </div>
          <div class="dash-ring-label">今日番茄 · 目标 ${pomoGoal}</div>
        </div>

        <div class="dash-card">
          <div class="dash-card-title">天气 / 农历</div>
          ${
            data.weather
              ? `<div class="dash-wx-line">
                  <span class="dash-wx-emoji">${weatherEmoji(data.weather.code)}</span>
                  <span class="dash-wx-temp">${data.weather.temp}°</span>
                  <span class="dash-wx-text">${esc(data.weather.text)}</span>
                  <span class="dash-wx-city">${esc(data.weather.city)}</span>
                </div>
                <div class="dash-wx-sub">农历${esc(data.lunar.text)}${data.lunar.holiday ? ' · ' + esc(data.lunar.holiday) : ''}</div>`
              : `<div class="dash-empty">${data.weatherError ? esc(data.weatherError) : '设置城市后显示天气'}</div>`
          }
        </div>

        <div class="dash-card dash-quick">
          <div class="dash-card-title">快捷入口</div>
          <div class="dash-quick-grid">
            ${quickEntries
              .map(
                ([id, label, icon]) => `
              <button class="dash-quick-btn" data-goto="${id}">
                <span class="dash-quick-icon">${icon}</span>
                <span>${label}</span>
              </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="dash-card dash-backup-card">
          <div class="dash-card-title">数据备份</div>
          <div class="dash-backup">
            <button class="btn primary" id="btn-backup">备份数据</button>
            <button class="btn" id="btn-restore">恢复备份</button>
            <span class="dash-backup-msg" id="backup-msg"></span>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-goto]').forEach((b) => {
      b.addEventListener('click', () => window.App && window.App.switchPage(b.dataset.goto));
    });

    body.querySelectorAll('.dash-focus').forEach((b) => {
      b.addEventListener('click', async () => {
        await window.api.invoke('pomodoro:start', 'work');
        window.App && window.App.switchPage('pomodoro');
      });
    });

    const msg = body.querySelector('#backup-msg');
    const showMsg = (text, ok) => {
      msg.textContent = text;
      msg.style.color = ok ? 'var(--success)' : 'var(--danger)';
    };
    body.querySelector('#btn-backup').addEventListener('click', async () => {
      msg.textContent = '备份中…';
      const r = await window.api.invoke('backup:create');
      showMsg(r.canceled ? '' : r.ok ? `已备份：${r.path}` : '备份失败');
    });
    body.querySelector('#btn-restore').addEventListener('click', async () => {
      if (!window.confirm('恢复将覆盖当前全部数据，确定继续？')) return;
      msg.textContent = '恢复中…';
      const r = await window.api.invoke('backup:restore');
      showMsg(r.canceled ? '' : r.ok ? '恢复成功' : `恢复失败：${r.error || ''}`);
      if (r.ok) activate();
    });
  }

  window.Modules = window.Modules || {};
  window.Modules.dashboard = { activate };
})();

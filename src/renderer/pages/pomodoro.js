(function () {
  const TYPE_LABEL = { work: '工作', short_break: '短休息', long_break: '长休息' };
  let off = null;
  let state = null;
  let timers = [];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function activeTimer() {
    return timers.find((t) => t.active) || timers[0] || null;
  }

  function renderClock() {
    if (!state) return;
    const pct = state.total ? Math.round((state.remaining / state.total) * 100) : 0;
    const color = state.type === 'work' ? '#e5484d' : state.type === 'short_break' ? '#2fb344' : '#4f8cff';
    document.getElementById('po-time').textContent = fmt(state.remaining);
    document.getElementById('po-type').textContent = TYPE_LABEL[state.type] || state.type;
    document.getElementById('po-type').style.color = color;
    document.getElementById('po-bar-fill').style.width = pct + '%';
    document.getElementById('po-bar-fill').style.background = color;
    document.getElementById('po-done').textContent = `今日已完成 ${state.finishedWork} 个番茄`;
    document.querySelectorAll('.po-btn').forEach((b) => {
      b.classList.toggle('running', state.running && b.dataset.type === state.type);
    });
    document.querySelectorAll('.po-timer').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.id) === (activeTimer() || {}).id);
    });
  }

  async function refreshTimers() {
    timers = await window.api.invoke('pomodoro:listTimers');
  }

  function renderChart() {
    const box = document.getElementById('po-chart');
    if (!box) return;
    Promise.resolve()
      .then(() => window.api.invoke('pomodoro:weeklyStats'))
      .then((days) => {
        const max = Math.max(1, ...days.map((d) => d.count));
        box.innerHTML = days
          .map(
            (d) => `
          <div class="po-chart-col">
            <div class="po-chart-bar-wrap">
              <div class="po-chart-bar" style="height:${Math.round((d.count / max) * 100)}%"></div>
            </div>
            <div class="po-chart-count">${d.count}</div>
            <div class="po-chart-day">${esc(d.day)}</div>
          </div>`
          )
          .join('');
      });
  }

  async function build() {
    const body = document.getElementById('body-pomodoro');
    if (!body) return;
    const active = activeTimer();

    body.innerHTML = `
      <div class="po-wrap">
        <div class="po-timers" id="po-timers">
          ${timers
            .map(
              (t) => `
            <div class="po-timer${t.active ? ' active' : ''}" data-id="${t.id}">
              <span class="po-timer-name">${esc(t.name)}</span>
              <span class="po-timer-meta">${t.work_minutes}分 / 短休${t.short_break_minutes}</span>
              <span class="po-timer-del" data-del="${t.id}" title="删除该钟">&#215;</span>
            </div>`
            )
            .join('')}
          <div class="po-timer po-timer-add" id="po-timer-add"><span>＋ 添加钟</span></div>
        </div>
        <div class="dash-card po-card">
          <div class="po-type" id="po-type">工作</div>
          <div class="po-time" id="po-time">25:00</div>
          <div class="po-bar"><div class="po-bar-fill" id="po-bar-fill"></div></div>
          <div class="po-controls">
            <button class="btn-primary po-btn" data-type="work">开始工作</button>
            <button class="btn-primary po-btn po-btn-green" data-type="short_break">短休息</button>
            <button class="btn-primary po-btn po-btn-blue" data-type="long_break">长休息</button>
            <button class="mini-btn" id="po-stop">停止</button>
          </div>
          <div class="po-done" id="po-done"></div>
        </div>
        <div class="dash-card po-settings">
          <div class="dash-card-title">当前钟 · <span id="po-active-name">${esc((active || {}).name || '')}</span></div>
          <div class="po-settings-grid">
            <label>工作时长(分)<input id="set-work" class="tb-input" type="number" min="1" max="120" value="${(active || {}).work_minutes || 25}" /></label>
            <label>短休息(分)<input id="set-short" class="tb-input" type="number" min="1" max="60" value="${(active || {}).short_break_minutes || 5}" /></label>
            <label>长休息(分)<input id="set-long" class="tb-input" type="number" min="1" max="90" value="${(active || {}).long_break_minutes || 15}" /></label>
            <label>长休间隔(个)<input id="set-sessions" class="tb-input" type="number" min="1" max="12" value="${(active || {}).sessions_before_long || 4}" /></label>
          </div>
          <button id="po-save" class="btn-primary">保存设置</button>
        </div>
        <div class="dash-card po-stats">
          <div class="dash-card-title">近 7 天番茄</div>
          <div class="po-chart" id="po-chart"></div>
        </div>
      </div>
    `;

    document.querySelectorAll('.po-btn').forEach((b) => {
      b.addEventListener('click', () => {
        window.api.invoke('pomodoro:start', b.dataset.type).then((s) => {
          state = s;
          renderClock();
        });
      });
    });
    document.getElementById('po-stop').addEventListener('click', () => {
      window.api.invoke('pomodoro:stop').then((s) => {
        state = s;
        renderClock();
      });
    });
    document.getElementById('po-save').addEventListener('click', async () => {
      const a = activeTimer();
      if (!a) return;
      await window.api.invoke('pomodoro:updateTimer', a.id, {
        work_minutes: Number(document.getElementById('set-work').value) || 25,
        short_break_minutes: Number(document.getElementById('set-short').value) || 5,
        long_break_minutes: Number(document.getElementById('set-long').value) || 15,
        sessions_before_long: Number(document.getElementById('set-sessions').value) || 4,
      });
      await refreshTimers();
      await build();
    });

    document.querySelectorAll('.po-timer[data-id]').forEach((el) => {
      el.addEventListener('click', async () => {
        await window.api.invoke('pomodoro:setActive', Number(el.dataset.id));
        await refreshTimers();
        await build();
      });
    });
    document.querySelectorAll('.po-timer-del').forEach((el) => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!window.confirm('删除这个番茄钟？')) return;
        await window.api.invoke('pomodoro:removeTimer', Number(el.dataset.del));
        await refreshTimers();
        await build();
      });
    });

    document.getElementById('po-timer-add').addEventListener('click', showAddForm);

    renderClock();
    renderChart();
  }

  function showAddForm() {
    const box = document.getElementById('po-timers');
    const addBtn = document.getElementById('po-timer-add');
    const el = document.createElement('div');
    el.className = 'po-timer po-timer-new';
    el.innerHTML = `
      <input id="po-new-name" class="tb-input" placeholder="钟的名称，如：写代码" style="min-width:0;width:120px" />
      <button class="mini-btn" id="po-new-ok">创建</button>
    `;
    box.insertBefore(el, addBtn);
    document.getElementById('po-new-name').focus();
    const done = async () => {
      const name = document.getElementById('po-new-name').value.trim();
      if (!name) return;
      await window.api.invoke('pomodoro:createTimer', { name });
      await refreshTimers();
      await build();
    };
    document.getElementById('po-new-ok').addEventListener('click', done);
    document.getElementById('po-new-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') done();
      if (e.key === 'Escape') build();
    });
  }

  async function activate() {
    const body = document.getElementById('body-pomodoro');
    if (!body) return;
    if (!off) {
      off = window.api.on('pomodoro:tick', (s) => {
        state = s;
        renderClock();
      });
    }
    await refreshTimers();
    state = await window.api.invoke('pomodoro:state');
    if (!state.total) {
      const t = activeTimer();
      state.type = 'work';
      state.total = (t ? t.work_minutes : 25) * 60;
      state.remaining = state.total;
    }
    await build();
  }

  window.Modules = window.Modules || {};
  window.Modules.pomodoro = { activate };
})();

(function () {
  const state = { list: [] };

  const TYPES = [
    { value: 'interval', label: '间隔分钟' },
    { value: 'daily', label: '每天' },
    { value: 'weekly', label: '每周' },
    { value: 'once', label: '单次' },
  ];

  const WEEKDAYS = [
    { value: 1, label: '周一' },
    { value: 2, label: '周二' },
    { value: 3, label: '周三' },
    { value: 4, label: '周四' },
    { value: 5, label: '周五' },
    { value: 6, label: '周六' },
    { value: 7, label: '周日' },
  ];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function load() {
    state.list = await window.api.invoke('reminders:list');
    render();
  }

  function typeText(t) {
    return (TYPES.find((x) => x.value === t) || { label: t }).label;
  }

  function scheduleText(r) {
    if (r.repeat_type === 'interval') return `每 ${r.interval_minutes || 60} 分钟`;
    if (r.repeat_type === 'daily') return `每天 ${r.time || '09:00'}`;
    if (r.repeat_type === 'weekly') return `每周 ${(WEEKDAYS.find((w) => w.value === r.weekday) || {}).label || ''} ${r.time || '09:00'}`;
    return `单次 ${r.time || '09:00'}`;
  }

  function render() {
    const body = document.getElementById('body-reminders');
    if (!body) return;

    body.innerHTML = `
      <div class="toolbar">
        <button class="btn primary btn-new-reminder">新建提醒</button>
      </div>
      ${
        state.list.length
          ? `<ul class="cb-list">${state.list
              .map(
                (r) => `
            <li class="cb-item" data-id="${r.id}">
              <div class="cb-meta">
                <span class="rm-badge" style="opacity:${r.enabled ? 1 : 0.4}">${r.enabled ? '已启用' : '已停用'}</span>
                <span class="cb-time">${typeText(r.repeat_type)} · ${scheduleText(r)}</span>
                <span style="flex:1"></span>
                <button class="mini-btn rm-toggle" style="background:${r.enabled ? 'var(--danger)' : 'var(--success)'}">${r.enabled ? '停用' : '启用'}</button>
                <button class="mini-btn rm-del" style="background:var(--danger)">删除</button>
              </div>
              <div class="cb-content">${esc(r.message)}</div>
            </li>`
              )
              .join('')}</ul>`
          : '<div class="placeholder" style="min-height:30vh"><div class="placeholder-title">暂无提醒</div><div>创建按分钟、每天或每周触发的重复提醒</div></div>'
      }
    `;

    body.querySelector('.btn-new-reminder').addEventListener('click', showEditor);
    body.querySelectorAll('.cb-item').forEach((li) => {
      const id = Number(li.dataset.id);
      li.querySelector('.rm-toggle').addEventListener('click', async () => {
        const r = state.list.find((x) => x.id === id);
        if (!r) return;
        await window.api.invoke('reminders:update', id, { enabled: r.enabled ? 0 : 1 });
        await load();
      });
      li.querySelector('.rm-del').addEventListener('click', async () => {
        await window.api.invoke('reminders:remove', id);
        await load();
      });
    });
  }

  function showEditor() {
    const body = document.getElementById('body-reminders');
    body.innerHTML = `
      <div class="card rm-editor">
        <div class="card-title">新建提醒</div>
        <label class="rm-field">提醒内容</label>
        <input class="tb-input" id="rm-message" placeholder="例如：站起来活动一下" />
        <label class="rm-field">触发方式</label>
        <select class="tb-input" id="rm-type">${TYPES.map(
          (t) => `<option value="${t.value}">${t.label}</option>`
        ).join('')}</select>
        <div id="rm-options">
          <label class="rm-field">间隔（分钟）</label>
          <input class="tb-input" id="rm-interval" type="number" min="1" value="60" />
        </div>
        <div class="rm-actions">
          <button class="btn btn-save-rm">保存</button>
          <button class="btn btn-cancel-rm">取消</button>
        </div>
      </div>
    `;

    const typeSel = body.querySelector('#rm-type');
    const options = body.querySelector('#rm-options');

    function renderOptions() {
      const t = typeSel.value;
      if (t === 'interval') {
        options.innerHTML = `
          <label class="rm-field">间隔（分钟）</label>
          <input class="tb-input" id="rm-interval" type="number" min="1" value="60" />
        `;
      } else if (t === 'daily') {
        options.innerHTML = `
          <label class="rm-field">时间</label>
          <input class="tb-input" id="rm-time" type="time" value="09:00" />
        `;
      } else if (t === 'weekly') {
        options.innerHTML = `
          <label class="rm-field">星期</label>
          <select class="tb-input" id="rm-weekday">${WEEKDAYS.map(
            (w) => `<option value="${w.value}">${w.label}</option>`
          ).join('')}</select>
          <label class="rm-field">时间</label>
          <input class="tb-input" id="rm-time" type="time" value="09:00" />
        `;
      } else {
        options.innerHTML = `
          <label class="rm-field">时间</label>
          <input class="tb-input" id="rm-time" type="time" value="09:00" />
        `;
      }
    }

    typeSel.addEventListener('change', renderOptions);
    body.querySelector('.btn-cancel-rm').addEventListener('click', load);

    body.querySelector('.btn-save-rm').addEventListener('click', async () => {
      const message = body.querySelector('#rm-message').value.trim();
      if (!message) return;
      const type = typeSel.value;
      const data = { message, repeat_type: type };
      if (type === 'interval') {
        data.interval_minutes = Number(body.querySelector('#rm-interval').value) || 60;
      } else {
        data.time = body.querySelector('#rm-time').value || '09:00';
        if (type === 'weekly') data.weekday = Number(body.querySelector('#rm-weekday').value);
      }
      await window.api.invoke('reminders:create', data);
      await load();
    });
  }

  window.Modules = window.Modules || {};
  window.Modules.reminders = { activate: load };
})();

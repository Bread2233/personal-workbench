(function () {
  const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日'];
  const COLORS = ['#4f8cff', '#2fb344', '#f28b2b', '#e5484d', '#7850ff', '#0bb5c8', '#7c8494'];

  const state = {
    events: [],
    year: 0,
    month: 0, // 0-11
    selectedDate: '',
    editing: null, // null=新建, object=编辑
    view: 'month', // month | list
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function dateStr(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function todayStr() {
    const t = new Date();
    return dateStr(t.getFullYear(), t.getMonth(), t.getDate());
  }

  function now() {
    const t = new Date();
    state.year = t.getFullYear();
    state.month = t.getMonth();
    state.selectedDate = todayStr();
  }

  // 重复规则：none/daily/weekly/monthly 事件在指定日期是否出现
  function occursOn(e, ds) {
    const rule = e.repeat_rule || 'none';
    if (rule === 'none') return e.date === ds;
    if (ds < e.date) return false;
    if (rule === 'daily') return true;
    if (rule === 'weekly') {
      return new Date(e.date + 'T00:00:00').getDay() === new Date(ds + 'T00:00:00').getDay();
    }
    if (rule === 'monthly') return e.date.slice(8) === ds.slice(8);
    return false;
  }

  function eventsOf(date) {
    return state.events
      .filter((e) => occursOn(e, date))
      .sort((a, b) => {
        if (a.all_day !== b.all_day) return b.all_day - a.all_day;
        return (a.start_time || '99').localeCompare(b.start_time || '99');
      });
  }

  function repeatTag(e) {
    if (!(e.repeat_rule && e.repeat_rule !== 'none')) return '';
    return ' 🔁';
  }

  function timeText(e) {
    return e.all_day ? '全天' : e.start_time ? `${e.start_time}${e.end_time ? ' - ' + e.end_time : ''}` : '';
  }

  async function load() {
    state.events = await window.api.invoke('events:list');
    if (state.view === 'month') {
      renderGrid();
      renderSide();
    } else {
      renderList();
    }
  }

  function renderList() {
    const wrap = document.getElementById('cal-wrap');
    if (!wrap) return;
    const today = todayStr();

    const dayAdd = (ds, diff) => {
      const t = new Date(ds + 'T00:00:00');
      t.setDate(t.getDate() + diff);
      return dateStr(t.getFullYear(), t.getMonth(), t.getDate());
    };

    const bases = state.events.map((e) => e.date);
    const start = bases.length ? (minDate([dayAdd(today, -30), ...bases]) || today) : dayAdd(today, -30);
    const end = bases.length ? (maxDate([dayAdd(today, 60), ...bases.map((d) => dayAdd(d, 90))]) || today) : dayAdd(today, 60);

    const rows = [];
    let cur = start;
    while (cur <= end) {
      eventsOf(cur).forEach((e) => rows.push({ ds: cur, e }));
      cur = dayAdd(cur, 1);
    }
    rows.sort((a, b) => {
      if (a.ds !== b.ds) return a.ds.localeCompare(b.ds);
      if (a.e.all_day !== b.e.all_day) return b.e.all_day - a.e.all_day;
      return (a.e.start_time || '99').localeCompare(b.e.start_time || '99');
    });

    let lastDate = '';
    wrap.innerHTML = `
      <div class="cal-list">
        ${
          rows.length
            ? rows
                .map(({ ds, e }) => {
                  let head = '';
                  if (ds !== lastDate) {
                    lastDate = ds;
                    head = `<div class="cal-list-date">${ds === today ? '今天' : ''} ${esc(ds)}</div>`;
                  }
                  return `
                ${head}
                <div class="cal-list-row" data-id="${e.id}">
                  <span class="cal-ev-dot" style="background:${e.color || '#4f8cff'}"></span>
                  <span class="cal-ev-main">
                    <span class="cal-ev-title">${esc(e.title)}${repeatTag(e)}</span>
                    <span class="cal-ev-time">${esc(timeText(e))}${e.remind_before ? ` · 提前${e.remind_before}分钟提醒` : ''}</span>
                  </span>
                  <button class="mini-btn cal-edit">编辑</button>
                </div>`;
                })
                .join('')
            : '<div class="cal-empty">暂无日程</div>'
        }
      </div>
    `;
    wrap.querySelectorAll('.cal-list-row').forEach((li) => {
      li.addEventListener('click', () => {
        const ev = state.events.find((e) => e.id === Number(li.dataset.id));
        openDialog(ev);
      });
    });
  }

  function minDate(arr) {
    return arr.map(String).sort()[0] || null;
  }

  function maxDate(arr) {
    return arr.map(String).sort().pop() || null;
  }

  function renderGrid() {
    const grid = document.getElementById('cal-grid');
    if (!grid) return;
    const first = new Date(state.year, state.month, 1);
    const daysInMonth = new Date(state.year, state.month + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // 周一起始

    let html = WEEK_HEAD.map((w) => `<div class="cal-cell cal-head">${w}</div>`).join('');
    for (let i = 0; i < startOffset; i++) html += `<div class="cal-cell cal-blank"></div>`;

    const today = todayStr();
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = dateStr(state.year, state.month, d);
      const events = eventsOf(ds);
      const cls = [
        'cal-cell',
        ds === state.selectedDate ? 'selected' : '',
        ds === today ? 'today' : '',
      ].join(' ');
      html += `
        <div class="${cls}" data-date="${ds}">
          <div class="cal-day-num">${d}</div>
          <div class="cal-events">
            ${events
              .slice(0, 3)
              .map(
                (e) =>
                  `<div class="cal-ev" style="--ec:${e.color || '#4f8cff'}">${esc(e.all_day ? '· ' : '')}${esc(
                    e.title
                  )}${repeatTag(e)}</div>`
              )
              .join('')}
            ${events.length > 3 ? `<div class="cal-more">+${events.length - 3} 更多</div>` : ''}
          </div>
        </div>`;
    }
    grid.innerHTML = html;
    grid.querySelectorAll('.cal-cell[data-date]').forEach((c) => {
      c.addEventListener('click', () => {
        state.selectedDate = c.dataset.date;
        renderGrid();
        renderSide();
      });
    });
  }

  function renderSide() {
    const side = document.getElementById('cal-side');
    if (!side) return;
    const events = eventsOf(state.selectedDate);
    side.innerHTML = `
      <div class="cal-side-head">
        <span class="cal-side-date">${state.selectedDate}</span>
      </div>
      ${
        events.length
          ? `<ul class="cal-ev-list">${events
              .map(
                (e) => `
            <li class="cal-ev-row" data-id="${e.id}">
              <span class="cal-ev-dot" style="background:${e.color || '#4f8cff'}"></span>
              <span class="cal-ev-main">
                <span class="cal-ev-title">${esc(e.title)}${repeatTag(e)}</span>
                <span class="cal-ev-time">${esc(timeText(e))}${e.remind_before ? ` · 提前${e.remind_before}分钟提醒` : ''}</span>
              </span>
              <button class="mini-btn cal-edit">编辑</button>
            </li>`
              )
              .join('')}</ul>`
          : `<div class="cal-empty">这一天没有日程</div>`
      }
    `;
    side.querySelectorAll('.cal-ev-row').forEach((li) => {
      li.addEventListener('click', () => {
        const ev = state.events.find((e) => e.id === Number(li.dataset.id));
        openDialog(ev);
      });
    });
  }

  function openDialog(ev) {
    state.editing = ev;
    const isEdit = !!ev;
    const body = document.getElementById('body-calendar');
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-title">${isEdit ? '编辑日程' : '新建日程'}</div>
        <div class="modal-form">
          <label>标题</label>
          <input id="ev-title" class="tb-input" value="${esc(ev ? ev.title : '')}" placeholder="事件标题" />
          <label>日期</label>
          <input id="ev-date" type="date" class="tb-date" value="${ev ? ev.date : state.selectedDate}" />
          <label class="ev-all-day"><input id="ev-allday" type="checkbox" ${ev && ev.all_day ? 'checked' : ''} /> 全天</label>
          <div class="ev-time-row">
            <div>
              <label>开始</label>
              <input id="ev-start" type="time" class="tb-date" value="${ev ? ev.start_time || '' : ''}" ${ev && ev.all_day ? 'disabled' : ''} />
            </div>
            <div>
              <label>结束</label>
              <input id="ev-end" type="time" class="tb-date" value="${ev ? ev.end_time || '' : ''}" ${ev && ev.all_day ? 'disabled' : ''} />
            </div>
          </div>
          <label>颜色</label>
          <div class="ev-colors">
            ${COLORS.map(
              (c) =>
                `<button class="ev-color" data-c="${c}" style="background:${c}"${
                  ev && ev.color === c ? ' data-sel="1"' : ''
                }></button>`
            ).join('')}
          </div>
          <label>提前提醒</label>
          <select id="ev-remind" class="tb-select">
            ${[
              [0, '不提醒'],
              [5, '提前 5 分钟'],
              [10, '提前 10 分钟'],
              [15, '提前 15 分钟'],
              [30, '提前 30 分钟'],
              [60, '提前 1 小时'],
            ]
              .map(
                ([v, l]) =>
                  `<option value="${v}"${ev && ev.remind_before === v ? ' selected' : ''}>${l}</option>`
              )
              .join('')}
          </select>
          <label>重复</label>
          <select id="ev-repeat" class="tb-select">
            ${[
              ['none', '不重复'],
              ['daily', '每天'],
              ['weekly', '每周（同星期几）'],
              ['monthly', '每月（同号）'],
            ]
              .map(
                ([v, l]) =>
                  `<option value="${v}"${(ev && (ev.repeat_rule || 'none')) === v ? ' selected' : ''}>${l}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="modal-actions">
          ${isEdit ? '<button id="ev-del" class="mini-btn del">删除</button>' : ''}
          <span style="flex:1"></span>
          <button id="ev-cancel" class="mini-btn">取消</button>
          <button id="ev-save" class="btn-primary">保存</button>
        </div>
      </div>
    `;
    body.appendChild(overlay);

    let color = (ev && ev.color) || COLORS[0];
    overlay.querySelectorAll('.ev-color').forEach((b) => {
      b.addEventListener('click', () => {
        color = b.dataset.c;
        overlay.querySelectorAll('.ev-color').forEach((x) => x.removeAttribute('data-sel'));
        b.setAttribute('data-sel', '1');
      });
    });

    const allday = document.getElementById('ev-allday');
    allday.addEventListener('change', () => {
      const st = document.getElementById('ev-start');
      const en = document.getElementById('ev-end');
      st.disabled = allday.checked;
      en.disabled = allday.checked;
      if (allday.checked) {
        st.value = '';
        en.value = '';
      }
    });

    document.getElementById('ev-cancel').addEventListener('click', closeDialog);
    document.getElementById('ev-save').addEventListener('click', async () => {
      const title = document.getElementById('ev-title').value.trim();
      if (!title) return;
      const payload = {
        title,
        date: document.getElementById('ev-date').value,
        all_day: allday.checked ? 1 : 0,
        start_time: document.getElementById('ev-start').value || null,
        end_time: document.getElementById('ev-end').value || null,
        color,
        remind_before: Number(document.getElementById('ev-remind').value),
        repeat_rule: document.getElementById('ev-repeat').value,
        remind_triggered: 0,
      };
      if (isEdit) await window.api.invoke('events:update', ev.id, payload);
      else await window.api.invoke('events:create', payload);
      closeDialog();
      await load();
    });
    if (isEdit) {
      document.getElementById('ev-del').addEventListener('click', async () => {
        if (!confirm('删除该日程？')) return;
        await window.api.invoke('events:remove', ev.id);
        closeDialog();
        await load();
      });
    }
  }

  function closeDialog() {
    const overlay = document.querySelector('.modal-overlay');
    if (overlay) overlay.remove();
    state.editing = null;
  }

  async function activate() {
    const body = document.getElementById('body-calendar');
    if (!body) return;
    now();
    body.innerHTML = `
      <div class="cal-toolbar">
        <button id="cal-prev" class="mini-btn">‹</button>
        <span class="cal-title">${state.year}年${state.month + 1}月</span>
        <button id="cal-next" class="mini-btn">›</button>
        <button id="cal-today" class="mini-btn">今天</button>
        <div class="cal-view-switch">
          <button class="mini-btn cal-view-btn${state.view === 'month' ? ' active' : ''}" data-view="month">月视图</button>
          <button class="mini-btn cal-view-btn${state.view === 'list' ? ' active' : ''}" data-view="list">列表</button>
        </div>
        <button id="cal-add" class="btn-primary">＋ 新建</button>
      </div>
      <div class="cal-wrap${state.view === 'list' ? ' cal-list-mode' : ''}" id="cal-wrap">
        <div class="cal-grid" id="cal-grid"></div>
        <div class="cal-side" id="cal-side"></div>
      </div>
    `;
    document.getElementById('cal-prev').addEventListener('click', () => {
      state.month--;
      if (state.month < 0) {
        state.month = 11;
        state.year--;
      }
      if (state.view === 'month') renderGrid();
      else syncToolbar();
    });
    document.getElementById('cal-next').addEventListener('click', () => {
      state.month++;
      if (state.month > 11) {
        state.month = 0;
        state.year++;
      }
      if (state.view === 'month') renderGrid();
      else syncToolbar();
    });
    document.getElementById('cal-today').addEventListener('click', () => {
      now();
      if (state.view === 'month') {
        renderGrid();
        renderSide();
      }
    });
    document.querySelectorAll('.cal-view-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.view = b.dataset.view;
        activate();
      });
    });
    document.getElementById('cal-add').addEventListener('click', () => openDialog(null));
    await load();
  }

  function syncToolbar() {
    const t = document.querySelector('.cal-title');
    if (t) t.textContent = `${state.year}年${state.month + 1}月`;
  }

  window.Modules = window.Modules || {};
  window.Modules.calendar = { activate };
})();

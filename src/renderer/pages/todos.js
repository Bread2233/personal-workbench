(function () {
  const state = { list: [], filter: 'all', category: '', batch: false, selected: new Set(), manual: false };

  const PRIORITY = [
    { value: 0, label: '低' },
    { value: 1, label: '中' },
    { value: 2, label: '高' },
  ];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayStr() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function priorityInfo(v) {
    return PRIORITY.find((p) => p.value === v) || PRIORITY[1];
  }

  function isOverdue(t) {
    return t.status === 0 && t.due_date && t.due_date < todayStr();
  }

  function categories() {
    return [...new Set(state.list.map((t) => (t.category || '').trim()).filter(Boolean))].sort();
  }

  async function load() {
    state.list = await window.api.invoke('todos:list');
    state.selected = new Set([...state.selected].filter((id) => state.list.some((t) => t.id === id)));
    render();
  }

  function sortDefault(a, b) {
    if (a.status !== b.status) return a.status - b.status;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return (a.due_date || '9999').localeCompare(b.due_date || '9999');
  }

  function filtered() {
    return state.list
      .filter((t) => {
        if (state.filter === 'pending') return t.status === 0;
        if (state.filter === 'done') return t.status === 1;
        return true;
      })
      .filter((t) => !state.category || (t.category || '').trim() === state.category)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status - b.status;
        if (state.manual) return (a.sort_order ?? 9999) - (b.sort_order ?? 9999);
        return sortDefault(a, b);
      });
  }

  function renderStats() {
    const total = state.list.length;
    const done = state.list.filter((t) => t.status === 1).length;
    return `共 ${total} 项 · 已完成 ${done}${total - done ? ` · 进行中 ${total - done}` : ''}`;
  }

  function itemHtml(t) {
    const pri = priorityInfo(t.priority);
    const overdue = isOverdue(t);
    const due = t.due_date
      ? `<span class="todo-due${overdue ? ' overdue' : ''}">截止 ${t.due_date.slice(5)}</span>`
      : '';
    const selected = state.batch && state.selected.has(t.id) ? ' sel' : '';
    const cat = t.category ? `<span class="todo-cat">${esc(t.category)}</span>` : '';
    const checkbox = state.batch
      ? `<input type="checkbox" class="todo-check" ${selected ? 'checked' : ''} />`
      : `<input type="checkbox" class="todo-check" ${t.status === 1 ? 'checked' : ''} />`;
    const actions = state.batch
      ? ''
      : `<span class="todo-actions">
          <button class="mini-btn focus" title="开始专注">⏱</button>
          <button class="mini-btn edit" title="编辑">编辑</button>
          <button class="mini-btn del" title="删除">删除</button>
        </span>`;
    return `
      <li class="todo-item${t.status === 1 ? ' done' : ''}${selected}" data-id="${t.id}"${
      state.manual && !state.batch ? ' draggable="true"' : ''
    }>
        ${checkbox}
        <span class="todo-title">${esc(t.title)}</span>
        ${t.note ? `<span class="todo-note">${esc(t.note)}</span>` : ''}
        ${cat}
        <span class="todo-priority p${pri.value}">${pri.label}</span>
        ${due}
        ${actions}
      </li>`;
  }

  function render() {
    const body = document.getElementById('body-todos');
    if (!body) return;
    const cats = categories();
    body.innerHTML = `
      <div class="toolbar">
        <input type="text" id="todo-input" class="tb-input" placeholder="输入待办内容…" />
        <input type="text" id="todo-note" class="tb-input tb-note" placeholder="备注（可选）" />
        <input type="text" id="todo-category" class="tb-input tb-note" list="todo-cat-list" placeholder="分类（可选）" />
        <datalist id="todo-cat-list">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
        <select id="todo-priority" class="tb-select">
          ${PRIORITY.map((p) => `<option value="${p.value}">${p.label}优先级</option>`).join('')}
        </select>
        <input type="date" id="todo-due" class="tb-date" />
        <button id="todo-add" class="btn-primary">添加</button>
      </div>
      <div class="filter-bar">
        ${[
          ['all', '全部'],
          ['pending', '进行中'],
          ['done', '已完成'],
        ]
          .map(
            ([v, l]) =>
              `<button class="filter-btn${state.filter === v ? ' active' : ''}" data-filter="${v}">${l}</button>`
          )
          .join('')}
        <select id="todo-filter-cat" class="tb-select tb-cat-select">
          <option value="">全部分类</option>
          ${cats.map((c) => `<option value="${esc(c)}"${c === state.category ? ' selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <button id="todo-manual" class="mini-btn${state.manual ? ' active' : ''}" title="手动排序下可拖拽调整顺序">${state.manual ? '自动排序' : '手动排序'}</button>
        <button id="todo-batch" class="mini-btn${state.batch ? ' active' : ''}">${state.batch ? '退出批量' : '批量操作'}</button>
        ${state.batch ? `<button id="todo-batch-all" class="mini-btn">全选</button>
        <button id="todo-batch-done" class="mini-btn">完成选中</button>
        <button id="todo-batch-del" class="mini-btn del">删除选中</button>` : ''}
        <span class="todo-stats">${renderStats()}</span>
      </div>
      ${
        state.batch
          ? `<div class="batch-bar">已选 ${state.selected.size} 项${
              state.selected.size ? ' · 可点右侧完成/删除' : ''
            }</div>`
          : ''
      }
      <ul class="todo-list">${filtered().map(itemHtml).join('') || '<li class="todo-empty">暂无待办</li>'}</ul>
    `;

    bindEvents();
  }

  function bindEvents() {
    const addBtn = document.getElementById('todo-add');
    const input = document.getElementById('todo-input');
    addBtn.addEventListener('click', addTodo);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addTodo();
    });

    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.filter = b.dataset.filter;
        render();
      });
    });

    const catSelect = document.getElementById('todo-filter-cat');
    if (catSelect) {
      catSelect.addEventListener('change', () => {
        state.category = catSelect.value;
        render();
      });
    }

    const batchBtn = document.getElementById('todo-batch');
    if (batchBtn) {
      batchBtn.addEventListener('click', () => {
        state.batch = !state.batch;
        state.selected.clear();
        render();
      });
    }

    const manualBtn = document.getElementById('todo-manual');
    if (manualBtn) {
      manualBtn.addEventListener('click', async () => {
        if (!state.manual) await enterManual();
        else {
          state.manual = false;
          render();
        }
      });
    }

    if (state.manual && !state.batch) bindDragSort();

    const batchAll = document.getElementById('todo-batch-all');
    if (batchAll) {
      batchAll.addEventListener('click', () => {
        const ids = filtered().map((t) => t.id);
        state.selected = new Set(ids);
        render();
      });
    }

    const batchDone = document.getElementById('todo-batch-done');
    if (batchDone) {
      batchDone.addEventListener('click', () => batchAction('done'));
    }
    const batchDel = document.getElementById('todo-batch-del');
    if (batchDel) {
      batchDel.addEventListener('click', () => batchAction('del'));
    }

    document.querySelectorAll('.todo-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        const item = cb.closest('.todo-item');
        const id = Number(item.dataset.id);
        if (state.batch) {
          if (cb.checked) state.selected.add(id);
          else state.selected.delete(id);
          render();
          return;
        }
        toggleTodo(id);
      });
    });

    document.querySelectorAll('.mini-btn.del').forEach((b) => {
      b.addEventListener('click', () => {
        const item = b.closest('.todo-item');
        removeTodo(Number(item.dataset.id));
      });
    });

    document.querySelectorAll('.mini-btn.edit').forEach((b) => {
      b.addEventListener('click', () => {
        const item = b.closest('.todo-item');
        enterEdit(Number(item.dataset.id));
      });
    });

    document.querySelectorAll('.mini-btn.focus').forEach((b) => {
      b.addEventListener('click', async () => {
        await window.api.invoke('pomodoro:start', 'work');
        window.App && window.App.switchPage('pomodoro');
      });
    });
  }

  async function enterManual() {
    state.manual = true;
    state.filter = 'all';
    state.category = '';
    const ordered = [...state.list].sort(sortDefault);
    await Promise.all(ordered.map((t, i) => window.api.invoke('todos:update', t.id, { sort_order: i })));
    await load();
  }

  function bindDragSort() {
    const list = document.querySelector('.todo-list');
    if (!list) return;
    let dragId = null;
    const itemBy = (id) => list.querySelector(`.todo-item[data-id="${id}"]`);
    list.addEventListener('dragstart', (e) => {
      const li = e.target.closest('.todo-item');
      if (!li) return;
      dragId = Number(li.dataset.id);
      li.classList.add('dragging');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    list.addEventListener('dragend', () => {
      dragId = null;
      list.querySelectorAll('.todo-item').forEach((li) => li.classList.remove('dragging'));
    });
    list.addEventListener('dragover', (e) => {
      if (dragId == null) return;
      e.preventDefault();
      const li = e.target.closest('.todo-item');
      const dragged = itemBy(dragId);
      if (!li || !dragged || li === dragged) return;
      const rect = li.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      list.insertBefore(dragged, after ? li.nextSibling : li);
    });
    list.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (dragId == null) return;
      const order = [...list.querySelectorAll('.todo-item')].map((li) => Number(li.dataset.id));
      dragId = null;
      await Promise.all(order.map((id, i) => window.api.invoke('todos:update', id, { sort_order: i })));
      await load();
    });
  }

  async function addTodo() {
    const input = document.getElementById('todo-input');
    const note = document.getElementById('todo-note');
    const cat = document.getElementById('todo-category');
    const title = input.value.trim();
    if (!title) return;
    const data = {
      title,
      note: note.value.trim(),
      category: cat.value.trim(),
      priority: Number(document.getElementById('todo-priority').value),
      due_date: document.getElementById('todo-due').value || null,
    };
    await window.api.invoke('todos:create', data);
    input.value = '';
    note.value = '';
    if (cat) cat.value = '';
    await load();
    const fresh = document.getElementById('todo-input');
    if (fresh) fresh.focus();
  }

  async function toggleTodo(id) {
    const t = state.list.find((x) => x.id === id);
    if (!t) return;
    const next = t.status === 1 ? 0 : 1;
    await window.api.invoke('todos:update', id, {
      status: next,
      completed_at: next === 1 ? new Date().toLocaleString('sv-SE').replace('T', ' ') : null,
    });
    await load();
  }

  async function batchAction(kind) {
    const ids = [...state.selected];
    if (!ids.length) return;
    if (kind === 'del' && !confirm(`删除选中的 ${ids.length} 项待办？`)) return;
    const updates = ids.map((id) =>
      window.api.invoke(
        kind === 'done' ? 'todos:update' : 'todos:remove',
        id,
        kind === 'done' ? { status: 1, completed_at: new Date().toLocaleString('sv-SE').replace('T', ' ') } : undefined
      )
    );
    await Promise.all(updates);
    state.selected.clear();
    await load();
  }

  async function removeTodo(id) {
    await window.api.invoke('todos:remove', id);
    await load();
  }

  function enterEdit(id) {
    const t = state.list.find((x) => x.id === id);
    const item = document.querySelector(`.todo-item[data-id="${id}"]`);
    if (!t || !item) return;
    item.innerHTML = `
      <div class="todo-edit-box">
        <input type="text" class="tb-input edit-title" value="${esc(t.title)}" />
        <input type="text" class="tb-input edit-cat" value="${esc(t.category || '')}" placeholder="分类" />
        <select class="tb-select edit-priority">
          ${PRIORITY.map(
            (p) => `<option value="${p.value}"${p.value === t.priority ? ' selected' : ''}>${p.label}优先级</option>`
          ).join('')}
        </select>
        <input type="date" class="tb-date edit-due" value="${t.due_date || ''}" />
        <button class="btn-primary save-edit">保存</button>
        <button class="mini-btn cancel-edit">取消</button>
      </div>`;
    const save = item.querySelector('.save-edit');
    const cancel = item.querySelector('.cancel-edit');
    save.addEventListener('click', () => saveEdit(id));
    cancel.addEventListener('click', () => render());
    const title = item.querySelector('.edit-title');
    title.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveEdit(id);
      if (e.key === 'Escape') render();
    });
    title.focus();
  }

  async function saveEdit(id) {
    const item = document.querySelector(`.todo-item[data-id="${id}"]`);
    if (!item) return;
    await window.api.invoke('todos:update', id, {
      title: item.querySelector('.edit-title').value.trim() || '未命名',
      category: item.querySelector('.edit-cat').value.trim(),
      priority: Number(item.querySelector('.edit-priority').value),
      due_date: item.querySelector('.edit-due').value || null,
    });
    await load();
  }

  window.Modules = window.Modules || {};
  window.Modules.todos = { activate: load };
})();

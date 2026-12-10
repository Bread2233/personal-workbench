(function () {
  const TYPE_LABEL = { app: '应用', file: '文件', url: '网址' };

  const state = { list: [], filter: '', category: '全部', editing: null };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function categories() {
    const set = new Set(state.list.map((s) => s.category || '默认'));
    return ['全部', ...set];
  }

  function filtered() {
    const kw = state.filter.trim().toLowerCase();
    return state.list.filter((s) => {
      if (state.category !== '全部' && (s.category || '默认') !== state.category) return false;
      if (!kw) return true;
      return s.name.toLowerCase().includes(kw) || s.target.toLowerCase().includes(kw);
    });
  }

  async function load() {
    state.list = await window.api.invoke('shortcuts:list');
    render();
  }

  function render() {
    const body = document.getElementById('body-launcher');
    if (!body) return;

    body.innerHTML = `
      <div class="toolbar">
        <input type="text" id="la-search" class="tb-input" placeholder="搜索快捷方式…" />
        <select id="la-category" class="tb-select">
          ${categories()
            .map((c) => `<option value="${esc(c)}"${c === state.category ? ' selected' : ''}>${esc(c)}</option>`)
            .join('')}
        </select>
        <button id="la-new" class="btn-primary">＋ 新建</button>
      </div>
      <div id="la-grid-wrap"></div>
    `;

    document.getElementById('la-search').addEventListener('input', (e) => {
      state.filter = e.target.value;
      renderGrid();
    });
    document.getElementById('la-category').addEventListener('change', (e) => {
      state.category = e.target.value;
      renderGrid();
    });
    document.getElementById('la-new').addEventListener('click', () => openDialog(null));
    renderGrid();
  }

  function renderGrid() {
    const wrap = document.getElementById('la-grid-wrap');
    if (!wrap) return;
    const items = filtered();

    wrap.innerHTML = items.length
      ? `<div class="la-grid">${items
          .map(
            (s) => `
        <div class="la-card" data-id="${s.id}">
          <div class="la-type la-type-${s.type}">${TYPE_LABEL[s.type]}</div>
          <div class="la-name" title="${esc(s.target)}">${esc(s.name)}</div>
          <div class="la-target">${esc(s.target)}</div>
          <div class="la-cat">${esc(s.category || '默认')}</div>
          <div class="la-actions">
            <button class="mini-btn la-edit">编辑</button>
            <button class="mini-btn del la-del">删除</button>
          </div>
        </div>`
          )
          .join('')}</div>`
      : '<div class="placeholder" style="min-height:30vh"><div class="placeholder-title">暂无快捷方式</div><div>点「新建」添加一个程序、文件或网站</div></div>';

    wrap.querySelectorAll('.la-card').forEach((card) => {
      card.addEventListener('dblclick', () => launch(Number(card.dataset.id)));
      card.querySelector('.la-edit').addEventListener('click', () => openDialog(state.list.find((s) => s.id === Number(card.dataset.id))));
      card.querySelector('.la-del').addEventListener('click', () => remove(Number(card.dataset.id)));
    });
  }

  async function launch(id) {
    const r = await window.api.invoke('launcher:launch', id);
    if (!r.ok) alert('启动失败：' + r.error);
  }

  async function remove(id) {
    if (!confirm('删除该快捷方式？')) return;
    await window.api.invoke('shortcuts:remove', id);
    await load();
  }

  async function openDialog(item) {
    state.editing = item;
    const body = document.getElementById('body-launcher');
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-title">${item ? '编辑快捷方式' : '新建快捷方式'}</div>
        <div class="modal-form">
          <label>名称</label>
          <input id="la-name" class="tb-input" value="${esc(item ? item.name : '')}" placeholder="显示名称" />
          <label>类型</label>
          <select id="la-type" class="tb-select">
            ${Object.entries(TYPE_LABEL)
              .map(([v, l]) => `<option value="${v}"${item && item.type === v ? ' selected' : ''}>${l}</option>`)
              .join('')}
          </select>
          <label>目标（程序路径 / 文件路径 / 网址）</label>
          <div style="display:flex;gap:8px">
            <input id="la-target" class="tb-input" value="${esc(item ? item.target : '')}" placeholder="C:\\路径\\app.exe 或 https://…" />
            <button id="la-browse" class="mini-btn" type="button">浏览…</button>
          </div>
          <label>分类</label>
          <input id="la-cat" class="tb-input" value="${esc(item ? item.category || '' : '')}" placeholder="如：工具 / 常用（默认）" />
        </div>
        <div class="modal-actions">
          <span style="flex:1"></span>
          <button id="la-cancel" class="mini-btn">取消</button>
          <button id="la-save" class="btn-primary">保存</button>
        </div>
      </div>
    `;
    body.appendChild(overlay);

    const typeSel = document.getElementById('la-type');
    const browse = document.getElementById('la-browse');
    function toggleBrowse() {
      browse.style.display = typeSel.value === 'url' ? 'none' : '';
    }
    toggleBrowse();
    typeSel.addEventListener('change', toggleBrowse);

    browse.addEventListener('click', async () => {
      const p = await window.api.invoke('launcher:pickFile');
      if (p) document.getElementById('la-target').value = p;
    });

    document.getElementById('la-cancel').addEventListener('click', closeDialog);
    document.getElementById('la-save').addEventListener('click', async () => {
      const name = document.getElementById('la-name').value.trim();
      const target = document.getElementById('la-target').value.trim();
      if (!name || !target) return;
      const payload = {
        name,
        target,
        type: typeSel.value,
        category: document.getElementById('la-cat').value.trim() || '默认',
      };
      if (item) await window.api.invoke('shortcuts:update', item.id, payload);
      else await window.api.invoke('shortcuts:create', payload);
      closeDialog();
      await load();
    });
  }

  function closeDialog() {
    const overlay = document.querySelector('.modal-overlay');
    if (overlay) overlay.remove();
    state.editing = null;
  }

  window.Modules = window.Modules || {};
  window.Modules.launcher = { activate: load };
})();

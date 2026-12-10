(function () {
  const state = {
    list: [],
    selectedId: null,
    selected: null,
    dirty: false,
    filter: '',
    mode: 'edit', // edit | preview | split
    batch: false,
    selectedIds: new Set(),
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMd(md) {
    try {
      return DOMPurify.sanitize(marked.parse(md || ''));
    } catch {
      return esc(md || '');
    }
  }

  function tagsOf(n) {
    return (n.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean);
  }

  function filtered() {
    const kw = state.filter.trim().toLowerCase();
    return state.list
      .filter((n) => {
        if (!kw) return true;
        return (
          n.title.toLowerCase().includes(kw) ||
          (n.content || '').toLowerCase().includes(kw) ||
          (n.tags || '').toLowerCase().includes(kw)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return b.pinned - a.pinned;
        return (b.updated_at || '').localeCompare(a.updated_at || '');
      });
  }

  async function load() {
    state.list = await window.api.invoke('notes:list');
    if (state.selectedId) {
      state.selected = state.list.find((n) => n.id === state.selectedId) || null;
      if (!state.selected) state.selectedId = null;
    }
    renderList();
    renderEditor();
  }

  // ---------- 左侧列表 ----------
  function renderList() {
    const listEl = document.getElementById('notes-list');
    if (!listEl) return;
    const items = filtered();
    listEl.innerHTML = items.length
      ? items
          .map(
            (n) => `
        <li class="note-item${n.id === state.selectedId ? ' active' : ''}${state.batch && state.selectedIds.has(n.id) ? ' sel' : ''}" data-id="${n.id}">
          ${
            state.batch
              ? `<input type="checkbox" class="note-check" ${state.selectedIds.has(n.id) ? 'checked' : ''} />`
              : ''
          }
          <div class="note-item-title">${n.pinned ? '<span class="note-pin">置顶</span>' : ''}${esc(n.title || '无标题')}</div>
          <div class="note-item-snippet">${esc(
            (n.content || '').replace(/[#*>`~\[\]()!]/g, '').slice(0, 60)
          )}</div>
          ${
            tagsOf(n).length
              ? `<div class="note-item-tags">${tagsOf(n)
                  .map((t) => `<span class="note-tag">${esc(t)}</span>`)
                  .join('')}</div>`
              : ''
          }
        </li>`
          )
          .join('')
      : '<li class="note-empty">暂无笔记，点左上角「新建」</li>';
    listEl.querySelectorAll('.note-item').forEach((li) => {
      if (state.batch) {
        const cb = li.querySelector('.note-check');
        if (cb) cb.addEventListener('change', () => toggleNoteSelect(Number(li.dataset.id), cb.checked));
        li.addEventListener('click', () => {
          const id = Number(li.dataset.id);
          const checked = !state.selectedIds.has(id);
          toggleNoteSelect(id, checked);
          const box = li.querySelector('.note-check');
          if (box) box.checked = checked;
        });
      } else {
        li.addEventListener('click', () => select(Number(li.dataset.id)));
      }
    });
  }

  function toggleNoteSelect(id, checked) {
    if (checked) state.selectedIds.add(id);
    else state.selectedIds.delete(id);
    renderList();
    renderBatchBar();
  }

  function renderBatchBar() {
    const bar = document.getElementById('notes-batch-bar');
    if (!bar) return;
    const count = state.selectedIds.size;
    bar.innerHTML = `已选 ${count} 项
      <button id="notes-batch-del" class="mini-btn del">删除选中</button>
      <button id="notes-batch-clear" class="mini-btn">取消选择</button>`;
    document.getElementById('notes-batch-del').addEventListener('click', batchDelete);
    document.getElementById('notes-batch-clear').addEventListener('click', () => {
      state.selectedIds.clear();
      renderList();
      renderBatchBar();
    });
  }

  async function batchDelete() {
    const ids = [...state.selectedIds];
    if (!ids.length) return;
    if (!confirm(`删除选中的 ${ids.length} 篇笔记？`)) return;
    await Promise.all(ids.map((id) => window.api.invoke('notes:remove', id)));
    state.selectedIds.clear();
    if (ids.includes(state.selectedId)) {
      state.selectedId = null;
      state.selected = null;
    }
    await load();
  }

  // ---------- 右侧编辑器 ----------
  function renderEditor() {
    const ed = document.getElementById('notes-editor');
    if (!ed) return;
    const n = state.selected;

    if (!n) {
      ed.innerHTML = `<div class="placeholder"><div class="placeholder-title">选择或新建一篇笔记</div><div>支持 Markdown 语法</div></div>`;
      return;
    }

    ed.innerHTML = `
      <div class="note-ed-head">
        <input type="text" id="note-title" class="tb-input" value="${esc(n.title)}" placeholder="笔记标题" />
        <input type="text" id="note-tags" class="tb-input tb-note" value="${esc(n.tags)}" placeholder="标签，逗号分隔" />
        <div class="note-mode">
          ${[
            ['edit', '编辑'],
            ['split', '分屏'],
            ['preview', '预览'],
          ]
            .map(([v, l]) => `<button class="mode-btn${state.mode === v ? ' active' : ''}" data-mode="${v}">${l}</button>`)
            .join('')}
        </div>
        <button id="note-pin" class="mini-btn" title="置顶/取消置顶">${n.pinned ? '取消置顶' : '置顶'}</button>
        <button id="note-save" class="btn-primary">保存</button>
        <button id="note-del" class="mini-btn del">删除</button>
      </div>
      <div class="note-ed-body">
        <div class="note-textarea-wrap ${state.mode === 'preview' ? 'hidden' : ''}">
          <textarea id="note-content" class="note-textarea" spellcheck="false">${esc(n.content || '')}</textarea>
        </div>
        <div class="note-preview ${state.mode === 'edit' ? 'hidden' : ''}"><div class="md-preview" id="note-preview"></div></div>
      </div>
    `;

    if (state.mode !== 'edit') {
      document.getElementById('note-preview').innerHTML = renderMd(n.content);
    }

    bindEditorEvents();
  }

  function bindEditorEvents() {
    const title = document.getElementById('note-title');
    const tags = document.getElementById('note-tags');
    const content = document.getElementById('note-content');
    const save = document.getElementById('note-save');

    function markDirty() {
      state.dirty = true;
      save.classList.add('dirty');
    }
    title.addEventListener('input', markDirty);
    tags.addEventListener('input', markDirty);
    content.addEventListener('input', markDirty);

    save.addEventListener('click', () => saveCurrent());
    document.addEventListener('keydown', onCtrlS);

    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.mode = b.dataset.mode;
        renderEditor();
      });
    });
    document.getElementById('note-pin').addEventListener('click', async () => {
      await saveCurrent();
      await window.api.invoke('notes:update', state.selected.id, { pinned: state.selected.pinned ? 0 : 1 });
      await load();
    });
    document.getElementById('note-del').addEventListener('click', async () => {
      if (!confirm('删除这篇笔记？')) return;
      await window.api.invoke('notes:remove', state.selected.id);
      state.selectedId = null;
      state.selected = null;
      await load();
    });
  }

  function onCtrlS(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveCurrent();
    }
  }

  async function saveCurrent() {
    if (!state.selected) return;
    const title = document.getElementById('note-title');
    const tags = document.getElementById('note-tags');
    const content = document.getElementById('note-content');
    if (!title) return;
    await window.api.invoke('notes:update', state.selected.id, {
      title: title.value.trim() || '无标题',
      tags: tags.value.trim(),
      content: content.value,
    });
    state.dirty = false;
    const save = document.getElementById('note-save');
    if (save) save.classList.remove('dirty');
    await load();
  }

  async function select(id) {
    if (state.selectedId === id) return;
    if (state.dirty) await saveCurrent();
    state.selectedId = id;
    state.selected = state.list.find((n) => n.id === id);
    renderList();
    renderEditor();
  }

  async function create() {
    if (state.dirty) await saveCurrent();
    const created = await window.api.invoke('notes:create', {
      title: '新笔记',
      content: '',
      tags: '',
      pinned: 0,
    });
    state.selectedId = created.id;
    await load();
    const title = document.getElementById('note-title');
    if (title) title.focus();
  }

  async function activate() {
    const body = document.getElementById('body-notes');
    if (!body) return;
    body.innerHTML = `
      <div class="notes-layout">
        <div class="notes-side">
          <div class="toolbar notes-toolbar">
            <input type="text" id="note-search" class="tb-input" placeholder="搜索笔记…" />
            <button id="note-new" class="btn-primary">新建</button>
            <button id="note-export" class="mini-btn" title="导出为 Markdown（选中则导出该篇，否则全部）">导出</button>
            <button id="note-import" class="mini-btn" title="导入 Markdown 文件">导入</button>
            <button id="note-batch" class="mini-btn${state.batch ? ' active' : ''}">${state.batch ? '退出批量' : '批量'}</button>
          </div>
          <div class="batch-bar hidden" id="notes-batch-bar"></div>
          <ul class="note-list" id="notes-list"></ul>
        </div>
        <div class="notes-editor" id="notes-editor"></div>
      </div>
    `;
    document.getElementById('note-new').addEventListener('click', create);
    document.getElementById('note-export').addEventListener('click', exportNotes);
    document.getElementById('note-import').addEventListener('click', importNotes);
    document.getElementById('note-search').addEventListener('input', (e) => {
      state.filter = e.target.value;
      renderList();
    });
    document.getElementById('note-batch').addEventListener('click', () => {
      state.batch = !state.batch;
      state.selectedIds.clear();
      document.getElementById('note-batch').textContent = state.batch ? '退出批量' : '批量';
      renderList();
      renderBatchBar();
    });
    await load();
  }

  async function exportNotes() {
    const target = state.selected;
    const r = target
      ? await window.api.invoke('notes:export', target.id)
      : await window.api.invoke('notes:exportAll');
    if (r.canceled) return;
    if (r.ok) {
      alert(target ? `已导出：${r.path}` : `已导出 ${r.count} 篇笔记`);
    } else {
      alert(`导出失败：${r.error}`);
    }
  }

  async function importNotes() {
    const r = await window.api.invoke('notes:import');
    if (r.canceled) return;
    if (r.ok) {
      alert(`已导入 ${r.count} 篇笔记`);
      renderList();
    } else {
      alert(`导入失败：${r.error}`);
    }
  }

  window.Modules = window.Modules || {};
  window.Modules.notes = { activate };
})();

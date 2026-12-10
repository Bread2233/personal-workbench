(function () {
  const state = { list: [], filter: '', tag: '', tags: [], off: null };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtTime(t) {
    return (t || '').slice(5, 16);
  }

  function filtered() {
    const kw = state.filter.trim().toLowerCase();
    return state.list.filter(
      (c) =>
        (!kw || c.content.toLowerCase().includes(kw)) &&
        (!state.tag || (c.tag || '') === state.tag)
    );
  }

  async function load() {
    const [list, tags] = await Promise.all([
      window.api.invoke('clipboard:list'),
      window.api.invoke('clipboard:tags'),
    ]);
    state.list = list;
    state.tags = tags;
    render();
  }

  function render() {
    const body = document.getElementById('body-clipboard');
    if (!body) return;
    body.innerHTML = `
      <div class="toolbar">
        <input type="text" id="cb-search" class="tb-input" placeholder="搜索剪贴板历史…" />
        <button id="cb-tagall" class="mini-btn" title="为已有历史自动生成智能标签">智能分类</button>
        <button id="cb-clear" class="mini-btn del">清空全部</button>
      </div>
      <div id="cb-tagbar" class="cb-tagbar"></div>
      <div id="cb-list-wrap"></div>
    `;

    document.getElementById('cb-search').addEventListener('input', (e) => {
      state.filter = e.target.value;
      renderList();
    });
    document.getElementById('cb-tagall').addEventListener('click', async () => {
      await window.api.invoke('clipboard:tagAll');
      await load();
    });
    document.getElementById('cb-clear').addEventListener('click', async () => {
      if (!confirm('清空全部剪贴板历史？')) return;
      await window.api.invoke('clipboard:clear');
      await load();
    });
    renderTagbar();
    renderList();
  }

  function renderTagbar() {
    const bar = document.getElementById('cb-tagbar');
    if (!bar) return;
    const chips = [`<button class="tag-btn${state.tag ? '' : ' active'}" data-tag="">全部</button>`];
    state.tags.forEach((t) => {
      chips.push(
        `<button class="tag-btn${state.tag === t.tag ? ' active' : ''}" data-tag="${esc(t.tag)}">${esc(
          t.tag
        )}<em>${t.count}</em></button>`
      );
    });
    bar.innerHTML = chips.join('');
    bar.querySelectorAll('.tag-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.tag = b.dataset.tag;
        bar.querySelectorAll('.tag-btn').forEach((x) => x.classList.toggle('active', x === b));
        renderList();
      });
    });
  }

  function renderList() {
    const wrap = document.getElementById('cb-list-wrap');
    if (!wrap) return;
    const items = filtered();

    wrap.innerHTML = items.length
      ? `<ul class="cb-list">${items
          .map(
            (c) => `
        <li class="cb-item${c.pinned ? ' pinned' : ''}" data-id="${c.id}">
          <div class="cb-content" title="点击复制到剪贴板">${esc(c.content)}</div>
          <div class="cb-meta">
            ${c.pinned ? '<span class="cb-pin-flag">置顶</span>' : ''}
            ${c.tag ? `<span class="cb-tag">${esc(c.tag)}</span>` : ''}
            <span class="cb-time">${fmtTime(c.created_at)}</span>
            <button class="mini-btn cb-pin" title="${c.pinned ? '取消置顶' : '置顶'}">${c.pinned ? '取消置顶' : '置顶'}</button>
            <button class="mini-btn cb-copy" title="复制到剪贴板">复制</button>
            <button class="mini-btn del cb-del">删除</button>
          </div>
        </li>`
          )
          .join('')}</ul>`
      : '<div class="placeholder" style="min-height:30vh"><div class="placeholder-title">暂无剪贴板记录</div><div>复制任意文本后会自动出现在这里</div></div>';

    wrap.querySelectorAll('.cb-item').forEach((li) => {
      const id = Number(li.dataset.id);
      const item = state.list.find((x) => x.id === id);
      const copyBtn = li.querySelector('.cb-copy');
      copyBtn.addEventListener('click', async () => {
        if (!item) return;
        await window.api.invoke('clipboard:copyBack', item.content);
        copyBtn.textContent = '已复制';
        setTimeout(() => (copyBtn.textContent = '复制'), 1200);
      });
      li.querySelector('.cb-pin').addEventListener('click', async () => {
        await window.api.invoke('clipboard:update', id, { pinned: item && item.pinned ? 0 : 1 });
        await load();
      });
      li.querySelector('.cb-del').addEventListener('click', async () => {
        await window.api.invoke('clipboard:remove', id);
        await load();
      });
    });
  }

  async function activate() {
    const body = document.getElementById('body-clipboard');
    if (!body) return;
    if (!state.off) {
      state.off = window.api.on('clipboard:update', () => load());
      await window.api.invoke('clipboard:tagAll');
    }
    await load();
  }

  window.Modules = window.Modules || {};
  window.Modules.clipboard = { activate };
})();

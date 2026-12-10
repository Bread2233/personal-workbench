(function () {
  const state = { list: [] };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function load() {
    state.list = await window.api.invoke('captures:list');
    render();
  }

  function kindLabel(k) {
    if (k === 'todo') return '待办';
    if (k === 'image') return '图片';
    return '便签';
  }

  function imageHtml(c) {
    const src = c.attachment ? `file://${encodeURI(c.attachment)}` : '';
    return `<div class="cap-image"><img src="${src}" alt="附件"/></div>`;
  }

  function render() {
    const body = document.getElementById('body-capture');
    if (!body) return;

    body.innerHTML = `
      <div class="toolbar">
        <span class="todo-stats">按 Ctrl+Alt+N 随时弹出快捷捕获窗，详情见提示文案</span>
      </div>
      ${
        state.list.length
          ? `<ul class="cb-list">${state.list
              .map(
                (c) => `
            <li class="cb-item cap-item${c.color ? ' colored' : ''}" data-id="${c.id}"${
              c.color ? ` style="border-left:4px solid ${esc(c.color)}"` : ''
            }>
              <div class="cb-meta">
                <span class="cap-kind kind-${c.kind}">${kindLabel(c.kind)}</span>
                <span class="cb-time">${(c.created_at || '').slice(5, 16)}</span>
                <span style="flex:1"></span>
                ${c.kind === 'note' ? '<button class="mini-btn cap-to">转待办</button>' : ''}
                <button class="mini-btn del cap-del">删除</button>
              </div>
              ${c.kind === 'image' ? imageHtml(c) : `<div class="cb-content">${esc(c.content)}</div>`}
            </li>`
              )
              .join('')}</ul>`
          : '<div class="placeholder" style="min-height:30vh"><div class="placeholder-title">暂无捕获</div><div>按 Ctrl+Alt+N 弹出快捷窗口，秒存想法</div></div>'
      }
    `;

    body.querySelectorAll('.cb-item').forEach((li) => {
      const id = Number(li.dataset.id);
      li.querySelector('.cap-del').addEventListener('click', async () => {
        await window.api.invoke('captures:remove', id);
        await load();
      });
      const to = li.querySelector('.cap-to');
      if (to) {
        to.addEventListener('click', async () => {
          const c = state.list.find((x) => x.id === id);
          if (!c) return;
          const t = await window.api.invoke('todos:create', {
            title: c.content,
            note: '来自快捷捕获',
            priority: 1,
            due_date: null,
          });
          await window.api.invoke('captures:update', id, { kind: 'todo', todo_id: t.id });
          await load();
        });
      }
    });
  }

  window.Modules = window.Modules || {};
  window.Modules.capture = { activate: load };
})();

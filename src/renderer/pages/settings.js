(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const LABELS = [
    ['todos', '待办'],
    ['notes', '笔记'],
    ['events', '日程'],
    ['shortcuts', '快捷启动'],
    ['clipboard_history', '剪贴板历史'],
    ['captures', '便签'],
    ['reminders', '提醒'],
    ['pomodoro_records', '番茄钟记录'],
  ];

  const TRASH_MODULES = [
    { key: 'todos', label: '待办', title: (r) => r.title || '', extra: (r) => (r.due_date ? `截止 ${r.due_date}` : '') },
    { key: 'notes', label: '笔记', title: (r) => r.title || '(无标题)', extra: () => '' },
    { key: 'events', label: '日程', title: (r) => r.title || '', extra: (r) => r.date || '' },
    { key: 'shortcuts', label: '快捷启动', title: (r) => r.name || '', extra: (r) => r.target || '' },
    { key: 'captures', label: '便签', title: (r) => r.content || '', extra: (r) => (r.kind === 'todo' ? '待办' : '便签') },
    { key: 'reminders', label: '提醒', title: (r) => r.message || '', extra: (r) => r.repeat_type || '' },
  ];

  let trashCache = {};

  async function load() {
    const body = document.getElementById('body-settings');
    if (!body) return;
    const [stats, backups, bkDir, ...trashes] = await Promise.all([
      window.api.invoke('data:stats'),
      window.api.invoke('backup:list'),
      window.api.invoke('backup:getDir'),
      ...TRASH_MODULES.map((m) => window.api.invoke(`${m.key}:trash`)),
    ]);
    trashCache = {};
    TRASH_MODULES.forEach((m, i) => (trashCache[m.key] = trashes[i] || []));
    const trashTotal = Object.values(trashCache).reduce((a, l) => a + l.length, 0);

    body.innerHTML = `
      <div class="set-grid">
        <div class="dash-card">
          <div class="dash-card-title">数据管理</div>
          <div class="set-rows">
            ${LABELS.map(
              ([key, label]) => `
              <div class="set-row">
                <span class="set-row-label">${label}</span>
                <span class="set-row-count">${stats[key]} 条</span>
              </div>`
            ).join('')}
          </div>
          <p class="set-hint">一键清理会删除：已完成待办、过期日程、全部番茄钟记录与剪贴板历史、已停用的单次提醒。笔记、便签与回收站不受影响。</p>
          <button class="btn-primary" id="set-clear">一键清理可丢弃数据</button>
          <span class="set-msg" id="set-clear-msg"></span>
        </div>
        <div class="dash-card">
          <div class="dash-card-title">回收站 ${trashTotal ? `<span class="set-trash-count">${trashTotal} 项</span>` : ''}</div>
          <div id="trash-body">${renderTrash()}</div>
          ${trashTotal ? '<button class="btn danger" id="trash-empty">清空回收站</button>' : ''}
          <span class="set-msg" id="trash-msg"></span>
        </div>
        <div class="dash-card">
          <div class="dash-card-title">数据备份</div>
          <div class="set-backup">
            <button class="btn primary" id="set-backup">备份数据</button>
            <button class="btn" id="set-restore">恢复备份</button>
            <button class="btn" id="set-auto-backup">立即自动备份</button>
            <span class="set-msg" id="set-backup-msg"></span>
          </div>
          <p class="set-hint">自动备份每 6 小时执行一次，最多保留 7 份。</p>
          <div class="set-row">
            <span class="set-row-label">备份文件夹</span>
            <span class="set-dir" id="set-bk-dir" title="${esc(bkDir)}">${esc(bkDir)}</span>
            <button class="mini-btn" id="set-bk-choose">选择…</button>
            <button class="mini-btn" id="set-bk-reset">恢复默认</button>
          </div>
          <div class="set-rows">
            ${
              (backups || []).length
                ? backups
                    .slice(0, 7)
                    .map(
                      (b) => `
                <div class="set-row">
                  <span class="set-row-label">${esc(b.name)}</span>
                  <button class="mini-btn" data-bk="${esc(b.path)}">恢复</button>
                </div>`
                    )
                    .join('')
                : '<div class="set-row"><span class="set-row-label">暂无自动备份</span></div>'
            }
          </div>
        </div>
        <div class="dash-card">
          <div class="dash-card-title">外观</div>
          <div class="set-rows">
            <div class="set-row">
              <span class="set-row-label">主题模式（侧边栏「主题」按钮循环切换）</span>
              <span class="set-kbd">自动 / 浅色 / 深色</span>
            </div>
            <div class="set-row set-row-col">
              <span class="set-row-label">强调色（点选或自定义取色）</span>
              <div class="accent-palette" id="accent-palette"></div>
              <label class="accent-custom">
                <span>自定义</span>
                <input type="color" id="accent-custom" value="${document.body.dataset.accent || '#4f8cff'}">
              </label>
            </div>
          </div>
        </div>
        <div class="dash-card">
          <div class="dash-card-title">快捷键与说明</div>
          <div class="set-rows">
            ${[
              ['Ctrl + K', '全局搜索'],
              ['Ctrl + Alt + N', '快捷捕获便签'],
              ['Ctrl + S', '笔记页保存'],
              ['Esc', '关闭弹窗'],
            ]
              .map(
                ([k, d]) => `
                <div class="set-row">
                  <span class="set-row-label">${d}</span>
                  <span class="set-kbd">${k}</span>
                </div>`
              )
              .join('')}
          </div>
          <p class="set-hint">关闭窗口会最小化到系统托盘，托盘图标右键可退出应用。</p>
        </div>
      </div>
    `;

    bindMainEvents();
    bindTrashEvents();
    bindAccentEvents();
  }

  function bindAccentEvents() {
    const palette = document.getElementById('accent-palette');
    const custom = document.getElementById('accent-custom');
    if (!palette) return;
    const current = document.body.dataset.accent || '#4f8cff';
    const PRESETS = ['#4f8cff', '#7850ff', '#e5484d', '#f28b2b', '#2fb344', '#0bb5c8', '#e8346d'];
    palette.innerHTML = PRESETS.map(
      (c) =>
        `<button class="accent-dot${c === current ? ' active' : ''}" data-c="${c}" style="background:${c}"></button>`
    ).join('');

    const apply = async (c, el) => {
      await window.api.invoke('settings:set', 'app.accent', c);
      document.body.dataset.accent = c;
      document.body.style.setProperty('--accent', c);
      document.body.style.setProperty('--accent-soft', `rgba(${hexRgb(c).join(', ')}, 0.16)`);
      document.body.style.setProperty('--sidebar-active-bg', `rgba(${hexRgb(c).join(', ')}, 0.22)`);
      if (custom) custom.value = c;
      palette.querySelectorAll('.accent-dot').forEach((x) => x.classList.toggle('active', x === el));
    };

    palette.querySelectorAll('.accent-dot').forEach((b) => {
      b.addEventListener('click', () => apply(b.dataset.c, b));
    });
    if (custom) {
      custom.addEventListener('input', () => apply(custom.value, null));
    }
  }

  function hexRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function renderTrash() {
    let html = '';
    for (const m of TRASH_MODULES) {
      const items = trashCache[m.key] || [];
      if (!items.length) continue;
      html += `
        <div class="trash-group">
          <div class="trash-group-head">${m.label}</div>
          ${items
            .map(
              (r) => `
            <div class="trash-item" data-key="${m.key}" data-id="${r.id}">
              <span class="trash-title">${esc(m.title(r))}</span>
              <span class="trash-extra">${esc(m.extra(r))}</span>
              <span class="trash-ops">
                <button class="mini-btn trash-restore">恢复</button>
                <button class="mini-btn del trash-purge">删除</button>
              </span>
            </div>`
            )
            .join('')}
        </div>`;
    }
    return html || '<p class="set-hint">回收站是空的。</p>';
  }

  function bindMainEvents() {
    const msg = document.getElementById('set-clear-msg');
    document.getElementById('set-clear').addEventListener('click', async () => {
      if (!window.confirm('确定清理以上可丢弃数据？此操作不可撤销。')) return;
      const r = await window.api.invoke('data:clearTrash');
      const total = Object.values(r.removed).reduce((a, b) => a + b, 0);
      msg.textContent = `已清理 ${total} 条记录`;
      msg.style.color = 'var(--success)';
      await load();
    });

    const bkMsg = document.getElementById('set-backup-msg');
    document.getElementById('set-backup').addEventListener('click', async () => {
      bkMsg.textContent = '备份中…';
      const r = await window.api.invoke('backup:create');
      bkMsg.textContent = r.canceled ? '' : r.ok ? `已备份：${r.path}` : '备份失败';
      bkMsg.style.color = r.ok ? 'var(--success)' : 'var(--danger)';
    });
    document.getElementById('set-restore').addEventListener('click', async () => {
      if (!window.confirm('恢复将覆盖当前全部数据，确定继续？')) return;
      bkMsg.textContent = '恢复中…';
      const r = await window.api.invoke('backup:restore');
      bkMsg.textContent = r.canceled ? '' : r.ok ? '恢复成功' : `恢复失败：${r.error || ''}`;
      bkMsg.style.color = r.ok ? 'var(--success)' : 'var(--danger)';
      if (r.ok) await load();
    });
    document.getElementById('set-auto-backup').addEventListener('click', async () => {
      const r = await window.api.invoke('backup:autoCreate');
      bkMsg.textContent = r.ok ? `已自动备份：${r.path}` : `失败：${r.error || ''}`;
      bkMsg.style.color = r.ok ? 'var(--success)' : 'var(--danger)';
      await load();
    });

    const dirEl = document.getElementById('set-bk-dir');
    document.getElementById('set-bk-choose').addEventListener('click', async () => {
      const r = await window.api.invoke('backup:setDir');
      if (r.canceled) return;
      if (dirEl) {
        dirEl.textContent = r.dir;
        dirEl.title = r.dir;
      }
    });
    document.getElementById('set-bk-reset').addEventListener('click', async () => {
      const r = await window.api.invoke('backup:resetDir');
      if (dirEl) {
        dirEl.textContent = r.dir;
        dirEl.title = r.dir;
      }
    });
    document.querySelectorAll('[data-bk]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!window.confirm('用该自动备份恢复？将覆盖当前全部数据。')) return;
        const r = await window.api.invoke('backup:restore', b.dataset.bk);
        bkMsg.textContent = r.ok ? '恢复成功' : `恢复失败：${r.error || ''}`;
        bkMsg.style.color = r.ok ? 'var(--success)' : 'var(--danger)';
        if (r.ok) await load();
      });
    });
  }

  function bindTrashEvents() {
    document.querySelectorAll('.trash-item').forEach((li) => {
      const key = li.dataset.key;
      const id = Number(li.dataset.id);
      li.querySelector('.trash-restore').addEventListener('click', async () => {
        await window.api.invoke(`${key}:restore`, id);
        await load();
      });
      li.querySelector('.trash-purge').addEventListener('click', async () => {
        if (!window.confirm('彻底删除这条记录？无法恢复。')) return;
        await window.api.invoke(`${key}:purge`, id);
        await load();
      });
    });
    const empty = document.getElementById('trash-empty');
    if (empty) {
      empty.addEventListener('click', async () => {
        if (!window.confirm('清空回收站，全部彻底删除？此操作不可撤销。')) return;
        for (const m of TRASH_MODULES) await window.api.invoke(`${m.key}:purgeAll`);
        await load();
      });
    }
  }

  window.Modules = window.Modules || {};
  window.Modules.settings = { activate: load };
})();

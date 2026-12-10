const PAGES = [
  { id: 'dashboard', label: '今日总览', sub: '今日待办 · 日程 · 番茄状态' },
  { id: 'todos', label: '待办', sub: '增删改查 · 优先级 · 截止日期 · 过滤' },
  { id: 'notes', label: '笔记', sub: 'Markdown · 标签 · 搜索 · 置顶' },
  { id: 'calendar', label: '日程', sub: '月视图 · 事件 · 到期提醒' },
  { id: 'launcher', label: '快捷启动', sub: '软件 · 文件 · 网站快捷方式' },
  { id: 'monitor', label: '系统监控', sub: 'CPU · 内存 · 磁盘实时采集' },
  { id: 'pomodoro', label: '番茄钟', sub: '专注计时 · 自定义时长' },
  { id: 'clipboard', label: '剪贴板', sub: '复制历史 · 一键回粘贴' },
  { id: 'capture', label: '便签', sub: 'Ctrl+Alt+N 秒存想法' },
  { id: 'reminders', label: '提醒', sub: '自定义周期提醒' },
  { id: 'weather', label: '天气农历', sub: '今日天气 · 农历 · 节假日' },
  { id: 'settings', label: '设置', sub: '数据管理 · 备份恢复 · 快捷键' },
];

let currentPage = PAGES[0].id;

function renderNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';
  for (const page of PAGES) {
    const item = document.createElement('div');
    item.className = 'nav-item' + (page.id === currentPage ? ' active' : '');
    item.dataset.page = page.id;
    item.innerHTML = `<span class="nav-dot"></span><span>${page.label}</span>`;
    item.addEventListener('click', () => switchPage(page.id));
    nav.appendChild(item);
  }
}

function renderPages() {
  const content = document.getElementById('content');
  content.innerHTML = '';
  for (const page of PAGES) {
    const section = document.createElement('section');
    section.className = 'page' + (page.id === currentPage ? ' active' : '');
    section.id = 'page-' + page.id;
    section.innerHTML = `
      <div class="page-title">${page.label}</div>
      <div class="page-sub">${page.sub || ''}</div>
      <div class="page-body" id="body-${page.id}"></div>
    `;
    content.appendChild(section);
  }
}

// 未开发模块显示占位
function showPlaceholder(id) {
  const body = document.getElementById('body-' + id);
  if (!body || body.children.length) return;
  body.innerHTML = `
    <div class="placeholder">
      <div class="placeholder-title">模块开发中</div>
      <div>该模块将在后续迭代中实现</div>
    </div>`;
}

// 激活页面：已开发模块刷新内容，未开发模块显示占位
function activatePage(id) {
  const mod = window.Modules && window.Modules[id];
  if (mod && typeof mod.activate === 'function') mod.activate();
  else showPlaceholder(id);
}

function switchPage(id) {
  currentPage = id;
  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.page === id);
  });
  document.querySelectorAll('.page').forEach((el) => {
    el.classList.toggle('active', el.id === 'page-' + id);
  });
  activatePage(id);
}

// 供模块（如今日总览快捷入口）跳转页面
window.App = { switchPage };

// ---------- 全局搜索 Ctrl+K ----------
const GROUPS = [
  { key: 'todos', label: '待办', page: 'todos', sub: (r) => (r.status ? '已完成' : '待办') },
  { key: 'notes', label: '笔记', page: 'notes', sub: () => '笔记' },
  { key: 'events', label: '日程', page: 'calendar', sub: (r) => r.date || '' },
  { key: 'shortcuts', label: '快捷启动', page: 'launcher', sub: () => '启动项' },
  { key: 'captures', label: '便签', page: 'capture', sub: (r) => (r.kind === 'todo' ? '待办' : '便签') },
  { key: 'reminders', label: '提醒', page: 'reminders', sub: (r) => r.repeat_type || '' },
];

let searchItems = [];
let searchActive = 0;

function searchEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function openSearch() {
  document.getElementById('search-mask').classList.remove('hidden');
  const input = document.getElementById('search-input');
  input.value = '';
  document.getElementById('search-results').innerHTML = '';
  searchItems = [];
  searchActive = 0;
  input.focus();
}

function closeSearch() {
  document.getElementById('search-mask').classList.add('hidden');
}

function jumpTo(id) {
  closeSearch();
  switchPage(id);
}

function renderResults() {
  const box = document.getElementById('search-results');
  if (!searchItems.length) {
    box.innerHTML = '<div class="search-empty">没有匹配结果</div>';
    return;
  }
  box.innerHTML = GROUPS.map((g) => {
    const rows = searchItems.filter((x) => x.group === g.key);
    if (!rows.length) return '';
    return (
      `<div class="search-group">${g.label}</div>` +
      rows
        .map(
          (r) =>
            `<div class="search-item ${r.index === searchActive ? 'active' : ''}" data-i="${r.index}">
              <span class="si-title">${searchEsc(r.title)}</span>
              <span class="si-sub">${searchEsc(r.sub)}</span>
            </div>`
        )
        .join('')
    );
  }).join('');
  box.querySelectorAll('.search-item').forEach((el) => {
    el.addEventListener('click', () => {
      const it = searchItems[Number(el.dataset.i)];
      if (it) jumpTo(it.page);
    });
  });
}

function doSearch(q) {
  const s = q.trim();
  if (!s) {
    searchItems = [];
    searchActive = 0;
    renderResults();
    return;
  }
  window.api.invoke('search:all', s).then((res) => {
    searchItems = [];
    for (const g of GROUPS) {
      for (const row of res[g.key] || []) {
        searchItems.push({
          group: g.key,
          page: g.page,
          index: searchItems.length,
          title: row.title || row.content || row.message || row.name,
          sub: g.sub(row),
        });
      }
    }
    searchActive = 0;
    renderResults();
  });
}

function moveActive(delta) {
  if (!searchItems.length) return;
  searchActive = (searchActive + delta + searchItems.length) % searchItems.length;
  renderResults();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (document.getElementById('search-mask').classList.contains('hidden')) openSearch();
    else closeSearch();
    return;
  }
  if (document.getElementById('search-mask').classList.contains('hidden')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeSearch();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (searchItems[searchActive]) jumpTo(searchItems[searchActive].page);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    moveActive(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    moveActive(-1);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('search-input');
  if (!input) return;
  let debounce = null;
  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => doSearch(input.value), 180);
  });
  document.getElementById('search-mask').addEventListener('click', (e) => {
    if (e.target.id === 'search-mask') closeSearch();
  });
});

const THEME_MODES = ['auto', 'light', 'dark'];
const ACCENT_PRESETS = ['#4f8cff', '#7850ff', '#e5484d', '#f28b2b', '#2fb344', '#0bb5c8', '#e8346d'];

async function initTheme() {
  const saved = localStorage.getItem('theme'); // auto | light | dark
  const savedAccent = await window.api.invoke('settings:get', 'app.accent');
  const mode = THEME_MODES.includes(saved) ? saved : 'auto';
  applyTheme(mode, savedAccent || ACCENT_PRESETS[0]);

  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', () => {
    if (localStorage.getItem('theme') === 'auto') applyTheme('auto', getAccent());
  });

  const btn = document.getElementById('theme-toggle');
  btn.textContent = `主题：${mode === 'auto' ? '跟随系统' : mode === 'dark' ? '深色' : '浅色'}`;
  btn.addEventListener('click', async () => {
    const saved = localStorage.getItem('theme');
    const cur = THEME_MODES.includes(saved) ? saved : 'auto';
    const next = THEME_MODES[(THEME_MODES.indexOf(cur) + 1) % 3];
    localStorage.setItem('theme', next);
    btn.textContent = `主题：${next === 'auto' ? '跟随系统' : next === 'dark' ? '深色' : '浅色'}`;
    applyTheme(next, getAccent());
  });
}

function getAccent() {
  return document.body.dataset.accent || ACCENT_PRESETS[0];
}

function applyTheme(mode, accent) {
  if (mode === 'auto') {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.body.dataset.theme = dark ? 'dark' : 'light';
  } else {
    document.body.dataset.theme = mode;
  }
  document.body.dataset.accent = accent;
  document.body.style.setProperty('--accent', accent);
  document.body.style.setProperty('--accent-soft', hexToSoft(accent));
  document.body.style.setProperty('--sidebar-active-bg', hexToSoft(accent));
}

function hexToSoft(hex) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.16)`;
}

async function checkDb() {
  const badge = document.getElementById('status-badge');
  try {
    await window.api.invoke('db:ping');
    badge.textContent = 'DB OK';
    badge.classList.add('ok');
  } catch (err) {
    badge.textContent = 'DB FAIL';
    badge.classList.add('fail');
    console.error(err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  renderPages();
  PAGES.forEach((p) => showPlaceholder(p.id));
  activatePage(currentPage);
  initTheme();
  checkDb();
});

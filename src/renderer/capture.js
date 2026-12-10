(function () {
  const input = document.getElementById('cap-input');
  input.focus();

  const COLOR_MAP = [
    [/^(红|重要|紧急)[:：]\s*/i, '#e5484d'],
    [/^(橙|提醒)[:：]\s*/i, '#f76b15'],
    [/^(黄|注意)[:：]\s*/i, '#f5b301'],
    [/^(绿|完成)[:：]\s*/i, '#2fb344'],
    [/^(蓝|信息|链接)[:：]\s*/i, '#4f8cff'],
    [/^(紫|想法)[:：]\s*/i, '#8e4ec6'],
  ];

  function detectColor(text) {
    for (const [re, color] of COLOR_MAP) {
      if (re.test(text)) return { color, clean: text.replace(re, '').trim() };
    }
    return { color: null, clean: text };
  }

  async function save(kind) {
    const { color, clean } = detectColor(input.value);
    const text = (clean || '').trim();
    if (!text) return;
    if (kind === 'todo') {
      const t = await window.api.invoke('todos:create', {
        title: text,
        note: '',
        priority: 1,
        due_date: null,
      });
      await window.api.invoke('captures:create', {
        content: text,
        kind: 'todo',
        todo_id: t.id,
        color,
      });
    } else {
      await window.api.invoke('captures:create', {
        content: text,
        kind: 'note',
        todo_id: null,
        color,
      });
    }
    window.close();
  }

  async function saveImage(file) {
    const name = `cap-${Date.now()}.png`;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      await window.api.invoke('captures:saveImage', buf, name);
      window.close();
    } catch (err) {
      input.value = `图片保存失败：${err.message}`;
    }
  }

  input.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    for (const it of items || []) {
      if (it.type && it.type.startsWith('image/')) {
        e.preventDefault();
        const file = it.getAsFile();
        if (file) saveImage(file);
        return;
      }
    }
  });

  document.getElementById('cap-note').addEventListener('click', () => save('note'));
  document.getElementById('cap-todo').addEventListener('click', () => save('todo'));
  document.getElementById('cap-close').addEventListener('click', () => window.close());

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save('todo');
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      save('note');
    } else if (e.key === 'Escape') {
      window.close();
    }
  });
})();

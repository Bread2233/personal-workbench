const { clipboard } = require('electron');
const db = require('../db');
const { deriveTag } = require('./tag');

const POLL_MS = 1000;
const MAX_KEEP = 300;

let last = '';
let timer = null;
let onAdd = null;

function poll() {
  const text = clipboard.readText();
  if (!text || text === last) return;
  last = text;
  const d = db.get();
  const prev = d.prepare('SELECT content FROM clipboard_history ORDER BY id DESC LIMIT 1').get();
  if (prev && prev.content === text) return;
  d.prepare('INSERT INTO clipboard_history (content, type, tag) VALUES (?, ?, ?)').run(text, 'text', deriveTag(text));
  // 保留最近的 N 条 + 全部置顶项
  d.prepare(
    'DELETE FROM clipboard_history WHERE pinned = 0 AND id NOT IN (SELECT id FROM clipboard_history WHERE pinned = 0 ORDER BY id DESC LIMIT ?)'
  ).run(MAX_KEEP);
  if (onAdd) onAdd();
}

function start(cb) {
  onAdd = cb || null;
  last = clipboard.readText();
  poll();
  timer = setInterval(poll, POLL_MS);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { start, stop };

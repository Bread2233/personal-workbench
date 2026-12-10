const test = require('node:test');
const assert = require('node:assert/strict');
const { occursOn } = require('../src/main/recurrence');

const ev = (date, repeatRule) => ({ date, repeat_rule: repeatRule });

test('none：只在开始当天出现', () => {
  const e = ev('2026-12-10', 'none');
  assert.equal(occursOn(e, '2026-12-10'), true);
  assert.equal(occursOn(e, '2026-12-11'), false);
  assert.equal(occursOn(e, '2026-12-09'), false);
});

test('daily：从开始日期起每天出现，之前不出现', () => {
  const e = ev('2026-12-10', 'daily');
  assert.equal(occursOn(e, '2026-12-09'), false);
  assert.equal(occursOn(e, '2026-12-10'), true);
  assert.equal(occursOn(e, '2027-06-01'), true);
});

test('weekly：命中同一星期几', () => {
  const e = ev('2026-12-10', 'weekly');
  // 2026-12-10 是周四，2026-12-17 也是周四
  assert.equal(new Date('2026-12-10T00:00:00').getDay(), 4);
  assert.equal(occursOn(e, '2026-12-17'), true);
  assert.equal(occursOn(e, '2026-12-11'), false);
  assert.equal(occursOn(e, '2026-12-09'), false);
});

test('weekly：开始日期之前不出现，即使星期几相同', () => {
  const e = ev('2026-12-10', 'weekly');
  assert.equal(occursOn(e, '2026-12-03'), false);
});

test('monthly：只在同一天出现', () => {
  const e = ev('2026-01-15', 'monthly');
  assert.equal(occursOn(e, '2026-01-15'), true);
  assert.equal(occursOn(e, '2026-02-15'), true);
  assert.equal(occursOn(e, '2026-03-15'), true);
  assert.equal(occursOn(e, '2026-02-16'), false);
  assert.equal(occursOn(e, '2025-12-15'), false);
});

test('monthly：31 日在没有 31 号的月份不出现', () => {
  const e = ev('2026-01-31', 'monthly');
  assert.equal(occursOn(e, '2026-03-31'), true);
  assert.equal(occursOn(e, '2026-02-28'), false);
});

test('未知规则不出现，缺省规则按 none 处理', () => {
  assert.equal(occursOn(ev('2026-12-10', 'yearly'), '2026-12-10'), false);
  const noRule = { date: '2026-12-10' };
  assert.equal(occursOn(noRule, '2026-12-10'), true);
  assert.equal(occursOn(noRule, '2026-12-11'), false);
});

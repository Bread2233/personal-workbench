const test = require('node:test');
const assert = require('node:assert/strict');
const { deriveTag } = require('../src/main/tag');

test('空内容没有分类', () => {
  assert.equal(deriveTag(''), null);
  assert.equal(deriveTag('   '), null);
  assert.equal(deriveTag(null), null);
  assert.equal(deriveTag(undefined), null);
});

test('链接 / 邮箱 / 手机号 / 身份证号', () => {
  assert.equal(deriveTag('https://github.com/Bread2233/personal-workbench'), '链接');
  assert.equal(deriveTag('HTTP://example.com/a?b=1'), '链接');
  assert.equal(deriveTag('user.name+tag@example.co.uk'), '邮箱');
  assert.equal(deriveTag('13800138000'), '手机号');
  assert.equal(deriveTag('+8613800138000'), '手机号');
  assert.equal(deriveTag('110101199003071234'), '身份证号');
});

test('日期与账号/代码', () => {
  assert.equal(deriveTag('2026-12-10'), '日期');
  assert.equal(deriveTag('2026/1/5'), '日期');
  assert.equal(deriveTag('v1.2.3'), '账号/代码');
  assert.equal(deriveTag('abc_123-x.y'), '账号/代码');
  assert.equal(deriveTag('12345'), '账号/代码');
  assert.equal(deriveTag('id42'), '账号/代码');
});

test('密钥/编码：含 + / = 的长串', () => {
  assert.equal(deriveTag('AbCdEf0123456789+/=='), '密钥/编码');
});

test('短中文归为短文本，长中文归为普通文本', () => {
  assert.equal(deriveTag('买牛奶'), '短文本');
  assert.equal(deriveTag('今天要记得把周报发给团队然后确认下周的排期'), '普通文本');
});

test('首行超过 80 字符算长文本', () => {
  assert.equal(deriveTag('a'.repeat(81)), '长文本');
  assert.equal(deriveTag('中'.repeat(80)), '普通文本');
});

test('多行内容只看第一行', () => {
  assert.equal(deriveTag('https://example.com\n第二行随便写'), '链接');
  assert.equal(deriveTag('第一行是中文\nhttps://example.com'), '短文本');
});

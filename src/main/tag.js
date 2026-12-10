const RULES = [
  { re: /^https?:\/\/\S+/i, tag: '链接' },
  { re: /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/, tag: '邮箱' },
  { re: /^\+?\d{7,15}$/, tag: '手机号' },
  { re: /^(?:\d{18}|\d{17}[Xx])$/, tag: '身份证号' },
  { re: /^(?:19|20)\d{2}(?:-?|\/)\d{1,2}(?:-?|\/)\d{1,2}$/, tag: '日期' },
  { re: /^[A-Za-z0-9._-]+$/, tag: '账号/代码' },
  { re: /^[0-9A-Za-z+/]{16,}={0,2}$/, tag: '密钥/编码' },
];

function deriveTag(content) {
  const text = String(content || '').trim();
  if (!text) return null;
  const firstLine = text.split(/\r?\n/, 1)[0].trim();
  if (firstLine.length > 80) return '长文本';
  for (const r of RULES) {
    if (r.re.test(firstLine)) return r.tag;
  }
  const cn = (firstLine.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (cn === 0) return '代码';
  if (firstLine.length <= 12) return '短文本';
  return '普通文本';
}

module.exports = { deriveTag };

// データ JSON の書き出し。tools/data_format.py と同じ書式（1 要素 = 1 行）にする。
//   {
//     "title": "膝に矢",
//     "lines": [
//       {"id": 1, "next": 2, "text": "...", "left": "mo"},
//       ...
//     ]
//   }

const value = (v) => {
  if (Array.isArray(v)) return '[' + v.map(value).join(', ') + ']';
  if (v && typeof v === 'object') return object(v);
  return JSON.stringify(v);
};
const object = (d) => '{' + Object.entries(d).map(([k, v]) => `${JSON.stringify(k)}: ${value(v)}`).join(', ') + '}';

export function formatTable(key, items) {
  if (!items.length) return `{\n  ${JSON.stringify(key)}: []\n}\n`;
  return `{\n  ${JSON.stringify(key)}: [\n` + items.map((it) => '    ' + object(it)).join(',\n') + '\n  ]\n}\n';
}

// 会話の 1 行。空のものは省く（id・next・text は常に書く）
export const LINE_KEYS = ['id', 'next', 'text', 'left', 'right', 'back', 'balloon', 'center', 'choices', 'effect'];
const REQUIRED = new Set(['id', 'next', 'text']);

export function normalizeLine(line) {
  const out = {};
  for (const k of LINE_KEYS) {
    let v = line[k];
    if (REQUIRED.has(k)) { out[k] = v ?? (k === 'text' ? '' : 0); continue; }
    if (v == null || v === '' || v === 0 || (Array.isArray(v) && v.length === 0)) continue;
    if (k === 'choices') v = v.map((c) => ({ text: c.text ?? '', next: c.next ?? 0 }));
    out[k] = v;
  }
  return out;
}

// 会話のファイル。title（一覧に出す題名）は空なら書かない
export function formatDialog(lines, title = '') {
  const body = formatTable('lines', lines.map(normalizeLine));
  return title ? body.replace('{\n', `{\n  "title": ${JSON.stringify(title)},\n`) : body;
}

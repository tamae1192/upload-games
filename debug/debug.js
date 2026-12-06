// デバッグ画面：会話・日程・能力の変動（StreamingAssets の JSON）を一覧し、並べて確認・編集する。
// 編集内容は localStorage（gamedata.js の setOverride）に入り、ゲーム側はそれを優先して読む。
// 「ファイルに保存」でリポジトリの JSON へ直接書き込む（Chrome / Edge。ほかは「JSON をダウンロード」して差し替える）。
import {
  GAME, characterImage, characterName, characterIds, backgroundIds, centerImageIds,
  loadOriginalText, parseJson, getOverrides, setOverride, clearOverrides, listDialogs, dialogPath,
  SCHEDULE_PATH, EFFECTS_PATH, GAME_PATH, IS_EMBEDDED,
} from '../js/core/gamedata.js';
import { CAN_WRITE, writeDataFile, getSaved, setSaved, forgetFolder } from './files.js';
import { completeLine } from '../js/core/data.js';
import { formatTable, formatDialog } from '../js/core/format.js';
import { STAT_KEYS } from '../js/core/state.js';

const $ = (id) => document.getElementById(id);
const GAME_PAGE = globalThis.__GAME_PAGE__ ?? '../index.html';
const EFFECT_FIELDS = [...STAT_KEYS, ['motivation', 'やる気'], ['flag', 'フラグ番号'], ['flag_comment', 'フラグ名'], ['comment', 'メモ']];
const TEXT_FIELDS = new Set(['flag_comment', 'comment']);
const BALLOONS = [['left_b', '◀ 左'], ['normal_b', '● 地の文'], ['right_b', '右 ▶']];
const MAX_CHOICES = 3; // Unity 版のボタン数

const charas = characterIds().sort();
const backgrounds = backgroundIds().sort();
const centers = centerImageIds().sort();
let events = [];          // 会話：[{ name, title, tags: [], lines, search }]
let effects = new Map();  // id → 効果（会話の効果番号の説明用）
let current = null;       // 編集中のファイル { kind, name, path, original, items, title, base }
let scheduleDays = [];    // 日程（会話の使われ方の表示用）
const meta = new WeakMap(); // item → { el, dirty, detailsOpen }
const m = (item) => { if (!meta.has(item)) meta.set(item, {}); return meta.get(item); };

const KINDS = {
  dialog: { key: 'lines', format: (items, title) => formatDialog(items, title) },
  effects: {
    key: 'effects',
    format: (items) => formatTable('effects', items.map((e) => Object.fromEntries(
      [['id', e.id], ...EFFECT_FIELDS.map(([k]) => [k, e[k] ?? (TEXT_FIELDS.has(k) ? '' : 0)])]))),
  },
  schedule: {
    key: 'days',
    format: (items) => formatTable('days', items.map((d) => ({
      day: d.day,
      morning: d.morning.map(eventOut),
      afternoon: d.afternoon.map(eventOut),
    }))),
  },
  // game.json のうち endings と lastDate（title の欄に入れる）だけを直す。ほかの項目は元のファイルのまま書き戻す
  endings: {
    key: 'endings',
    titleOf: (data) => int(data.lastDate),
    format: (items, lastDate, base) => JSON.stringify({ ...base, lastDate, endings: items.map(endingOut) }, null, 2) + '\n',
  },
};
const endingOut = (e) => ({ flag: int(e.flag), dialog: e.dialog ?? '', label: e.label ?? '' });
const titleOf = (kind, data) => (KINDS[kind].titleOf ?? ((d) => String(d.title ?? '')))(data);
const eventOut = (e) => (e.condition ? { dialog: e.dialog, condition: e.condition } : { dialog: e.dialog });
const serialize = () => KINDS[current.kind].format(current.items, current.title, current.base);
const int = (v) => Number.parseInt(v, 10) || 0;
const oneLine = (s) => (s ?? '').replaceAll('\n', ' ');
const searchText = (title, lines) => [title, ...lines.map((l) => l.text)].join('\n').toLowerCase();
// 会話の見出し：題名があれば「題名（ファイル名）」
const eventLabel = (name) => { const t = events.find((e) => e.name === name)?.title; return t ? `${t}（${name}）` : name; };

// ---------- 読み込み ----------

const readText = async (path) => getOverrides()[path] ?? loadOriginalText(path);

async function loadEffects() {
  const data = parseJson(await readText(EFFECTS_PATH), EFFECTS_PATH);
  effects = new Map((data.effects ?? []).map((e) => [int(e.id), e]));
}

// 効果番号 → 「社交性 -10 / 開発力 +10」
function effectSummary(id) {
  const e = effects.get(id);
  if (!e) return id ? `効果 ${id}（未定義）` : '';
  const parts = STAT_KEYS.map(([k, label]) => [label, int(e[k])])
    .filter(([, v]) => v !== 0).map(([label, v]) => `${label} ${v > 0 ? '+' : ''}${v}`);
  if (int(e.flag)) parts.push(`フラグ ${e.flag}`);
  return parts.join(' / ') || '変化なし';
}

// 会話名 → 使われ方（day N / メニュー / エンディング…）
function computeTags(days) {
  const tags = new Map();
  const tag = (name, t) => { if (!name) return; if (!tags.has(name)) tags.set(name, []); tags.get(name).push(t); };
  for (const d of days) for (const e of [...(d.morning ?? []), ...(d.afternoon ?? [])]) tag(e.dialog, `day ${d.day}`);
  GAME.menu.forEach((a) => tag(a.dialog, `メニュー:${a.label}`));
  GAME.endings.forEach((e) => tag(e.dialog, `エンディング:${e.label}`));
  tag(GAME.gameOverDialog, 'ゲームオーバー');
  return tags;
}

const tagOrder = (t) => Math.min(...t.map((x) => (x.startsWith('day ') ? Number(x.slice(4)) : 1000)), 2000);

function applyTags(tags) {
  for (const e of events) { e.tags = [...new Set(tags.get(e.name) ?? [])]; e.order = tagOrder(e.tags); }
  // 日付順 → メニュー等 → 未使用 の順に並べる
  events.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

async function loadDialogEntry(name) {
  let lines = [];
  let title = '';
  try {
    const data = parseJson(await readText(dialogPath(name)), name);
    lines = (data.lines ?? []).map(completeLine);
    title = String(data.title ?? '');
  } catch { /* 無い・壊れている */ }
  return { name, title, lines, search: searchText(title, lines) };
}

async function loadEventList() {
  const days = parseJson(await readText(SCHEDULE_PATH), SCHEDULE_PATH).days ?? [];
  scheduleDays = days;
  const tags = computeTags(days);
  let names = await listDialogs();
  // ディレクトリ一覧が取れない環境では参照されている名前だけでも出す
  if (names.length === 0) names = [...tags.keys()].sort();
  events = await Promise.all(names.map(loadDialogEntry));
  applyTags(tags);
}

// 日程を編集したら一覧の「day N」表示と並びを更新する
function refreshTags() {
  scheduleDays = current.items;
  applyTags(computeTags(current.items));
  renderScheduleEditor();
}

// ---------- 一覧 ----------

function renderEventList() {
  const q = $('search').value.trim().toLowerCase();
  // 日程・能力の変動：会話とは別の「ゲーム全体の表」なので、色とアイコンの付いたカードにする
  const special = (kind, icon, title, file, desc, path) => {
    const li = document.createElement('li');
    li.className = `event special ${kind}` + (current?.kind === kind ? ' active' : '');
    li.innerHTML = `<div class="icon">${icon}</div><div class="body"><div class="name">${title} <small>${file}</small></div><div class="tags">${desc}</div></div>`;
    li.querySelector('.name').insertAdjacentHTML('beforeend', badgeHtml(path));
    li.addEventListener('click', () => openSpecial(kind));
    return li;
  };
  const shown = events.filter((e) => !q || e.name.toLowerCase().includes(q) || e.tags.join(' ').includes(q) || e.search.includes(q));
  const heading = (text) => { const li = document.createElement('li'); li.className = 'list-heading'; li.textContent = text; return li; };
  $('event-list').replaceChildren(
    heading('ゲーム全体'),
    special('schedule', '📅', '日程', 'schedule.json', '何日目にどのイベントを起こすか（ドラッグで並び替え）', SCHEDULE_PATH),
    special('effects', '📊', '能力の変動', 'effects.json', '会話の「効果番号」で使う能力の増減・フラグ', EFFECTS_PATH),
    special('endings', '🏁', 'エンディング', 'game.json', '何日目に、どのフラグでどのエンディングを見るか', GAME_PATH),
    heading(`会話（${shown.length}${shown.length === events.length ? '' : ` / ${events.length}`}）`),
    ...shown
      .map((e) => {
        const li = document.createElement('li');
        li.className = 'event' + (current?.kind === 'dialog' && current.name === e.name ? ' active' : '');
        li.innerHTML = `<div class="name"><span></span> <small></small></div><div class="tags"></div><div class="preview"></div>`;
        li.querySelector('.name span').textContent = e.title || e.name;
        if (e.title) li.querySelector('.name small').textContent = e.name;
        li.querySelector('.name').insertAdjacentHTML('beforeend', badgeHtml(dialogPath(e.name)));
        li.querySelector('.tags').textContent = e.tags.length ? e.tags.join(' / ') : '（未使用）';
        li.querySelector('.preview').textContent = oneLine(e.lines[0]?.text);
        li.addEventListener('click', () => openEvent(e.name));
        return li;
      }),
  );
}

const openEvent = (name) => openFile('dialog', name, dialogPath(name));
const SPECIAL_PATHS = { effects: EFFECTS_PATH, schedule: SCHEDULE_PATH, endings: GAME_PATH };
const openSpecial = (kind) => openFile(kind, kind, SPECIAL_PATHS[kind]);

async function openFile(kind, name, path) {
  const original = await loadOriginalText(path);
  const data = parseJson(getOverrides()[path] ?? original, path);
  let items = data[KINDS[kind].key] ?? [];
  if (kind === 'dialog') items = items.map(completeLine);
  if (kind === 'schedule') items = items.map((d) => ({ day: int(d.day), morning: d.morning ?? [], afternoon: d.afternoon ?? [] }));
  if (kind === 'endings') items = items.map(endingOut);
  // endings はほかの項目を元のファイルから取る（上書きの中の古い項目は使わない）
  const base = kind === 'endings' ? parseJson(original, path) : null;
  const title = kind === 'dialog' || kind === 'endings' ? titleOf(kind, data) : '';
  current = { kind, name, path, original, items, title, base };
  location.hash = encodeURIComponent(kind === 'dialog' ? name : `:${kind}`);
  if (kind === 'effects') renderEffectsEditor();
  else if (kind === 'schedule') renderScheduleEditor();
  else if (kind === 'endings') renderEndingsEditor();
  else renderEditor();
  renderEventList();
}

// ---------- 保存 ----------

function changed(item) {
  m(item).dirty = true;
  m(item).el?.classList.add('changed');
  save();
}

let saveTimer;
let pending = null;
function save() {
  clearTimeout(saveTimer);
  pending = current;
  saveTimer = setTimeout(flush, 250);
}

// 編集を localStorage へ書く（入力のたびに少し待ってから。ファイルに保存する前にもすぐ呼ぶ）
function flush() {
  clearTimeout(saveTimer);
  const cur = pending;
  pending = null;
  if (!cur) return;
  {
    const text = KINDS[cur.kind].format(cur.items, cur.title, cur.base);
    // 元と同じになったら上書きを消す
    let same = false;
    try {
      const orig = parseJson(cur.original, cur.path);
      same = text === KINDS[cur.kind].format(orig[KINDS[cur.kind].key] ?? [], titleOf(cur.kind, orig), orig);
    } catch { /* 元が壊れている */ }
    setOverride(cur.path, same ? null : text);
    if (same) setSaved(cur.path, null);
    if (cur.kind === 'dialog') {
      const ev = events.find((e) => e.name === cur.name);
      if (ev) { ev.title = cur.title; ev.lines = cur.items.map(completeLine); ev.search = searchText(ev.title, ev.lines); }
    }
    if (cur.kind === 'effects') effects = new Map(cur.items.map((e) => [int(e.id), e]));
    if (cur.kind === 'endings') applyEndings(cur);
    if (cur === current) updateDirtyBadge();
    renderEventList();
  }
}

// 'edited'（ブラウザにだけある）/ 'saved'（ファイルにも保存済み）/ null（元のまま）
function editState(path) {
  const o = getOverrides()[path];
  if (o == null) return null;
  return getSaved()[path] === o ? 'saved' : 'edited';
}
const BADGES = { edited: ['編集中', ''], saved: ['保存済み', ' saved'] };
const badgeHtml = (path) => { const st = editState(path); return st ? ` <span class="badge${BADGES[st][1]}">${BADGES[st][0]}</span>` : ''; };

function updateDirtyBadge() {
  const st = editState(current.path);
  const b = $('dirty-badge');
  b.classList.toggle('hidden', !st);
  b.classList.toggle('saved', st === 'saved');
  b.textContent = st === 'saved' ? 'ファイルに保存済み' : '編集中（ゲームに反映済み・ファイルは未保存）';
}

// ---------- ファイルに保存 ----------

// path の中身 text をリポジトリのファイルへ書く。
// サーバーで開いているときはファイルを読み直せるので上書きを消す。file:// や単体 HTML は元データが古いままなので上書きを残す
async function writeOut(path, text) {
  await writeDataFile(path, text);
  if (IS_EMBEDDED) { setOverride(path, text); setSaved(path, text); } else { setOverride(path, null); setSaved(path, null); }
  if (current?.path === path) current.original = text;
}

function toast(msg, error = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast' + (error ? ' error' : '');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('hidden'), error ? 8000 : 2500);
}

async function saveFiles(paths) {
  flush();
  const overrides = getOverrides();
  const todo = paths.filter((p) => overrides[p] != null && editState(p) !== 'saved');
  if (!todo.length) { toast('保存する編集はありません'); return; }
  try {
    for (const p of todo) await writeOut(p, overrides[p]);
    toast(`${todo.map((p) => p.split('/').pop()).join('・')} をファイルに保存しました`);
  } catch (e) {
    if (e.name === 'AbortError') return; // フォルダ選びをやめた
    if (e.name === 'NotFoundError') await forgetFolder();
    toast(`保存できませんでした：${e.message}`, true);
  }
  if (current) updateDirtyBadge();
  renderEventList();
}

// ---------- 会話 ----------

const charaLabel = (id) => (characterName(id) ? `${characterName(id)}（${id}）` : id);

function thumb(id) {
  const el = document.createElement('div');
  el.className = 'thumb' + (id ? '' : ' none') + (id === 'display_monitor' ? ' contain' : '');
  if (id) {
    const url = characterImage(id);
    if (url) el.style.backgroundImage = `url("${url}")`;
    el.title = charaLabel(id);
    if (!charas.includes(id)) { el.classList.add('missing'); el.textContent = '?'; el.title = `game.json に登録されていません: ${id}`; }
  }
  return el;
}

function select(options, value, onChange, { empty = '（なし）', label = (v) => v } = {}) {
  const s = document.createElement('select');
  const all = [...options].map(String);
  const v = value === 0 || value == null ? '' : String(value);
  if (v && !all.includes(v)) all.push(v); // 知らない値も消さずに出す
  s.append(new Option(empty, ''), ...all.map((x) => new Option(label(x), x)));
  s.value = v;
  s.addEventListener('change', () => onChange(s.value));
  return s;
}

function charaSide(line, key, side) {
  const wrap = document.createElement('div');
  wrap.className = `side ${side}`;
  const id = line[key];
  const plate = document.createElement('div');
  plate.className = 'plate';
  plate.textContent = id ? (characterName(id) ?? id) : '';
  const s = select(charas, id, (v) => { line[key] = v; changed(line); renderLine(line); }, { label: charaLabel });
  wrap.append(thumb(id), plate, s);
  return wrap;
}

function field(label, input, { wide = false } = {}) {
  const wrap = document.createElement('label');
  wrap.className = 'field' + (wide ? ' wide' : '');
  wrap.append(label, input);
  return wrap;
}

function numberInput(value, onInput) {
  const input = document.createElement('input');
  input.type = 'number';
  input.step = '1';
  input.value = value;
  input.addEventListener('input', () => onInput(int(input.value)));
  return input;
}

const ids = () => new Set(current.items.map((l) => l.id));
const nextLabel = (next) => (ids().has(next) ? `→ ${next}` : '→ 終了');

function renderLine(line) {
  const mm = m(line);
  const li = mm.el ?? document.createElement('li');
  mm.el = li;
  const balloon = line.balloon || 'normal_b';
  li.className = 'line';
  li.dataset.balloon = balloon;
  li.classList.toggle('changed', !!mm.dirty);

  const no = document.createElement('div');
  no.className = 'no';
  no.innerHTML = `<b></b><small></small>`;
  no.querySelector('b').textContent = line.id;
  no.querySelector('small').textContent = line.choices.length ? '選択肢' : nextLabel(line.next);

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  const dir = document.createElement('div');
  dir.className = 'dir';
  for (const [v, label] of BALLOONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = v === balloon ? 'on' : '';
    b.addEventListener('click', () => { line.balloon = v; changed(line); renderLine(line); });
    dir.append(b);
  }
  const ta = document.createElement('textarea');
  ta.value = line.text;
  ta.rows = Math.max(1, ta.value.split('\n').length);
  ta.addEventListener('input', () => {
    ta.rows = Math.max(1, ta.value.split('\n').length);
    line.text = ta.value.replace(/\r\n/g, '\n');
    changed(line);
  });
  bubble.append(dir, ta);
  if (line.effect) {
    const chip = document.createElement('div');
    chip.className = 'effect-chip';
    chip.textContent = `効果 ${line.effect}: ${effectSummary(line.effect)}`;
    bubble.append(chip);
  }
  if (line.choices.length) {
    const opts = document.createElement('ul');
    opts.className = 'options';
    line.choices.forEach((c, i) => {
      const o = document.createElement('li');
      o.textContent = `${i + 1}. ${c.text} ${nextLabel(c.next)}`;
      opts.append(o);
    });
    bubble.append(opts);
  }

  const details = document.createElement('details');
  details.open = mm.detailsOpen ?? false;
  details.addEventListener('toggle', () => { mm.detailsOpen = details.open; });
  const summary = document.createElement('summary');
  const extra = [line.back, line.center && `中央:${line.center}`, line.effect && `効果:${line.effect}`].filter(Boolean).join(' / ');
  summary.textContent = '詳細' + (extra ? `（${extra}）` : '');
  const grid = document.createElement('div');
  grid.className = 'grid';
  const rerender = () => { changed(line); renderLine(line); };
  grid.append(
    field('next（無い id なら終了）', numberInput(line.next, (v) => { line.next = v; changed(line); })),
    field('背景', select(backgrounds, line.back, (v) => { line.back = v; rerender(); })),
    field('中央画像', select(centers, line.center, (v) => { line.center = v; rerender(); })),
    field('効果番号', select([...effects.keys()], line.effect, (v) => { line.effect = int(v); rerender(); },
      { label: (id) => `${id}: ${effectSummary(int(id))}` })),
  );
  line.choices.forEach((c, i) => {
    const t = document.createElement('input');
    t.value = c.text;
    t.addEventListener('input', () => { c.text = t.value; changed(line); });
    t.addEventListener('change', () => renderLine(line));
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'ghost small';
    rm.textContent = '外す';
    rm.addEventListener('click', () => { line.choices.splice(i, 1); rerender(); });
    grid.append(field(`選択肢${i + 1}`, t, { wide: true }),
      field('→', numberInput(c.next, (v) => { c.next = v; changed(line); })), rm);
  });
  if (line.choices.length < MAX_CHOICES) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'ghost small';
    add.textContent = '＋ 選択肢';
    add.addEventListener('click', () => { line.choices.push({ text: '', next: line.next }); mm.detailsOpen = true; rerender(); });
    grid.append(add);
  }
  grid.addEventListener('change', (e) => { if (e.target.type === 'number') renderLine(line); });
  const del = document.createElement('button');
  del.className = 'ghost danger';
  del.textContent = 'この行を削除';
  del.addEventListener('click', () => {
    if (!confirm(`行 ${line.id} を削除しますか？\n（id や next は振り直さないので、飛び先がずれないか確認してください）`)) return;
    current.items.splice(current.items.indexOf(line), 1);
    li.remove();
    save();
  });
  details.append(summary, grid, del);

  li.replaceChildren(no, charaSide(line, 'left', 'left'), bubble, charaSide(line, 'right', 'right'), details);
  return li;
}

function showToolbar() {
  $('empty').classList.add('hidden');
  $('toolbar').classList.remove('hidden');
  $('add-line').classList.remove('hidden');
  $('play-link').classList.toggle('hidden', current.kind !== 'dialog');
  $('event-title').classList.toggle('hidden', current.kind !== 'dialog');
  $('lines').classList.toggle('hidden', current.kind !== 'dialog');
  $('effects-table').classList.toggle('hidden', current.kind !== 'effects');
  $('schedule').classList.toggle('hidden', current.kind !== 'schedule');
  $('endings').classList.toggle('hidden', current.kind !== 'endings');
  $('add-line').textContent = { schedule: '＋ 日を追加', endings: '＋ エンディングを追加' }[current.kind] ?? '＋ 行を追加';
  const revertLabel = { effects: '能力の変動の編集を破棄', schedule: '日程の編集を破棄', endings: 'エンディングの編集を破棄', dialog: 'この会話の編集を破棄' };
  $('revert').textContent = revertLabel[current.kind];
  updateDirtyBadge();
}

function renderEditor() {
  showToolbar();
  const ev = events.find((e) => e.name === current.name);
  $('event-name').textContent = current.name;
  $('event-title').value = current.title;
  $('event-meta').textContent = `${ev?.tags.join(' / ') || '未使用'} ・ ${current.items.length} 行`;
  $('play-link').href = `${GAME_PAGE}?play=${encodeURIComponent(current.name)}`;
  $('lines').replaceChildren(...current.items.map((l) => { m(l).el = null; return renderLine(l); }));
}

function addLine() {
  const last = current.items[current.items.length - 1];
  const id = Math.max(0, ...current.items.map((l) => l.id)) + 1;
  // 直前の行が「終了」だったら新しい行へつなぐ
  if (last && !ids().has(last.next)) { last.next = id; changed(last); renderLine(last); }
  const line = completeLine({
    id, next: 0, left: last?.left, right: last?.right, back: last?.back, balloon: last?.balloon,
  });
  current.items.push(line);
  m(line).dirty = true;
  $('lines').append(renderLine(line));
  m(line).el.querySelector('textarea').focus();
  save();
}

// ---------- 能力の変動（effects.json） ----------

// 効果番号 → それを使っている会話の行
function effectUsage() {
  const used = new Map();
  for (const e of events) {
    for (const l of e.lines) {
      if (!l.effect) continue;
      if (!used.has(l.effect)) used.set(l.effect, []);
      used.get(l.effect).push({ name: e.name, line: l.id, text: oneLine(l.text) });
    }
  }
  return used;
}

function renderEffectsEditor() {
  showToolbar();
  $('event-name').textContent = '能力の変動';
  $('event-meta').textContent = `effects.json ・ ${current.items.length} 件`;
  const used = effectUsage();
  const head = document.createElement('tr');
  head.innerHTML = '<th>効果番号</th>' + EFFECT_FIELDS.map(([, label]) => `<th>${label}</th>`).join('') + '<th>使っている会話</th><th></th>';
  const body = current.items.map((fx) => {
    const tr = document.createElement('tr');
    m(fx).el = tr;
    const td = (child) => { const c = document.createElement('td'); c.append(child); tr.append(c); return c; };
    const idInput = numberInput(fx.id, (v) => { fx.id = v; changed(fx); });
    idInput.className = 'id';
    td(idInput);
    for (const [k] of EFFECT_FIELDS) {
      const numeric = !TEXT_FIELDS.has(k);
      let input;
      if (numeric) {
        input = numberInput(fx[k] ?? 0, (v) => { fx[k] = v; changed(fx); paint(); });
      } else {
        input = document.createElement('input');
        input.value = fx[k] ?? '';
        input.addEventListener('input', () => { fx[k] = input.value; changed(fx); });
      }
      const paint = () => {
        const v = int(input.value);
        input.className = numeric && STAT_KEYS.some(([s]) => s === k) ? (v > 0 ? 'up' : v < 0 ? 'down' : 'zero') : '';
      };
      paint();
      td(input);
    }
    const uses = used.get(int(fx.id)) ?? [];
    const u = document.createElement('div');
    u.className = 'uses';
    if (uses.length === 0) u.textContent = '（未使用）';
    for (const x of uses) {
      const a = document.createElement('a');
      a.href = `#${encodeURIComponent(x.name)}`;
      a.textContent = `${eventLabel(x.name)} #${x.line}`;
      a.title = x.text;
      a.addEventListener('click', (ev) => { ev.preventDefault(); openEvent(x.name); });
      u.append(a);
    }
    td(u);
    const del = document.createElement('button');
    del.className = 'ghost danger small';
    del.textContent = '削除';
    del.addEventListener('click', () => {
      if (!confirm(`効果 ${fx.id} を削除しますか？` + (uses.length ? `\n${uses.length} 箇所の会話で使われています` : ''))) return;
      current.items.splice(current.items.indexOf(fx), 1);
      tr.remove();
      save();
    });
    td(del);
    return tr;
  });
  $('effects-table').replaceChildren(head, ...body);
}

function addEffect() {
  const used = current.items.map((e) => int(e.id)).filter((n) => n < 900);
  const fx = { id: Math.max(0, ...used) + 1 };
  for (const [k] of EFFECT_FIELDS) fx[k] = TEXT_FIELDS.has(k) ? '' : 0;
  // 999 などの特別な番号より前に入れる
  const at = current.items.findIndex((e) => int(e.id) >= 900);
  current.items.splice(at < 0 ? current.items.length : at, 0, fx);
  m(fx).dirty = true;
  save();
  renderEffectsEditor();
}

// ---------- 日程（schedule.json） ----------
// 1 日 = morning（メニューの前）と afternoon（メニューのあと）の 2 つの列。
// 会話をドラッグして別の日・列へ移せる（チップの上に落とすとその前に入る）。

let dragFrom = null; // { list, index } または { name }（右の一覧から）

function dropOn(list, index) {
  if (!dragFrom) return;
  if (dragFrom.name) {
    list.splice(index, 0, { dialog: dragFrom.name });
  } else {
    const [moved] = dragFrom.list.splice(dragFrom.index, 1);
    // 同じ列で後ろへ動かすときは取り除いた分ずれる
    if (dragFrom.list === list && dragFrom.index < index) index--;
    list.splice(index, 0, moved);
  }
  dragFrom = null;
  save();
  refreshTags();
}

function eventChip(day, list, index, disabled) {
  const ev = list[index];
  const chip = document.createElement('div');
  chip.className = 'chip' + (disabled ? ' disabled' : '');
  chip.draggable = true;
  const entry = events.find((x) => x.name === ev.dialog);
  chip.title = oneLine(entry?.lines[0]?.text);
  chip.addEventListener('dragstart', (e) => { e.stopPropagation(); dragFrom = { list, index }; e.dataTransfer.effectAllowed = 'move'; chip.classList.add('dragging'); });
  chip.addEventListener('dragend', () => chip.classList.remove('dragging'));
  chip.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); chip.classList.add('over'); });
  chip.addEventListener('dragleave', () => chip.classList.remove('over'));
  chip.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); dropOn(list, index); });
  const label = document.createElement('a');
  label.className = 'ev-name';
  label.textContent = eventLabel(ev.dialog);
  label.href = `#${encodeURIComponent(ev.dialog)}`;
  label.addEventListener('click', (e) => { e.preventDefault(); openEvent(ev.dialog); });
  if (!entry) { chip.classList.add('missing'); chip.title = `会話 ${ev.dialog}.json がありません`; }
  const condBox = document.createElement('label');
  condBox.className = 'cond';
  condBox.title = 'このフラグが立っているときだけ起こす（空なら必ず）';
  const ci = document.createElement('input');
  ci.value = ev.condition || '';
  ci.placeholder = '必ず';
  ci.inputMode = 'numeric';
  ci.addEventListener('input', () => {
    const v = int(ci.value);
    if (v) ev.condition = v; else delete ev.condition;
    save();
  });
  condBox.append('条件', ci);
  const rm = document.createElement('button');
  rm.type = 'button';
  rm.className = 'remove';
  rm.textContent = '×';
  rm.title = '外す';
  rm.addEventListener('click', () => { list.splice(index, 1); save(); refreshTags(); });
  chip.append(label, condBox, rm);
  return chip;
}

function slotCell(day, list, disabled) {
  const td = document.createElement('td');
  td.className = 'slot';
  td.addEventListener('dragover', (e) => { e.preventDefault(); td.classList.add('over'); });
  td.addEventListener('dragleave', () => td.classList.remove('over'));
  td.addEventListener('drop', (e) => { e.preventDefault(); td.classList.remove('over'); dropOn(list, list.length); });
  const wrap = document.createElement('div');
  wrap.className = 'chips';
  wrap.append(...list.map((_, i) => eventChip(day, list, i, disabled)));
  const add = document.createElement('div');
  add.className = 'chip empty';
  add.append(select(events.map((e) => e.name), '', (v) => {
    if (!v) return;
    list.push({ dialog: v });
    save();
    refreshTags();
  }, { empty: '＋', label: eventLabel }));
  wrap.append(add);
  td.append(wrap);
  return td;
}

function renderScheduleEditor() {
  showToolbar();
  $('event-name').textContent = '日程';
  $('event-meta').textContent = `schedule.json ・ ${current.items.length} 日 ・ day ${GAME.lastDate} でエンディング`;

  const table = document.createElement('table');
  table.className = 'schedule-table';
  const head = document.createElement('tr');
  head.innerHTML = '<th>日</th><th>朝（メニューの前）</th><th class="menu-col">メニュー</th><th>メニューのあと</th>';
  table.append(head);
  for (const d of current.items) {
    const tr = document.createElement('tr');
    // 最終日（lastDate）以降はエンディング判定だけで、この日のイベントは起こらない（Unity 版も同じ）
    const ending = d.day >= GAME.lastDate;
    tr.className = ending ? 'ending-day' : '';
    const th = document.createElement('th');
    th.innerHTML = `day ${d.day}` + (ending ? '<small>エンディング<br>（ここは使われない）</small>' : '');
    const menu = document.createElement('td');
    menu.className = 'menu-col';
    menu.textContent = d.day === 1 ? 'なし' : ending ? '' : '行動選択';
    tr.append(th, slotCell(d, d.morning, ending), menu, slotCell(d, d.afternoon, ending));
    table.append(tr);
  }

  // 右：会話の一覧（ドラッグして枠に入れる）
  // 日程に置いた数（同じ会話を何か所に置いたか）
  const placed = new Map();
  for (const d of current.items) for (const e of [...d.morning, ...d.afternoon]) placed.set(e.dialog, (placed.get(e.dialog) || 0) + 1);
  const used = new Set(placed.keys());
  const palette = document.createElement('div');
  palette.className = 'palette';
  palette.innerHTML = '<h3>会話の一覧</h3><p>枠へドラッグして追加</p>';
  const list = document.createElement('ul');
  for (const e of [...events].sort((a, b) => a.name.localeCompare(b.name))) {
    const li = document.createElement('li');
    const other = e.tags.filter((t) => !t.startsWith('day '));
    li.className = used.has(e.name) ? 'used' : other.length ? 'other' : 'unused';
    li.draggable = true;
    li.title = oneLine(e.lines[0]?.text);
    li.innerHTML = '<b></b><small></small><span class="count"></span>';
    li.querySelector('b').textContent = e.title || e.name;
    li.querySelector('small').textContent = [e.title && e.name, used.has(e.name) ? '' : other.length ? other.join(' / ') : '未使用'].filter(Boolean).join(' ・ ');
    const n = placed.get(e.name) || 0;
    const count = li.querySelector('.count');
    count.textContent = `×${n}`;
    count.title = `日程に ${n} か所置いている`;
    if (n === 0) count.classList.add('zero');
    li.addEventListener('dragstart', () => { dragFrom = { name: e.name }; });
    list.append(li);
  }
  palette.append(list);
  $('schedule').replaceChildren(table, palette);
}

function addDay() {
  const last = current.items[current.items.length - 1];
  current.items.push({ day: (last?.day ?? 0) + 1, morning: [], afternoon: [] });
  save();
  renderScheduleEditor();
}

// ---------- エンディング（game.json の endings・lastDate） ----------
// lastDate の日になったら、endings を上から順に調べ、最初に立っているフラグのエンディングを見る（daily.js）。

// 編集中の内容を、この画面の GAME にも入れる（日程の「エンディング」の行・会話の使われ方の表示に使う）
function applyEndings(cur) {
  GAME.endings = cur.items.map(endingOut);
  if (cur.title > 0) GAME.lastDate = cur.title;
  applyTags(computeTags(scheduleDays));
}

// フラグ番号 → そのフラグを立てるところ（効果番号と、その効果を使う会話の行）
function flagSources(flag) {
  if (!flag) return [];
  const used = effectUsage();
  return [...effects.values()].filter((e) => int(e.flag) === flag)
    .map((e) => ({ effect: int(e.id), comment: e.comment || e.flag_comment || '', uses: used.get(int(e.id)) ?? [] }));
}

function renderEndingsEditor() {
  showToolbar();
  $('event-name').textContent = 'エンディング';
  $('event-meta').textContent = `game.json ・ ${current.items.length} 件 ・ day ${current.title} でエンディング`;

  const dayBox = document.createElement('div');
  dayBox.className = 'ending-day-box';
  const dayInput = numberInput(current.title, (v) => {
    if (v < 2) return;
    current.title = v;
    save();
    $('event-meta').textContent = `game.json ・ ${current.items.length} 件 ・ day ${v} でエンディング`;
  });
  dayInput.min = '2';
  const dayLabel = document.createElement('label');
  dayLabel.append('エンディングの日　day ', dayInput);
  const dayNote = document.createElement('p');
  dayNote.textContent = 'この日になったら、その日の日程は使わずにエンディングを見る。下の表を上から順に調べ、最初に立っているフラグのエンディングになる（どれも立っていなければエンディング無しで「おしまい」）';
  dayBox.append(dayLabel, dayNote);

  const table = document.createElement('table');
  table.className = 'endings-table';
  const head = document.createElement('tr');
  head.innerHTML = '<th>順</th><th>名前</th><th>条件（フラグ番号）</th><th>このフラグを立てるところ</th><th>見せる会話</th><th></th>';
  table.append(head);
  const flagCount = new Map();
  for (const e of current.items) flagCount.set(int(e.flag), (flagCount.get(int(e.flag)) ?? 0) + 1);
  current.items.forEach((end, i) => {
    const tr = document.createElement('tr');
    const td = (...children) => { const c = document.createElement('td'); c.append(...children); tr.append(c); return c; };
    const no = document.createElement('b');
    no.textContent = i + 1;
    td(no).className = 'no';

    const label = document.createElement('input');
    label.className = 'label';
    label.value = end.label ?? '';
    label.placeholder = '（名前）';
    label.addEventListener('input', () => { end.label = label.value; save(); });
    td(label);

    const flag = numberInput(int(end.flag), (v) => { end.flag = v; save(); renderSources(); });
    flag.className = 'flag';
    const flagCell = td(flag);
    const warn = document.createElement('div');
    warn.className = 'warn';
    flagCell.append(warn);

    const src = td();
    src.className = 'uses';
    const renderSources = () => {
      const f = int(end.flag);
      warn.textContent = !f ? 'フラグ 0 は立たない' : (current.items.filter((x) => int(x.flag) === f).length > 1 ? '同じフラグが上にもある（上が優先）' : '');
      const sources = flagSources(f);
      src.replaceChildren();
      if (sources.length === 0) { src.textContent = f ? `どこからも立たない（効果に flag ${f} が無い）` : ''; src.classList.toggle('none', !!f); return; }
      src.classList.remove('none');
      for (const s of sources) {
        const head = document.createElement('div');
        head.className = 'fx';
        head.textContent = `効果 ${s.effect}` + (s.comment ? `（${s.comment}）` : '');
        src.append(head);
        if (s.uses.length === 0) { const n = document.createElement('span'); n.textContent = '　どの会話でも使っていない'; src.append(n); }
        for (const x of s.uses) {
          const a = document.createElement('a');
          a.href = `#${encodeURIComponent(x.name)}`;
          a.textContent = `　${eventLabel(x.name)} #${x.line}`;
          a.title = x.text;
          a.addEventListener('click', (ev) => { ev.preventDefault(); openEvent(x.name); });
          src.append(a);
        }
      }
    };
    renderSources();

    const dlg = select(events.map((x) => x.name), end.dialog, (v) => { end.dialog = v; save(); }, { empty: '（会話を選ぶ）', label: eventLabel });
    const open = document.createElement('a');
    open.textContent = '開く';
    open.href = '#';
    open.className = 'open';
    open.addEventListener('click', (ev) => { ev.preventDefault(); if (end.dialog) openEvent(end.dialog); });
    td(dlg, open);

    const ops = document.createElement('div');
    ops.className = 'ops';
    const btn = (text, title, fn, disabled) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ghost small';
      b.textContent = text;
      b.title = title;
      b.disabled = disabled;
      b.addEventListener('click', fn);
      ops.append(b);
      return b;
    };
    const move = (d) => { current.items.splice(i, 1); current.items.splice(i + d, 0, end); save(); renderEndingsEditor(); };
    btn('↑', '上へ（先に調べる）', () => move(-1), i === 0);
    btn('↓', '下へ', () => move(1), i === current.items.length - 1);
    btn('削除', 'このエンディングを外す', () => {
      if (!confirm(`エンディング「${end.label || end.dialog}」を外しますか？（会話のファイルは消えません）`)) return;
      current.items.splice(i, 1);
      save();
      renderEndingsEditor();
    }).classList.add('danger');
    td(ops);
    table.append(tr);
  });
  $('endings').replaceChildren(dayBox, table);
}

function addEnding() {
  const used = current.items.map((e) => int(e.flag));
  current.items.push({ flag: Math.max(90, ...used) + 1, dialog: '', label: '' });
  save();
  renderEndingsEditor();
}

// ---------- ボタン ----------

$('add-line').addEventListener('click', () => {
  if (current.kind === 'effects') addEffect();
  else if (current.kind === 'schedule') addDay();
  else if (current.kind === 'endings') addEnding();
  else addLine();
});

$('save-file').addEventListener('click', () => saveFiles([current.path]));
$('save-all').addEventListener('click', () => saveFiles(Object.keys(getOverrides())));
if (!CAN_WRITE) {
  for (const id of ['save-file', 'save-all']) {
    $(id).disabled = true;
    $(id).title = 'このブラウザではファイルに書き込めません（Chrome か Edge で開いてください）。「JSON をダウンロード」して差し替えてください';
  }
}

$('download').addEventListener('click', () => {
  flush();
  const blob = new Blob([serialize()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = current.path.split('/').pop();
  a.click();
  URL.revokeObjectURL(a.href);
});

$('revert').addEventListener('click', async () => {
  if (!confirm(`${current.name} の編集を破棄して元に戻しますか？`)) return;
  clearTimeout(saveTimer);
  pending = null;
  setOverride(current.path, null);
  setSaved(current.path, null);
  if (current.kind === 'dialog') {
    const i = events.findIndex((e) => e.name === current.name);
    if (i >= 0) events[i] = { ...events[i], ...(await loadDialogEntry(current.name)) };
    await openEvent(current.name);
  } else {
    if (current.kind === 'effects') await loadEffects();
    await openSpecial(current.kind);
    if (current.kind === 'schedule') refreshTags();
    if (current.kind === 'endings') applyEndings(current);
  }
});

$('clear-all').addEventListener('click', () => {
  const n = Object.keys(getOverrides()).length;
  if (n === 0) { alert('編集中のデータはありません'); return; }
  if (!confirm(`${n} 件の編集をすべて破棄しますか？`)) return;
  clearOverrides();
  localStorage.removeItem('dialog-game/saved');
  location.reload();
});

$('search').addEventListener('input', renderEventList);

$('event-title').addEventListener('input', () => {
  if (current?.kind !== 'dialog') return;
  current.title = $('event-title').value.replace(/\s*\n\s*/g, ' ');
  save();
});

// ---------- 起動 ----------

// 元のファイルと同じになった上書き（ファイルに保存して file-bundle.js も作り直したもの等）は消す
for (const [path, text] of Object.entries(getOverrides())) {
  try { if ((await loadOriginalText(path)) === text) { setOverride(path, null); setSaved(path, null); } } catch { /* 元が無い */ }
}

await Promise.all([loadEventList(), loadEffects()]);
renderEventList();

function openFromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  const now = current && (current.kind === 'dialog' ? current.name : `:${current.kind}`);
  if (h === now) return;
  if (h.startsWith(':') && h.slice(1) in SPECIAL_PATHS) openSpecial(h.slice(1));
  else if (events.some((e) => e.name === h)) openEvent(h);
}
openFromHash();
// URL の #会話名 / #:schedule / #:effects / #:endings だけを変えたときも開き直す
window.addEventListener('hashchange', openFromHash);

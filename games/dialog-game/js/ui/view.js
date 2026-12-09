// 画面表示（DOM）まわり：DialogSpriteHandler / SellectButtonHandler / MenuButtonHandler /
// AbilityHandler・DateUI の表示部分。ゲームの進行（js/core）はここを直接呼ばず、末尾の `view` を通して使う
import { GAME, assetUrl, uiImage, characterImage, characterName, backgroundImage, centerImage } from '../core/gamedata.js';
import { STAT_KEYS } from '../core/state.js';

const $ = (id) => document.getElementById(id);

// index.html の <img data-ui="save"> などに game.json の assets.ui の画像を入れる
export function resolveStaticImages() {
  for (const img of document.querySelectorAll('img[data-ui]')) {
    img.src = uiImage(img.dataset.ui) ?? '';
  }
}

export function showScreen(name) {
  $('title-screen').classList.toggle('hidden', name !== 'title');
  $('main-screen').classList.toggle('hidden', name !== 'main');
}

export function showError(err) {
  console.error(err);
  const el = $('error');
  el.textContent = 'エラーが発生しました\n\n' + (err?.stack || err);
  el.classList.remove('hidden');
}

let toastTimer;
export function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1600);
}

// エンディングの日（lastDate）までの残りの日数。lastDate の日は「最終日」、過ぎたら出さない
export function remainingDaysText(day) {
  const left = GAME.lastDate - day;
  if (left > 0) return `あと ${left} 日`;
  if (left === 0) return '最終日';
  return '';
}

export function setDate(day) {
  const el = $('date-ui');
  const rest = remainingDaysText(day);
  el.replaceChildren('day ' + day);
  if (rest) {
    const small = document.createElement('small');
    small.textContent = rest;
    el.append(small);
  }
}

export function setAbilities(stats, delta) {
  const list = $('ability-list');
  list.replaceChildren(...STAT_KEYS.map(([k, label]) => {
    const li = document.createElement('li');
    const d = delta?.[k] ?? 0;
    li.innerHTML = `<span>${label}</span><b>${stats[k]}</b>`;
    if (d !== 0) {
      li.className = d > 0 ? 'up' : 'down';
      const pop = document.createElement('i');
      pop.textContent = (d > 0 ? '+' : '') + d;
      li.append(pop);
    }
    return li;
  }));
}

// ---- 会話本文・スプライト ----

// 文字送り。typing 中に advance されたら全文を出す
const TYPE_INTERVAL_MS = 28;
let typing = null;

export function setBodyText(text) {
  const el = $('body-text');
  $('balloon').classList.toggle('hidden', text === '');
  stopTyping();
  if (text === '' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = text;
    return;
  }
  const chars = [...text];
  let i = 0;
  el.textContent = '';
  $('select-buttons').classList.add('pending');
  typing = { text, timer: setInterval(() => {
    i++;
    el.textContent = chars.slice(0, i).join('');
    if (i >= chars.length) completeTyping();
  }, TYPE_INTERVAL_MS) };
}

function stopTyping() {
  if (typing) clearInterval(typing.timer);
  typing = null;
}

export const isTyping = () => typing !== null;

export function completeTyping() {
  if (!typing) return;
  $('body-text').textContent = typing.text;
  stopTyping();
  $('select-buttons').classList.remove('pending');
}

// 日付切り替えの演出（操作は止めない）
export function dayBanner(day) {
  const el = $('day-banner');
  el.replaceChildren('day ' + day);
  const rest = remainingDaysText(day);
  if (rest) {
    const small = document.createElement('small');
    small.textContent = rest;
    el.append(small);
  }
  el.classList.remove('play');
  void el.offsetWidth;
  el.classList.add('play');
}

// 立ち絵が無い・読めない場合でも誰が居るか分かるようにプレースホルダを出す
function placeholder(name) {
  const ph = document.createElement('div');
  ph.className = 'placeholder';
  ph.textContent = characterName(name) ?? name;
  return ph;
}

function setChara(el, name) {
  if (!name) { el.classList.add('hidden'); el.replaceChildren(); delete el.dataset.name; return; }
  el.classList.remove('hidden');
  if (el.dataset.name === name) return;
  el.dataset.name = name;
  const src = characterImage(name);
  if (!src) { el.replaceChildren(placeholder(name)); return; }
  const img = document.createElement('img');
  img.src = src;
  img.alt = name;
  img.onerror = () => { if (el.dataset.name === name) el.replaceChildren(placeholder(name)); };
  el.replaceChildren(img);
  const label = characterName(name);
  if (label) {
    const plate = document.createElement('span');
    plate.className = 'nameplate';
    plate.textContent = label;
    el.append(plate);
  }
}

function setBackground(name) {
  const el = $('background');
  const src = backgroundImage(name);
  el.style.backgroundImage = src ? `url("${src}")` : '';
  el.dataset.fallback = name || '';
}

function setCenter(name) {
  const el = $('center-image');
  const src = centerImage(name);
  if (src) { el.src = src; el.classList.remove('hidden'); el.onerror = () => el.classList.add('hidden'); }
  else el.classList.add('hidden');
}

// 行の画像列がすべて空ならスプライト更新をスキップ（Unity 版と同じ）
export function updateSprites({ left, right, back, balloon, center }) {
  if (![left, right, back, balloon, center].some((v) => v && v.trim())) return;
  $('balloon').dataset.type = balloon || 'normal_b';
  // 話していない側の名札を半透明に（しっぽの向きで判断。ナレーションは両方そのまま）
  $('chara-left').classList.toggle('listening', balloon === 'right_b');
  $('chara-right').classList.toggle('listening', balloon === 'left_b');
  setChara($('chara-left'), left);
  setChara($('chara-right'), right);
  setBackground(back);
  setCenter(center);
}

// ---- ボタン ----

export function setNextVisible(visible) {
  $('next-button').classList.toggle('hidden', !visible);
}

export function showSelects(options, onSelect) {
  const box = $('select-buttons');
  box.replaceChildren(...options.map((opt, i) => {
    const b = document.createElement('button');
    b.className = 'select-button';
    b.innerHTML = `<span class="key">${i + 1}</span>`;
    b.append(opt.text);
    b.addEventListener('click', () => onSelect(opt.next));
    return b;
  }));
}

export function hideSelects() {
  $('select-buttons').replaceChildren();
  $('select-buttons').classList.remove('pending');
}

export function showMenu(items, onSelect) {
  const box = $('menu-buttons');
  box.replaceChildren(...items.map((a) => {
    const b = document.createElement('button');
    b.className = 'img-button';
    b.title = a.label;
    const img = document.createElement('img');
    img.src = assetUrl(a.image) ?? '';
    img.alt = a.label;
    b.append(img);
    b.addEventListener('click', () => onSelect(a.dialog));
    return b;
  }));
  box.classList.remove('hidden');
}

export function hideMenu() {
  $('menu-buttons').classList.add('hidden');
  $('menu-buttons').replaceChildren();
}

export function showEnd(visible) {
  $('end-overlay').classList.toggle('hidden', !visible);
}

// キーボード操作：Enter/Space = 次へ、1〜4 = 選択肢・メニュー
export function bindKeyboard(advance) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (!$('title-screen').classList.contains('hidden')) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('start-button').click(); }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advance();
      return;
    }
    const n = Number.parseInt(e.key, 10);
    if (n >= 1 && n <= 4) {
      if (isTyping()) { completeTyping(); return; }
      const buttons = $('select-buttons').children.length
        ? $('select-buttons').children
        : $('menu-buttons').children;
      buttons[n - 1]?.click();
    }
  });
}

// 1280x720 のステージをウィンドウに合わせて拡縮
export function fitStage() {
  const stage = $('stage');
  const resize = () => {
    const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = `scale(${s})`;
  };
  window.addEventListener('resize', resize);
  resize();
}

// 全画面（ブラウザのアドレスバーやタブを消す）。ボタンと F キーで切り替える。
// 押した瞬間（ブラウザのイベントの中）でないと全画面にできないので、ここで直接受ける。
// 全画面にできないとき（iPhone の Safari・全画面を許していない iframe）はボタンを出さない
export function bindFullscreen() {
  const d = document, el = d.documentElement, button = $('fullscreen-button');
  const can = () => !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
  const on = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const toggle = () => {
    if (!can()) return;
    if (on()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el)?.catch?.(() => {});
  };
  const refresh = () => {
    button.classList.toggle('hidden', !can());
    button.textContent = on() ? '✕ 全画面をやめる' : '⛶ 全画面';
    button.title = on() ? '全画面をやめる (F)' : '全画面 (F)';
  };
  button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); button.blur(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat) toggle(); });
  d.addEventListener('fullscreenchange', refresh);
  d.addEventListener('webkitfullscreenchange', refresh);
  refresh();
}

// ゲームの進行（js/core）に渡す表示の窓口
export const view = {
  showLine(line) {
    setBodyText(line.text ?? '');
    if (line.text !== '' || line.left != null) updateSprites(line);
  },
  showChoices: (options, onSelect) => showSelects(options, onSelect),
  hideChoices: () => hideSelects(),
  setNextVisible,
  setDate(day, { banner = false } = {}) {
    setDate(day);
    if (banner) dayBanner(day);
  },
  showMenu,
  hideMenu,
};

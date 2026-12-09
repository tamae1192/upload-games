// ゲームデータの入口。DOM には触らない。
// データはすべて Unity 版と共通の dialog/Assets/StreamingAssets/*.json：
//   game.json      … ゲーム定義（キャラ・メニュー・エンディング・能力・素材の一覧）
//   schedule.json  … 日程 / effects.json … 能力の変動 / dialog/*.json … 会話
// 素材（画像・音声）は game.json に登録したパスだけを使う。
//
// 単体 HTML（tools/build_single_html.py の出力）と、file:// で開いたときの file-bundle.js（tools/build_file_bundle.py）では
//   window.__EMBEDDED_ASSETS__ … { "StreamingAssets/game.json": "本文", "Images/UI/save.png": "data:..." }
// が入り、ファイルを読まずにそこから返す。

const EMBEDDED = globalThis.__EMBEDDED_ASSETS__ ?? null;
export const IS_EMBEDDED = EMBEDDED != null;

// 素材とデータの場所（dialog/Assets/）。ページが html5/ と html5/debug/ にあるので、ページではなくこのファイル（html5/js/core/）から決める。
// 埋め込み版（data: URL のモジュール）では import.meta.url から決められないので、埋め込みに無い画像・音は __ASSET_FALLBACK_BASE__ から読む
const ASSET_DIR = '../../assets/';
export const ASSET_BASE = EMBEDDED ? (globalThis.__ASSET_FALLBACK_BASE__ ?? null) : new URL(ASSET_DIR, import.meta.url).href;
const STREAMING = 'StreamingAssets/';

// ---- テキスト（JSON） ----

// デバッグ画面で編集したデータは localStorage に { "StreamingAssets/dialog/xxx.json": "本文" } で入り、ゲームはそちらを優先して読む
const OVERRIDE_KEY = 'dialog-game/overrides';
export function getOverrides() {
  try {
    // CSV 時代の編集は形式が違うので捨てる
    const o = JSON.parse(localStorage.getItem(OVERRIDE_KEY)) ?? {};
    return Object.fromEntries(Object.entries(o).filter(([k]) => k.endsWith('.json')));
  } catch { return {}; }
}
export function setOverride(path, text) {
  const o = getOverrides();
  if (text == null) delete o[path]; else o[path] = text;
  localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o));
}
export function clearOverrides() { localStorage.removeItem(OVERRIDE_KEY); }

export async function loadAssetText(path) {
  const override = getOverrides()[path];
  if (override != null) return override;
  return loadOriginalText(path);
}

// 上書きを無視して元ファイルを読む
export async function loadOriginalText(path) {
  if (EMBEDDED) {
    if (!(path in EMBEDDED)) throw new Error(`not found: ${path}`);
    return EMBEDDED[path];
  }
  const res = await fetch(ASSET_BASE + path);
  if (!res.ok) throw new Error(`not found: ${ASSET_BASE + path} (${res.status})`);
  return res.text();
}

export function parseJson(text, path) {
  try { return JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error(`${path}: JSON の書き方が正しくありません（${e.message}）`); }
}

/** @type {GameData} */
export const GAME_PATH = STREAMING + 'game.json';
export const GAME = parseJson(await loadOriginalText(GAME_PATH), 'game.json');
// デバッグ画面で直せるのはエンディングの条件（endings・lastDate）だけ。上書きからはこの 2 つだけを取り、ほかは元のファイルのままにする
{
  const o = getOverrides()[GAME_PATH];
  if (o) {
    try {
      const d = JSON.parse(o);
      if (Array.isArray(d.endings)) GAME.endings = d.endings;
      if (Number(d.lastDate) > 0) GAME.lastDate = Number(d.lastDate);
    } catch { /* 壊れた上書きは使わない */ }
  }
}

// ---- 素材 ----

const byId = (list) => Object.fromEntries((list ?? []).map((x) => [x.id, x]));
const CHARACTERS = byId(GAME.characters);
const pathMap = (list) => Object.fromEntries((list ?? []).map((x) => [x.id, x.path]));
const BACKGROUNDS = pathMap(GAME.assets.backgrounds);
const CENTER_IMAGES = pathMap(GAME.assets.centerImages);
const UI = pathMap(GAME.assets.ui);
const AUDIO = { bgm: pathMap(GAME.assets.audio?.bgm), se: pathMap(GAME.assets.audio?.se) };

// Assets/ からの相対パス → URL（埋め込み版で見つからなければ null）
export function assetUrl(path) {
  if (!path) return null;
  if (EMBEDDED) return EMBEDDED[path] ?? (ASSET_BASE ? ASSET_BASE + path : null);
  return ASSET_BASE + path;
}

// 会話データに書かれた ID から素材を引く。未登録なら null（表示側で代わりの絵を出す）
export const characterIds = () => GAME.characters.map((c) => c.id);
export const characterOf = (id) => CHARACTERS[id] ?? null;
export const characterName = (id) => CHARACTERS[id]?.name || null;
export const characterImage = (id) => assetUrl(CHARACTERS[id]?.image);
export const backgroundIds = () => Object.keys(BACKGROUNDS);
export const centerImageIds = () => Object.keys(CENTER_IMAGES);
export const backgroundImage = (id) => assetUrl(BACKGROUNDS[id]);
export const centerImage = (id) => assetUrl(CENTER_IMAGES[id]);
export const uiImage = (key) => assetUrl(UI[key]);
export const audioUrl = (kind, id) => assetUrl(AUDIO[kind]?.[id]);

// 登録されている素材のパスすべて（ビルド時の確認用）
export function allAssetPaths() {
  const a = GAME.assets;
  return [
    ...GAME.characters.map((c) => c.image), ...GAME.menu.map((m) => m.image),
    ...[a.backgrounds, a.centerImages, a.balloons, a.ui, a.audio?.bgm, a.audio?.se].flatMap((l) => (l ?? []).map((x) => x.path)),
  ].filter(Boolean);
}

// ---- データの場所（Assets/ からの相対） ----

export const SCHEDULE_PATH = STREAMING + GAME.data.schedule;
export const EFFECTS_PATH = STREAMING + GAME.data.effects;
const DIALOG_DIR = STREAMING + GAME.data.dialogDir;
export const dialogPath = (name) => `${DIALOG_DIR}/${name}.json`;

// 会話の名前一覧。埋め込み版はキーから、配信時は dialog/index.json（配布用 zip に入る）→ ディレクトリ一覧の HTML の順に探す
export async function listDialogs() {
  let files = [];
  if (EMBEDDED) {
    files = Object.keys(EMBEDDED).filter((k) => k.startsWith(DIALOG_DIR + '/')).map((k) => k.slice(DIALOG_DIR.length + 1));
  } else {
    try {
      const res = await fetch(ASSET_BASE + DIALOG_DIR + '/index.json');
      if (res.ok) files = (await res.json()).map((name) => `${name}.json`);
    } catch { /* 無い */ }
    if (!files.length) {
      try {
        const html = await (await fetch(ASSET_BASE + DIALOG_DIR + '/')).text();
        files = [...html.matchAll(/href="([^"?#/]+)"/g)].map((m) => decodeURIComponent(m[1]));
      } catch { /* 一覧が取れないサーバーでは空 */ }
    }
  }
  return [...new Set(files.filter((f) => /\.json$/i.test(f) && !f.includes('/')).map((f) => f.replace(/\.json$/i, '')))]
    .filter((n) => n !== 'index').sort();
}

/**
 * @typedef {object} GameData
 * @property {string} title
 * @property {number} lastDate  この日になったらエンディング（その日の schedule は使われない）
 * @property {{key: string, label: string}[]} stats  能力。key は effects.json の項目名
 * @property {{gameOver: number}} flags
 * @property {{stat?: string, flag?: number, dialog: string, label: string}[]} endings  上から順に判定。stat はその能力が一番高いとき、flag はそのフラグが立っているとき
 * @property {string} gameOverDialog
 * @property {{dialog: string, label: string, image: string}[]} menu  メニューの並び順
 * @property {{id: string, name: string, image: string}[]} characters  id は会話の left / right。name が空なら名札なし
 * @property {{backgrounds: Asset[], centerImages: Asset[], balloons: Asset[], ui: Asset[], audio: {bgm: Asset[], se: Asset[]}}} assets
 * @property {{schedule: string, effects: string, dialogDir: string}} data  StreamingAssets/ からの相対
 * @property {{key: string, file: string, version: number}} save
 *
 * @typedef {{id: string, path: string}} Asset  path は Assets/ からの相対
 */

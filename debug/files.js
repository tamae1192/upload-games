// デバッグ画面の「ファイルに保存」：編集した JSON を dialog/Assets/StreamingAssets/ のファイルへ直接書き込む。
// ブラウザのファイル保存の機能（File System Access API。Chrome / Edge）を使う。
// 最初の 1 回だけ保存先のフォルダを選んでもらい、選んだフォルダは IndexedDB に覚えておく（次からは許可の確認だけ）。

export const CAN_WRITE = typeof globalThis.showDirectoryPicker === 'function';

const DB = 'dialog-game-debug';
const STORE = 'handles';
const KEY = 'streaming-assets';

function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = fn(open.result.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}
const loadHandle = () => idb('readonly', (s) => s.get(KEY)).catch(() => null);
const storeHandle = (h) => idb('readwrite', (s) => s.put(h, KEY)).catch(() => {});
export const forgetFolder = () => idb('readwrite', (s) => s.delete(KEY)).catch(() => {});

async function child(dir, path) {
  let cur = dir;
  for (const name of path) cur = await cur.getDirectoryHandle(name);
  return cur;
}

// 選んだフォルダから StreamingAssets を探す（リポジトリのルート・games/dialog-game・dialog/Assets などを選んでもよい）
async function findStreaming(picked) {
  const candidates = [[], ['StreamingAssets'], ['Assets', 'StreamingAssets'], ['dialog', 'Assets', 'StreamingAssets'],
    ['dialog-game', 'dialog', 'Assets', 'StreamingAssets'], ['games', 'dialog-game', 'dialog', 'Assets', 'StreamingAssets']];
  for (const path of candidates) {
    try {
      const dir = await child(picked, path);
      await dir.getFileHandle('game.json');
      return dir;
    } catch { /* 次の候補 */ }
  }
  return null;
}

let folder = null;

async function getFolder() {
  folder ??= await loadHandle();
  if (folder) {
    const opts = { mode: 'readwrite' };
    if ((await folder.queryPermission(opts)) === 'granted' || (await folder.requestPermission(opts)) === 'granted') return folder;
  }
  const picked = await globalThis.showDirectoryPicker({ id: 'dialog-game-streaming', mode: 'readwrite' });
  const found = await findStreaming(picked);
  if (!found) throw new Error('選んだフォルダに game.json が見つかりません。dialog/Assets/StreamingAssets を選んでください');
  folder = found;
  await storeHandle(found);
  return folder;
}

export const folderName = () => folder?.name ?? null;

// path は "StreamingAssets/dialog/hiza.json" の形（gamedata.js の dialogPath など）。ファイルは既にあるものだけに書く
export async function writeDataFile(path, text) {
  const dir = await getFolder();
  const parts = path.replace(/^StreamingAssets\//, '').split('/');
  const file = await (await child(dir, parts.slice(0, -1))).getFileHandle(parts.at(-1));
  const w = await file.createWritable();
  await w.write(text);
  await w.close();
}

// 保存した中身を覚えておく（file:// で開いたときは元データが file-bundle.js の古いままなので、
// 上書き（overrides）を消さずに残し、「ファイルに保存済み」と表示するため）
const SAVED_KEY = 'dialog-game/saved';
export function getSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY)) ?? {}; } catch { return {}; }
}
export function setSaved(path, text) {
  const s = getSaved();
  if (text == null) delete s[path]; else s[path] = text;
  localStorage.setItem(SAVED_KEY, JSON.stringify(s));
}

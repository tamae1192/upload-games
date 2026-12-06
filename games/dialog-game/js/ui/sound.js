// 音声の再生。鳴らす音は game.json の assets.audio に ID で登録する（未登録の ID は何もしない）
//   "audio": { "bgm": [{ "id": "main", "path": "Audio/bgm_yuttari.mp3" }], "se": [{ "id": "next", "path": "Audio/se_next.mp3" }, ...] }
// ブラウザは操作があるまで音を出せないので、最初のクリック以降に鳴る
import { audioUrl } from '../core/gamedata.js';

let bgm = null;
let bgmId = null;

export function playSe(id) {
  const url = audioUrl('se', id);
  if (!url) return;
  new Audio(url).play().catch(() => {});
}

export function playBgm(id) {
  if (id === bgmId) return;
  stopBgm();
  const url = audioUrl('bgm', id);
  if (!url) return;
  bgmId = id;
  bgm = new Audio(url);
  bgm.loop = true;
  bgm.play().catch(() => {});
}

export function stopBgm() {
  bgm?.pause();
  bgm = null;
  bgmId = null;
}

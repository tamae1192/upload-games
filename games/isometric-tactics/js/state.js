"use strict";

// ===== みんなで見るゲームの状態（Godot では autoload の GameState） =====
// scene: 今の場面（scenes/ のどれか）。game: 1 回のステージ分の状態。ステージを始めるとき stages/stage.js が初めの値に戻す
// 使うもの: なし

let scene = "title";   // title / select / battle / talk / result
let menuCursor = 0;

const game = {
  stageIndex: 0, stage: null, map: null,
  units: [], shots: [], blasts: [], traps: [], spins: [],   // traps: まいたマキビシ（units/traps.js）・spins: 回転剣の輪（units/spin.js）
  selection: [],        // 選んでいる味方（矩形選択で何人でも）
  paused: false,
  t: 0,                 // 戦闘が始まってからの秒数（止めている間は進まない）
  kills: 0,
  firedEvents: new Set(),
  talk: null,           // 会話中なら { lines, i, shown, then }
  result: null,         // "clear" / "gameover"
  report: null,         // クリアしたときの、味方ごとの倒した数・経験値・レベル（progression/level.js の awardExp）
  aim: null,            // 魔法の落とす場所を選んでいる間は "magic"、回復する味方を選んでいる間は "heal"
  marker: null,         // 移動先を指したときの印 { x, y, t, ok }
  revived: false,       // このステージで広告を見て復活したか（1 回だけ。docs/detail/ads.md）
  reviveMsg: "",        // 復活の広告が出なかったときの一言
};

// カメラ（マップの上の画面座標で、画面の真ん中に来る所と拡大率）
const cam = { x: 0, y: 0, zoom: 1, goal: null };

"use strict";

// ===== みんなで見るゲームの状態（Godot では autoload の GameState） =====
// scene: 今の場面（scenes/ のどれか）。game: 1 回のステージ分の状態。ステージを始めるとき world/stage.js が初めの値に戻す
// 使うもの: CONFIG

let scene = "title";   // title / select / play / levelup / replace / pause / clear / gameover / unlock
let menuCursor = 0;
// ゲームオーバーになって、まだクリアしていないステージの番号（やり直しの判定。保存はしない）
const failedStages = new Set();

const game = {
  stageIndex: 0, stage: DATA.stages[0], z: 0, phase: "run", t: 0,
  enemies: [], shots: [], enemyShots: [], effects: [], gems: [], hazards: [], gemChain: 0, gemLastT: -1, levelUpWait: 0, gemPop: null, paused: null,
  slots: [null, null, null], selected: 0,
  level: 1, exp: 0, expNext: 0, pendingLevelUps: 0, speedMul: 1, runMul: 1, dmgMul: 1,
  offers: [], lastOfferIds: [], newWeapon: null,
  recentKills: 0, recentT: 0, clearT: 0, lockT: 0, banner: null,
  points: 0, hpBonus: 0, newRecord: false, revived: false, reviveMsg: "",
};

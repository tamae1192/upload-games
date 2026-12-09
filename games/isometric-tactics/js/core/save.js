"use strict";

// ===== 保存（どのステージまでクリアしたか・味方のレベル・言葉）。保存できない環境では開いている間だけ。Godot では SaveData =====
// 使うもの: CONFIG・STAGES（stages/stages.js、実行時だけ）
// 保存する中身は defaultSave() に書いたものがすべて。形を変えたら SAVE_VERSION を上げ、migrateSave() で古い形から読めるようにする
// 各キーの意味は docs/detail/save.md

const SAVE_KEY = "quarter-battle-save";
const SAVE_VERSION = 5;
function defaultSave() {
  return {
    version: SAVE_VERSION,
    cleared: 0,     // クリアしたステージの数（次に開くステージの番号）
    levels: {},     // 味方（ゲストも）のレベル { ロスターの id: { lv, exp } }。無い者は Lv1・経験値 0
    lang: null,     // 選んだ画面の言葉（"ja" か "en"）。まだ選んでいなければ null で、遊ぶ人の言語で決める（core/lang.js）
    adOpened: 0,    // 広告を見て開いたステージの数（FREE_STAGES の次から数える。docs/detail/ads.md）
  };
}
// 古い形・壊れた値から、今の形にする（知らない値は初めの値）
function migrateSave(d) {
  const s = defaultSave();
  if (!d || typeof d !== "object") return s;
  if (Number.isInteger(d.cleared) && d.cleared >= 0) s.cleared = d.cleared;
  // version 1: { cleared } だけ（レベルが無い）。version 2: lang が無い（選んでいない）。version 3: adOpened が無い（0）
  // version 4 までは lang の初めの値が "ja" で、選んだのか区別できないので、"ja" は選んでいない（null）として読む
  if (Number.isInteger(d.adOpened) && d.adOpened > 0) s.adOpened = d.adOpened;
  if (d.lang === "en" || (d.lang === "ja" && d.version >= 5)) s.lang = d.lang;
  if (d.levels && typeof d.levels === "object") {
    for (const [id, v] of Object.entries(d.levels)) {
      if (!v || !Number.isInteger(v.lv) || v.lv < 1 || !(v.exp >= 0)) continue;
      s.levels[id] = { lv: v.lv, exp: Math.floor(v.exp) };
    }
  }
  return s;
}
const save = loadSave();
function loadSave() {
  try { return migrateSave(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { return defaultSave(); }
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境では開いている間だけ */ } }
// 開いているステージ: 前のステージをクリアしていて、広告で開くステージなら広告を見てある
function stageReached(i) { return i <= save.cleared; }
function stageNeedsAd(i) { return i >= CONFIG.FREE_STAGES + save.adOpened; }
function stageUnlocked(i) { return stageReached(i) && !stageNeedsAd(i); }
// i を含む「広告 1 回で開くまとまり」の最初と最後のステージの番号
function adGroup(i) {
  const first = CONFIG.FREE_STAGES + Math.floor((i - CONFIG.FREE_STAGES) / CONFIG.AD_UNLOCK_STAGES) * CONFIG.AD_UNLOCK_STAGES;
  return { first, last: Math.min(first + CONFIG.AD_UNLOCK_STAGES, STAGES.length) - 1 };
}

"use strict";

// ===== 保存。中身の形は defaultSave() に書いたものがすべて（仕様は docs/detail/save.md）。保存できない環境では開いている間だけ =====
// 使うもの: DATA（引き継ぐ攻撃の名前を確かめる）・CONFIG・clamp（core/util.js）・LANGS（core/lang.js）
// 形を変えるときは SAVE_VERSION を上げ、migrateSave() で古い形から読めるようにする（遊んだ記録を消さない）

const SAVE_KEY = "go-ahead-save";
const SAVE_VERSION = 5;
function defaultSave() {
  return {
    version: SAVE_VERSION,
    cleared: 0,      // クリアしたステージの数（次に開くステージの番号）
    best: [],        // ステージごとのベストスコア（添字はステージの番号）
    lang: null,      // 選んだ画面のことば（core/lang.js の LANGS のどれか）。まだ選んでいなければ null で、遊ぶ人の言語で決める。タイトルのボタンで切り替える
    carry: null,     // 次のステージへの引き継ぎ { stage: 使うステージの番号, weapon: { kind, lv }, hp }。無ければ null
    adOpened: 0,     // 広告を見て開いたステージの数（FREE_STAGES の次から数える）
  };
}

const save = loadSave();
function loadSave() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* 読めなければ最初から */ }
  return migrateSave(d);
}
// どの版の形から読んでも、今の形（defaultSave）にそろえる。知らない値・壊れた値は初めの値にする
function migrateSave(d) {
  const s = defaultSave();
  if (!d || typeof d !== "object") return s;
  // version が無いのは 0 版（cleared だけ、あとから best を足した）。1 版と同じ名前なので、そのまま読める
  if (Number.isInteger(d.cleared) && d.cleared >= 0) s.cleared = d.cleared;
  if (Array.isArray(d.best)) s.best = d.best.map(v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0));
  // 版 2 で carry を足した。版 1 までは無いので null のまま
  const c = d.carry;
  if (c && Number.isInteger(c.stage) && c.stage > 0 && Number.isFinite(c.hp) && c.hp > 0 && c.weapon && DATA.weapons[c.weapon.kind] && Number.isInteger(c.weapon.lv)) {
    s.carry = { stage: c.stage, hp: Math.ceil(c.hp), weapon: { kind: c.weapon.kind, lv: clamp(c.weapon.lv, 1, CONFIG.WEAPON_MAX_LV) } };
  }
  // 版 3 で lang を足した。版 2 までは無いので null（選んでいない）。版 4 までは初めに端末のことばを書いていて、選んだのか区別できないので null として読む
  if (d.version >= 5 && typeof d.lang === "string" && LANGS.includes(d.lang)) s.lang = d.lang;
  // 版 4 で adOpened を足した。版 3 までは無いので 0（広告で開いたステージは無い）
  if (Number.isInteger(d.adOpened) && d.adOpened > 0) s.adOpened = d.adOpened;
  return s;
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境では開いている間だけ */ } }
// 開いているステージ: 前のステージをクリアしていて、広告で開くステージなら広告を見てある
function stageReached(i) { return i <= save.cleared; }
function stageNeedsAd(i) { return i >= CONFIG.FREE_STAGES + save.adOpened; }
function stageUnlocked(i) { return stageReached(i) && !stageNeedsAd(i); }
// i を含む「広告 1 回で開くまとまり」の最初と最後のステージの番号
function adGroup(i) {
  const first = CONFIG.FREE_STAGES + Math.floor((i - CONFIG.FREE_STAGES) / CONFIG.AD_UNLOCK_STAGES) * CONFIG.AD_UNLOCK_STAGES;
  return { first, last: Math.min(first + CONFIG.AD_UNLOCK_STAGES, DATA.stages.length) - 1 };
}

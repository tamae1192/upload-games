"use strict";

// ===== 保存（どのステージまでクリアしたか・味方のレベル・言葉）。保存できない環境では開いている間だけ。Godot では SaveData =====
// 使うもの: CONFIG・DATA（js/data.js。古い形を読むとき）・STAGES（stages/stages.js、実行時だけ）
// 保存する中身は defaultSave() に書いたものがすべて。形を変えたら SAVE_VERSION を上げ、migrateSave() で古い形から読めるようにする
// 各キーの意味は docs/detail/save.md

const SAVE_KEY = "quarter-battle-save";
const SAVE_VERSION = 8;
function defaultSave() {
  return {
    version: SAVE_VERSION,
    cleared: 0,     // クリアしたステージの数（次に開くステージの番号）
    levels: {},     // 味方（ゲストも）のレベル { ロスターの id: { lv, exp } }。無い者は Lv1・経験値 0
    lang: null,     // 選んだ画面の言葉（"ja" か "en"）。まだ選んでいなければ null で、遊ぶ人の言語で決める（core/lang.js）
    adOpened: 0,    // 広告を見て開いたステージの数（FREE_STAGES の次から数える。docs/detail/ads.md）
    items: {},      // 持っている装備 { 物の id: 数 }（docs/detail/items.md）
    equip: {},      // 付けている装備 { ロスターの id: { weapon, armor, accessory: 物の id } }
    chests: [],     // 開けた宝箱（"面の番号-何個目"）。開けた宝箱はもう置かない
    starters: [],   // 初期装備（ROSTER の startEquip）をもう渡した仲間の id（items/items.js の grantStarters）
  };
}
// 古い形・壊れた値から、今の形にする（知らない値は初めの値）
const OLD_STAGE_TO_NEW = [0, 2, 4, 6, 9, 10, 12, 14, 17, 19];   // version 5 までの 1〜10 面が、今の何面目（0 から）か
function migrateSave(d) {
  const s = defaultSave();
  if (!d || typeof d !== "object") return s;
  if (Number.isInteger(d.cleared) && d.cleared >= 0) s.cleared = d.cleared;
  // version 5 までは全 10 面。20 面にしたとき、前の面は OLD_STAGE_TO_NEW の番号に移った。クリアした所と広告で開いた所を、新しい番号に直す
  if (!(d.version >= 6)) {
    const to = i => OLD_STAGE_TO_NEW[Math.min(i, OLD_STAGE_TO_NEW.length - 1)];
    s.cleared = s.cleared > 0 ? to(s.cleared - 1) + 1 : 0;
    const oldAd = Number.isInteger(d.adOpened) ? d.adOpened : 0;
    // 前は FREE_STAGES が 5 だった。広告 1 回で開くまとまり（AD_UNLOCK_STAGES）の切れ目まで開く
    const n = CONFIG.AD_UNLOCK_STAGES;
    if (oldAd > 0) d = { ...d, adOpened: Math.ceil(Math.max(0, to(5 + oldAd - 1) + 1 - CONFIG.FREE_STAGES) / n) * n };
    else d = { ...d, adOpened: 0 };
  }
  // version 1: { cleared } だけ（レベルが無い）。version 2: lang が無い（選んでいない）。version 3: adOpened が無い（0）
  // version 4 までは lang の初めの値が "ja" で、選んだのか区別できないので、"ja" は選んでいない（null）として読む
  if (Number.isInteger(d.adOpened) && d.adOpened > 0) s.adOpened = d.adOpened;
  if (d.lang === "en" || (d.lang === "ja" && d.version >= 5)) s.lang = d.lang;
  // version 6 まで: 装備が無い。クリアしてある面の報酬（stages の reward）を渡す（ここは STAGES の前に読むので DATA.stages を見る）
  const ITEM = DATA.items;
  if (!(d.version >= 7)) {
    d = { ...d, items: {}, equip: {}, chests: [] };
    for (let i = 0; i < Math.min(s.cleared, DATA.stages.length); i++) { const r = DATA.stages[i].reward; if (ITEM[r]) d.items[r] = (d.items[r] || 0) + 1; }
  }
  if (d.items && typeof d.items === "object") for (const [id, n] of Object.entries(d.items)) if (ITEM[id] && Number.isInteger(n) && n > 0) s.items[id] = n;
  if (Array.isArray(d.chests)) s.chests = d.chests.filter(k => typeof k === "string");
  // version 7 まで: 初期装備が無い。starters は空のまま（次にマップステージを開いたとき、今の仲間に渡す）
  if (Array.isArray(d.starters)) s.starters = d.starters.filter(k => typeof k === "string");
  if (d.equip && typeof d.equip === "object") {
    const used = {};   // 持っている数より多くは付けない
    for (const [rid, e] of Object.entries(d.equip)) {
      if (!e || typeof e !== "object") continue;
      for (const slot of ["weapon", "armor", "accessory"]) {
        const id = e[slot];
        if (!ITEM[id] || ITEM[id].slot !== slot || (used[id] || 0) >= (s.items[id] || 0)) continue;
        used[id] = (used[id] || 0) + 1;
        (s.equip[rid] = s.equip[rid] || {})[slot] = id;
      }
    }
  }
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

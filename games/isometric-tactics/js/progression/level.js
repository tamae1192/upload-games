"use strict";

// ===== レベルと経験値（味方とゲスト）。Godot では autoload の Progression =====
// 使うもの: CONFIG・save と writeSave（core/save.js）・game（state.js）・ROSTER
// 経験値: 敵を倒す（EXP_KILL、ボスは EXP_BOSS）・仲間を治す（EXP_HEAL。1 回ごと）・ステージをクリアする（EXP_CLEAR。出た全員）
// 次のレベルまで: LV_EXP_BASE + (レベル - 1) × LV_EXP_STEP。1 レベルごとに体力 LV_HP・攻撃力 LV_ATK の割合で上がる

function levelData(id) { return save.levels[id] || { lv: 1, exp: 0 }; }
function expToNext(lv) { return CONFIG.LV_EXP_BASE + (lv - 1) * CONFIG.LV_EXP_STEP; }
// そのレベルでの倍率（体力・攻撃力）
function levelMul(lv) { return { hp: 1 + CONFIG.LV_HP * (lv - 1), atk: 1 + CONFIG.LV_ATK * (lv - 1) }; }

// (lv, exp) に gain を足したあと（LV_MAX で止まる）
function addExp(lv, exp, gain) {
  exp += gain;
  while (lv < CONFIG.LV_MAX && exp >= expToNext(lv)) { exp -= expToNext(lv); lv++; }
  if (lv >= CONFIG.LV_MAX) exp = 0;
  return { lv, exp };
}

// ステージをクリアしたとき: 味方とゲストに経験値を配って保存し、結果の画面に出す一覧を返す
function awardExp() {
  const rows = [];
  for (const u of game.units) {
    if (u.team === "enemy" || u.mob) continue;   // モブ（名無しの仲間）は経験値を持たない
    const before = levelData(u.id);
    const gain = u.kills * CONFIG.EXP_KILL + u.bossKills * (CONFIG.EXP_BOSS - CONFIG.EXP_KILL) + u.heals * CONFIG.EXP_HEAL + CONFIG.EXP_CLEAR;
    const after = addExp(before.lv, before.exp, gain);
    save.levels[u.id] = after;
    const m0 = levelMul(before.lv), m1 = levelMul(after.lv), r = ROSTER[u.id], k = CONFIG.KINDS[r.kind];
    rows.push({
      id: u.id, name: u.name, heal: k.attack === "heal", kills: u.kills, slain: u.slain, heals: u.heals, dead: u.dead, gain, before, after,
      // 上がった値（その職業の値とキャラの倍率から）
      hpUp: Math.round(k.hp * (r.hpMul || 1) * (m1.hp - m0.hp)),
      atkUp: Math.round(k.atk * (r.atkMul || 1) * (m1.atk - m0.atk)),
    });
  }
  writeSave();
  return rows;
}

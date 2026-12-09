"use strict";

// ===== ステージの始まりと進み具合 =====
// 使うもの: CONFIG・game と scene（state.js）・save（core/save.js）・expFor（progression/）・initSlots（weapons/slots.js）・player・boss・spawner・hazardSpawner（hazards/）・hud（ui/hud.js）・juice

// 前に進む速さ（追い風のアイテムで速くなる）
function runSpeed() { return CONFIG.RUN_SPEED * game.runMul; }
function progress() { return clamp(game.z / game.stage.length, 0, 1); }

function resetStage(i) {
  Object.assign(game, {
    stageIndex: i, stage: DATA.stages[i], z: 0, phase: "run", t: 0,
    enemies: [], shots: [], enemyShots: [], effects: [], gems: [], hazards: [], gemChain: 0, gemLastT: -1, levelUpWait: 0, gemPop: null, paused: null,
    slots: [null, null, null], selected: 0,
    level: 1, exp: 0, expNext: expFor(1), pendingLevelUps: 0, speedMul: 1, runMul: 1, dmgMul: 1,
    offers: [], lastOfferIds: [], newWeapon: null,
    recentKills: 0, recentT: 0, clearT: 0, lockT: 0, banner: null,
    points: 0, hpBonus: 0, newRecord: false, revived: false, reviveMsg: "",
  });
  initSlots();
  player.reset(); boss.reset(); spawner.reset(); hazardSpawner.reset(); hud.reset();
}

function startStage(i) {
  resetStage(i);
  scene = "play";
  const retry = failedStages.has(i);   // やり直しは満タンのまま（体力は引き継がない）
  game.banner = { text: loc(game.stage, "name"), sub: "STAGE " + (i + 1), t: CONFIG.BANNER_SEC, note: applyCarry(i, retry) };
  juice.play("stage_start");
}

// 前のステージから引き継ぐ: 攻撃 1 つ（レベルごと）を 1 番目のボタンに入れ、体力を残りの体力にする。
// 引き継ぎはそのステージ用で、やり直しても同じ攻撃を使う（次のステージをクリアすると、次の分に変わる）。
// やり直し（retry）のときは体力を引き継がず、満タンのまま
function applyCarry(i, retry) {
  const c = save.carry;
  if (!c || c.stage !== i) return null;
  game.slots = game.slots.map(s => (s && s.kind === c.weapon.kind ? null : s));   // 同じ攻撃が入っていたら、そちらは外す
  game.slots[0] = { kind: c.weapon.kind, lv: c.weapon.lv, cd: CONFIG.SWITCH_FIRE_DELAY };
  if (game.slots.filter(Boolean).length < CONFIG.START_WEAPONS) {   // 外した分は、持っていない攻撃で埋める
    const free = shuffle(Object.keys(DATA.weapons).filter(k => !game.slots.some(s => s && s.kind === k)));
    for (let j = 1; j < 3 && game.slots.filter(Boolean).length < CONFIG.START_WEAPONS; j++) if (!game.slots[j]) game.slots[j] = { kind: free.pop(), lv: 1, cd: CONFIG.SWITCH_FIRE_DELAY };
  }
  game.selected = 0;
  if (!retry) player.hp = clamp(c.hp, 1, player.maxHp);
  const w = DATA.weapons[c.weapon.kind];
  return t(retry ? "banner.carry_retry" : "banner.carry", { icon: w.icon, weapon: loc(w, "name"), lv: c.weapon.lv, hp: Math.ceil(player.hp) });
}

// クリアしたとき: 持っている攻撃から 1 つをランダムに選び、残りの体力と一緒に、次のステージ用に覚える
function storeCarry() {
  const next = game.stageIndex + 1;
  const owned = game.slots.filter(Boolean);
  if (next >= DATA.stages.length || !owned.length) return;
  const s = owned[randInt(0, owned.length - 1)];
  save.carry = { stage: next, hp: Math.ceil(player.hp), weapon: { kind: s.kind, lv: s.lv } };
}

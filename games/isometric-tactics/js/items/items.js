"use strict";

// ===== 装備（武器・防具・装飾）。正本は data/items.json。持ち物と付けている物は save（core/save.js）。Godot では GameData.items と Equipment =====
// 使うもの: DATA（js/data.js）・ROSTER（stages/roster.js）・STAGES（stages/stages.js）・CONFIG・save と writeSave（core/save.js）・levelData と levelMul（progression/level.js）
// 1 つの装備は、職業の値に掛ける倍率を持つ（hp: 体力・atk: 攻撃・speed: 速さ・cd: 攻撃の間隔・range: 射程・radius: 魔法の広さ）。
// kinds があれば、その職業だけが付けられる（無ければ誰でも）。名前のある味方（とゲスト）だけが付ける。名無しの仲間と敵は付けない

const ITEMS = DATA.items;
const SLOTS = ["weapon", "armor", "accessory"];
const SLOT_NAME = { weapon: "武器", armor: "防具", accessory: "装飾" };
const MOD_KEYS = ["hp", "atk", "speed", "cd", "range", "radius"];
const MOD_NAME = { hp: "体力", atk: "攻撃", speed: "速さ", cd: "攻撃の間隔", range: "射程", radius: "魔法の広さ" };

// 効き目のひとこと（「攻撃 +15%・速さ -5%」）。攻撃の間隔は短くなるほど良い
function itemText(id) {
  const it = ITEMS[id];
  return MOD_KEYS.filter(k => it[k]).map(k => `${L(MOD_NAME[k])} ${it[k] > 1 ? "+" : "-"}${Math.round(Math.abs(it[k] - 1) * 100)}%`).join("・");
}
function canEquip(rid, id) { const it = ITEMS[id], r = ROSTER[rid]; return !!it && !!r && (!it.kinds || it.kinds.includes(r.kind)); }
// 付けている物。初期装備をまだ渡していない者（途中で加わったばかり）は ROSTER の startEquip を付けているとみなす
function equipOf(rid) { return save.starters.includes(rid) ? save.equip[rid] || {} : (ROSTER[rid] && ROSTER[rid].startEquip) || {}; }
// 付けている物の倍率を掛け合わせる（eq を渡せば、その付け方で。装備の画面の比べる値）
function equipMul(rid, key, eq = equipOf(rid)) {
  let m = 1;
  for (const s of SLOTS) if (eq[s] && ITEMS[eq[s]]) m *= ITEMS[eq[s]][key] || 1;
  return m;
}
function ownedCount(id) { return save.items[id] || 0; }
function usedCount(id) { let n = 0; for (const e of Object.values(save.equip)) for (const s of SLOTS) if (e[s] === id) n++; return n; }
// その物を付けている者（rid を除く）
function holdersOf(id, rid) { return Object.keys(save.equip).filter(o => o !== rid && SLOTS.some(s => save.equip[o][s] === id)); }
// 付ける。余りが無ければ、ほかの者から外して付け替える。id が null なら外す
function setEquip(rid, slot, id) {
  const eq = save.equip[rid] = save.equip[rid] || {};
  if (eq[slot] === id) return;
  if (id && usedCount(id) >= ownedCount(id)) {
    const from = holdersOf(id, rid)[0];
    if (from) for (const s of SLOTS) if (save.equip[from][s] === id) { delete save.equip[from][s]; break; }
  }
  if (id) eq[slot] = id; else delete eq[slot];
  writeSave();
}
function giveItem(id) { if (ITEMS[id]) save.items[id] = ownedCount(id) + 1; }
// 装備を変えられる仲間（主人公と、クリアした面で加わった者。名無しの仲間は入らない）
function partyIds() {
  const list = [];
  for (const [id, r] of Object.entries(ROSTER)) if (r.hero) list.push(id);
  for (let i = 0; i < Math.min(save.cleared, STAGES.length); i++) {
    const j = STAGES[i].join;
    if (j && ROSTER[j] && !ROSTER[j].mob && !list.includes(j)) list.push(j);
  }
  return list;
}
// 仲間になった者に初期装備（ROSTER の startEquip）を 1 回だけ渡して付ける（マップステージと装備の画面を開くとき）
function grantStarters() {
  let changed = false;
  for (const rid of partyIds()) {
    if (save.starters.includes(rid)) continue;
    const st = (ROSTER[rid] && ROSTER[rid].startEquip) || {}, eq = save.equip[rid] = save.equip[rid] || {};
    for (const slot of SLOTS) if (ITEMS[st[slot]]) { giveItem(st[slot]); if (!eq[slot]) eq[slot] = st[slot]; }
    save.starters.push(rid); changed = true;
  }
  if (changed) writeSave();
}
// 装備を含めた値（装備の画面に出す）
function unitStats(rid, eq = equipOf(rid)) {
  const r = ROSTER[rid], k = CONFIG.KINDS[r.kind], lm = levelMul(levelData(rid).lv), m = key => equipMul(rid, key, eq);
  return {
    hp: Math.round(k.hp * (r.hpMul || 1) * lm.hp * m("hp")),
    atk: Math.round(k.atk * (r.atkMul || 1) * lm.atk * m("atk")),
    speed: k.speed * (r.speedMul || 1) * m("speed"),
    cd: k.cd * (r.cdMul || 1) * m("cd"),
    range: k.range * (r.rangeMul || 1) * m("range"),
  };
}

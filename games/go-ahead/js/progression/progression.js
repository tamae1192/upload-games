"use strict";

// ===== 経験値・レベルアップ・選択肢・アイテム =====
// 使うもの: CONFIG・game と scene と menuCursor（state.js）・player・boss・juice

function expFor(lv) { return Math.round(CONFIG.EXP_BASE * Math.pow(CONFIG.EXP_GROWTH, lv - 1)); }

function gainExp(n) {
  if (boss.dead) return;
  game.exp += n;
  while (game.exp >= game.expNext) {
    game.exp -= game.expNext;
    game.level++;
    game.expNext = expFor(game.level);
    if (game.pendingLevelUps === 0) game.levelUpWait = CONFIG.LEVELUP_DELAY;
    game.pendingLevelUps++;
  }
}

// 選択肢は「持っている攻撃の強化」「新しい攻撃」「アイテム」から 3 つ。前回出したものは、候補が足りる限り出さない
// 出やすさは重み w: 攻撃は 1、アイテムはステージの items[名前]（書いていなければ 1。0 なら出ない）
function makeOffers() {
  const pool = [];
  game.slots.forEach((s, i) => { if (s && s.lv < CONFIG.WEAPON_MAX_LV) pool.push({ id: "up:" + s.kind, type: "up", slot: i }); });
  const owned = new Set(game.slots.filter(Boolean).map(s => s.kind));
  for (const k in DATA.weapons) if (!owned.has(k)) pool.push({ id: "new:" + k, type: "new", kind: k });
  const weights = game.stage.items || {};
  for (const k in DATA.items) {
    const w = weights[k] ?? 1;
    if (w > 0) pool.push({ id: "item:" + k, type: "item", kind: k, w });
  }
  let cand = pool.filter(o => !game.lastOfferIds.includes(o.id));
  if (cand.length < CONFIG.OFFER_COUNT) cand = pool;
  const offers = weightedPick(cand, CONFIG.OFFER_COUNT);
  game.lastOfferIds = offers.map(o => o.id);
  return offers;
}

// 重み付きで、同じものを選ばずに n 個選ぶ（重みが大きいほど前に来やすい並べ方）
function weightedPick(list, n) {
  return list.map(o => ({ o, key: Math.pow(Math.random(), 1 / (o.w || 1)) }))
    .sort((a, b) => b.key - a.key).slice(0, n).map(e => e.o);
}

function offerLabel(o) {
  if (o.type === "up") {
    const s = game.slots[o.slot], w = DATA.weapons[s.kind];
    return { icon: w.icon, name: t("offer.upgrade", { weapon: loc(w, "name") }), text: `Lv${s.lv} → Lv${s.lv + 1}` };
  }
  if (o.type === "new") {
    const w = DATA.weapons[o.kind];
    return { icon: w.icon, name: t("offer.new", { weapon: loc(w, "name") }), text: loc(w, "text") };
  }
  const it = DATA.items[o.kind];
  return { icon: it.icon, name: loc(it, "name"), text: loc(it, "text") };
}

function openLevelUp() {
  game.pendingLevelUps--;
  game.offers = makeOffers();
  menuCursor = 0;
  scene = "levelup";
  juice.flash("2");
  juice.play("level_up");
}

// どれも選ばずに閉じる
function skipOffer() {
  juice.play("weapon_discard");
  scene = "play";
}

function chooseOffer(i) {
  const o = game.offers[i]; if (!o) return;
  juice.play("offer_choose");
  if (o.type === "up") game.slots[o.slot].lv++;
  else if (o.type === "new") {
    game.newWeapon = o.kind;
    const empty = game.slots.indexOf(null);
    if (empty >= 0) { placeWeapon(empty); return; }   // 空きがあればそこへ自動で入れる
    menuCursor = 0; scene = "replace"; return;
  }
  else if (o.kind === "heal") player.heal(DATA.items.heal.amount);
  else if (o.kind === "boots") game.speedMul *= DATA.items.boots.mul;
  else if (o.kind === "wind") game.runMul *= DATA.items.wind.mul;
  else if (o.kind === "heart") { player.maxHp += DATA.items.heart.amount; player.heal(DATA.items.heart.amount); }
  else if (o.kind === "ring") game.dmgMul *= DATA.items.ring.mul;
  scene = "play";
}

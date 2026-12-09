"use strict";

// ===== 3 つのボタン（どの攻撃を持っていて、どれを選んでいるか） =====
// 使うもの: CONFIG・game と scene（state.js）・juice

// 始めは 3 つのうち START_WEAPONS 個にランダムな攻撃。残りは空き
function initSlots() {
  game.slots = [null, null, null];
  game.selected = 0;
  shuffle(Object.keys(DATA.weapons)).slice(0, CONFIG.START_WEAPONS)
    .forEach((kind, i) => { game.slots[i] = { kind, lv: 1, cd: CONFIG.SWITCH_FIRE_DELAY }; });
}

function selectSlot(i) {
  if (!game.slots[i]) { juice.play("slot_empty"); return; }   // 空きは押しても何もしない
  if (game.selected !== i) {
    game.selected = i;
    game.slots[i].cd = Math.max(game.slots[i].cd, CONFIG.SWITCH_FIRE_DELAY);
  }
  juice.play("slot_select");
}

// 押したボタンの攻撃を新しい攻撃に入れ替える。古い攻撃の強化はなくなる
function placeWeapon(i) {
  game.slots[i] = { kind: game.newWeapon, lv: 1, cd: CONFIG.SWITCH_FIRE_DELAY };
  if (!game.slots[game.selected]) game.selected = i;
  game.newWeapon = null;
  scene = "play";
  juice.play("weapon_place");
}

function discardWeapon() {
  game.newWeapon = null;
  scene = "play";
  juice.play("weapon_discard");
}

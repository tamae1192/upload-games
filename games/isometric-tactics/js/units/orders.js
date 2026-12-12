"use strict";

// ===== 戦闘の指示（味方を選ぶ・軍団を選ぶ・まとめて歩かせる・魔法と回復の狙い・技・やめる）。Godot では battle.gd の指示の部分（Commander） =====
// 使うもの: CONFIG・game（state.js）・juice・hud（ui/hud.js。顔の列）・lookAt と isoX と isoY と worldToScreen（world/iso.js）・tileAt（world/map.js）
//           ・moveTo と unitHeightPx と kindOf（units/unit.js）・placeTraps（units/traps.js）・doSpins（units/spin.js）

function isSelected(u) { return game.selection.includes(u); }
function selectUnits(list) {
  game.selection = list;
  if (list.length) juice.play("select_unit");
}
function selectUnit(u) { selectUnits([u]); }

// 顔の列の i 番目のキャラの軍団: 本人と、同じ職業の名無しの仲間（同じ職業の名前のある者が何人かいれば、列の先の者に付く）
function squadOf(i) {
  const lead = hud.faceUnits()[i];
  if (!lead || lead.team !== "ally") return [];
  const head = hud.faceUnits().find(u => u.team === "ally" && u.kind === lead.kind);
  const mobs = head === lead ? game.units.filter(u => u.mob && u.team === "ally" && !u.dead && u.kind === lead.kind) : [];
  return (lead.dead ? [] : [lead]).concat(mobs);
}
// 1〜9 のキー。もう選んでいる軍団をもう一度押すと、そこへ見る所を動かす
function selectSquad(i) {
  const list = squadOf(i);
  if (!list.length) return;
  const same = list.length === game.selection.length && list.every(isSelected);
  if (same) { const u = list[0]; lookAt(u.x, u.y, tileAt(game.map, u.tx, u.ty).h, true); return; }
  game.aim = null;
  selectUnits(list);
}

// 画面の四角（ドラッグ）の中に足もとがある味方を選ぶ。だれもいなければ選んでいたのを外す
function selectInRect(d) {
  const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
  selectUnits(game.units.filter(u => {
    if (u.dead || u.team !== "ally") return false;
    const p = worldToScreen(isoX(u.x, u.y), isoY(u.x, u.y) - unitHeightPx(u) - 6);
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  }));
}

// 選んでいる全員を (x, y) のあたりへ。並び（真ん中からのずれ）を保ったまま動かす
function moveGroup(list, x, y) {
  if (list.length === 1) return moveTo(list[0], x, y);
  const cx = list.reduce((a, u) => a + u.dest.x, 0) / list.length, cy = list.reduce((a, u) => a + u.dest.y, 0) / list.length;
  // 真ん中に近い者から決める（空いたマスの取り合いで外側の者がはみ出すように）
  const order = list.slice().sort((a, b) => dist(a.dest.x, a.dest.y, cx, cy) - dist(b.dest.x, b.dest.y, cx, cy));
  let any = false;
  for (const u of order) {
    const ox = clamp(Math.round(u.dest.x - cx), -CONFIG.GROUP_SPREAD, CONFIG.GROUP_SPREAD);
    const oy = clamp(Math.round(u.dest.y - cy), -CONFIG.GROUP_SPREAD, CONFIG.GROUP_SPREAD);
    const tx = clamp(x + ox, 0, game.map.w - 1), ty = clamp(y + oy, 0, game.map.h - 1);
    if (moveTo(u, tx, ty) || moveTo(u, x, y)) any = true;
  }
  return any;
}
// 魔法: 選んでいる中のメイジ。ボタンで落とす場所を選ぶ状態にし、マスを押すとそこへ（もう一度押すとやめる）
function magicUnits() { return game.selection.filter(u => !u.dead && u.team === "ally" && kindOf(u).attack === "magic"); }
function healerUnits() { return game.selection.filter(u => !u.dead && u.team === "ally" && kindOf(u).attack === "heal"); }
function aimUnits(kind = game.aim) { return kind === "magic" ? magicUnits() : kind === "heal" ? healerUnits() : []; }
// kind: "magic"（落とす場所を選ぶ）・"heal"（治す味方を選ぶ）。同じボタンをもう一度押すとやめる
function toggleAim(kind = "magic") {
  if (!aimUnits(kind).length) return;
  game.aim = game.aim === kind ? null : kind;
  juice.play(game.aim ? "aim_on" : "ui_back");
}
function castAt(list, x, y) {
  for (const u of list) { u.spell = { x, y }; u.mode = "spell"; u.order = null; u.thinkT = 0; }
  game.aim = null;
  juice.play("cast_order");
}
// 回復: 選んでいるヒーラーを、その味方に寄らせて治させる
function healFor(list, ally) {
  for (const u of list) { if (u === ally) continue; u.healFor = ally; u.mode = "heal"; u.thinkT = 0; }
  game.aim = null;
  juice.popup(isoX(ally.x, ally.y), isoY(ally.x, ally.y) - unitHeightPx(ally) - 26, "治す", "c", 7);
  juice.play("heal_order");
}

// 技（Q）: 選んでいる中のシーフがマキビシをまき、リオが回転剣で回る（一時停止中も使える）
function useSkill() {
  const a = placeTraps(game.selection), b = doSpins(game.selection);
  if (!a && !b) juice.play("ui_ng");
}
// やめる（Esc）: 魔法・回復の狙いを選んでいればそれをやめ、なければ選んでいる味方を外す
function cancelOrder() {
  if (game.aim) { game.aim = null; juice.play("ui_back"); return; }
  if (game.selection.length) { game.selection = []; juice.play("deselect"); }
}

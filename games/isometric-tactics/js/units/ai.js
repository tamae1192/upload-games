"use strict";

// ===== 自動で動くユニット（敵とゲスト）の考え方。Godot では unit.gd の中の think()（または AI の子ノード） =====
// 使うもの: CONFIG・game（state.js）・findPath と tileAt（world/map.js）・isFoe と inRange と rangeOf（units/combat.js）
//           ・moveTo と stopMoving と isMoving と occupied（units/unit.js）・dist（core/util.js）

function nearestFoe(u, maxD = Infinity) {
  let best = null, bestD = maxD;
  for (const o of game.units) {
    if (o.dead || !isFoe(u, o)) continue;
    const d = dist(u.x, u.y, o.x, o.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

function think(u) {
  // 回復役は、いちばん近い仲間のそばにいる（戦いには寄らない）
  if (kindOf(u).attack === "heal") {
    let near = null, nd = Infinity;
    for (const o of game.units) if (o !== u && !o.dead && !isFoe(u, o)) { const d = dist(u.x, u.y, o.x, o.y); if (d < nd) { nd = d; near = o; } }
    if (near && nd > u.range * 0.7 && !isMoving(u) && !u.hold) moveTo(u, near.tx, near.ty);
    return;
  }
  if (!u.aggro) {
    if (nearestFoe(u, CONFIG.AGGRO_RANGE)) u.aggro = true;
    else return;
  }
  // ゲストは、近くに敵がいなければ主人公について行く
  const range = u.team === "guest" ? CONFIG.AGGRO_RANGE : Infinity;
  // 攻撃してきた相手がいれば、その相手を追う。いなければいちばん近い相手
  const target = u.revenge && !u.revenge.dead ? u.revenge : nearestFoe(u, range);
  u.aiTarget = target;
  if (!target) {
    const hero = game.units.find(o => o.hero && !o.dead);
    if (u.team === "guest" && hero && !u.hold && dist(u.x, u.y, hero.x, hero.y) > CONFIG.GUEST_FOLLOW_DIST && !isMoving(u)) {
      moveTo(u, hero.tx, hero.ty);
    }
    return;
  }
  if (inRange(u, target)) {   // 射程に入ったら止まって戦う（プレイヤーの味方と違い、自動の者は止まる）
    if (u.path.length) stopMoving(u);
    return;
  }
  if (u.hold) return;
  approachTarget(u, target);
}

// 相手まで道を探し、射程に入る最初のマスで止まるように切る
function approachTarget(u, target) {
  const fromX = u.step ? u.step.nx : u.tx, fromY = u.step ? u.step.ny : u.ty;
  const path = findPath(game.map, fromX, fromY, Math.round(target.x), Math.round(target.y));
  if (!path || !path.length) return;
  const reach = Math.max(1, rangeOf(u, target) - 0.3);
  let end = -1;
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (dist(p.x, p.y, target.x, target.y) > reach) continue;
    if (kindOf(u).attack === "melee" && Math.abs(tileAt(game.map, p.x, p.y).h - tileAt(game.map, Math.round(target.x), Math.round(target.y)).h) > CONFIG.MELEE_MAX_DH) continue;
    if (occupied(p.x, p.y, u)) continue;
    end = i; break;
  }
  // 道の上に空いたマスがなければ、相手のまわりの空いたマスへ向かう
  if (end < 0) { moveTo(u, Math.round(target.x), Math.round(target.y)); return; }
  u.path = path.slice(0, end + 1);
  u.dest = { x: path[end].x, y: path[end].y };
}

"use strict";

// ===== マキビシ（シーフがその場にまく。踏んだ敵は傷を受け、遅くなる）。Godot では trap.tscn（Area2D） =====
// 使うもの: CONFIG・game（state.js）・tileAt（world/map.js）・isoX と isoY（world/iso.js）・damage と isFoe（units/combat.js）
//           ・kindOf（units/unit.js）・juice・col と hash（core/util.js）・diamondPath（units/unit_view.js、実行時だけ）
// まけるのは CONFIG.KINDS の skill が "caltrops" の職業（シーフ）。1 人 1 ステージ TRAP_STOCK 個まで。敵が踏むと TRAP_STEPPED_SEC 秒で消える。数値は TRAP_*

function canPlaceTrap(u) { return !u.dead && u.team === "ally" && kindOf(u).skill === "caltrops"; }
// まいたばかりか、もう残っていない（TRAP_STOCK）ならまけない
function trapReady(u) { return u.skillCd <= 0 && u.traps > 0; }

// 選んでいる中のシーフ全員が、今いるマスにまく（待ち時間が残っている者はまかない）。1 人でもまけたら true
function placeTraps(list) {
  let any = false;
  for (const u of list) {
    if (!canPlaceTrap(u) || !trapReady(u)) continue;
    const x = Math.round(u.x), y = Math.round(u.y);
    game.traps.push({ x, y, h: tileAt(game.map, x, y).h, t: CONFIG.TRAP_SEC, team: u.team, by: u, tick: 0, seed: game.traps.length * 7 + x * 3 + y });
    u.skillCd = CONFIG.TRAP_CD; u.traps--;
    juice.burst(isoX(x, y), isoY(x, y, tileAt(game.map, x, y).h), "l", 10, 30);
    any = true;
  }
  if (any) juice.sfx({ type: "noise", freq: 2400, dur: 0.12, vol: 0.06 });
  return any;
}

// そのユニットの足もとにある、敵のまいたマキビシ（無ければ null）
function trapUnder(u) {
  for (const tr of game.traps) if (isFoe(u, tr) && Math.hypot(u.x - tr.x, u.y - tr.y) <= CONFIG.TRAP_RADIUS) return tr;
  return null;
}
// 歩く速さの倍率（マキビシの上は遅い）
function trapSlowMul(u) { return trapUnder(u) ? CONFIG.TRAP_SLOW : 1; }

function updateTraps(dt) {
  for (const tr of game.traps) {
    tr.t -= dt;
    tr.tick -= dt;
    if (tr.tick > 0) continue;
    tr.tick = CONFIG.TRAP_TICK;
    // 上にいる敵に傷（浮いている者は踏まない）
    for (const o of game.units) {
      if (o.dead || o.float || !isFoe(o, tr) || Math.hypot(o.x - tr.x, o.y - tr.y) > CONFIG.TRAP_RADIUS) continue;
      damage(o, CONFIG.TRAP_DAMAGE, tr.by && !tr.by.dead ? tr.by : null);
      tr.t = Math.min(tr.t, CONFIG.TRAP_STEPPED_SEC);   // 踏まれたら、少しして消える
    }
  }
  game.traps = game.traps.filter(tr => tr.t > 0);
}

// 地面に重ねて描く（マスの印のあと、ユニットの前）。消える前は点滅する
function drawTraps(ctx) {
  const R = CONFIG.TRAP_RADIUS;
  for (const tr of game.traps) {
    const px = isoX(tr.x, tr.y), py = isoY(tr.x, tr.y, tr.h);
    if (tr.t < 2 && Math.floor(tr.t * 6) % 2 === 0) continue;
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = col("f");
    diamondPath(ctx, px, py, R * CONFIG.TILE_W / 2, R * CONFIG.TILE_H / 2); ctx.fill();
    ctx.globalAlpha = 1;
    // とげ: 決まった場所に小さな三角を散らす
    for (let i = 0; i < 14; i++) {
      const a = hash(tr.seed + i * 1.7) * Math.PI * 2, r = Math.sqrt(hash(tr.seed + i * 3.1)) * R * 0.9;
      const sx = px + Math.cos(a) * r * CONFIG.TILE_W / 2, sy = py + Math.sin(a) * r * CONFIG.TILE_H / 2;
      ctx.fillStyle = col("l");
      ctx.beginPath(); ctx.moveTo(sx, sy - 1.6); ctx.lineTo(sx + 1, sy + 0.4); ctx.lineTo(sx - 1, sy + 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col("1"); ctx.fillRect(sx - 0.25, sy - 1.6, 0.5, 0.5);
    }
  }
}

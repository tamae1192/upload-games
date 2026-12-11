"use strict";

// ===== 回転剣（リオの技。その場で一回りして、まわりの敵をまとめて斬る）。Godot では unit.tscn の技の 1 つ＋輪の演出（spin_ring.tscn） =====
// 描くのは 2 か所: drawSpinsGround（ユニットの下）・drawSpinsAir（ユニットの上）
// 使うもの: CONFIG・game（state.js）・isoX と isoY（world/iso.js）・tileAt（world/map.js）・strike と isFoe（units/combat.js）
//           ・unitHeightPx（units/unit.js）・juice・col と dist（core/util.js）
// 使えるのは ROSTER の skill が "spin" のキャラ（リオ）。数値は SPIN_*

function canSpin(u) { return !u.dead && u.team === "ally" && u.skill === "spin"; }
function spinReady(u) { return u.skillCd <= 0 && !u.cast; }

// 選んでいる中の、回転剣を使える者全員が回る（待ち時間が残っている者は回らない）。1 人でも回れたら true
function doSpins(list) {
  let any = false;
  for (const u of list) {
    if (!canSpin(u) || !spinReady(u)) continue;
    u.spinT = CONFIG.SPIN_SEC; u.skillCd = CONFIG.SPIN_CD;
    u.swingT = 0; u.cd = Math.max(u.cd, CONFIG.SPIN_SEC);   // 回っている間は普通の攻撃をしない
    let hits = 0;
    for (const o of game.units) {
      if (o.dead || !isFoe(u, o) || dist(u.x, u.y, o.x, o.y) > CONFIG.SPIN_RADIUS) continue;
      strike(u, o, { x: u.x, y: u.y }, CONFIG.SPIN_MUL, true);
      hits++;
    }
    const h = tileAt(game.map, Math.round(u.x), Math.round(u.y)).h;
    // 斬撃の線の向き（輪の外へ、ばらばらに）
    const slashes = Array.from({ length: CONFIG.SPIN_SLASHES }, (_, i) => (i + Math.random() * 0.6) / CONFIG.SPIN_SLASHES * Math.PI * 2);
    game.spins.push({ x: u.x, y: u.y, h, t: 0, body: unitHeightPx(u), a0: Math.random() * Math.PI * 2, slashes, hits });
    const cx = isoX(u.x, u.y), cy = isoY(u.x, u.y, h);
    juice.burst(cx, cy - unitHeightPx(u) / 2, "2", CONFIG.SPIN_SPARKS, 160);
    juice.burst(cx, cy - unitHeightPx(u) / 2, "1", CONFIG.SPIN_SPARKS / 2, 110);
    juice.shake(hits ? CONFIG.SPIN_SHAKE : CONFIG.SPIN_SHAKE / 2);
    if (hits) { juice.hitstop(CONFIG.SPIN_HITSTOP); juice.flash("1"); }
    any = true;
  }
  if (any) juice.sfx({ type: "noise", freq: 900, freqEnd: 2600, dur: 0.22, vol: 0.09 });
  return any;
}

function updateSpins(dt) {
  for (const s of game.spins) s.t += dt;
  game.spins = game.spins.filter(s => s.t < CONFIG.SPIN_RING_SEC);
}

// 地面: 広がる衝撃の輪と、斬れる広さの光（ユニットの下に描く）
function drawSpinsGround(ctx) {
  const TW = CONFIG.TILE_W / 2 * 1.414, TH = CONFIG.TILE_H / 2 * 1.414, R = CONFIG.SPIN_RADIUS;
  for (const s of game.spins) {
    const p = Math.min(1, s.t / CONFIG.SPIN_RING_SEC), e = 1 - (1 - p) * (1 - p);   // 速く広がって止まる
    const px = isoX(s.x, s.y), py = isoY(s.x, s.y, s.h), r = R * (0.25 + 0.75 * e);
    ctx.fillStyle = col("2"); ctx.globalAlpha = 0.28 * (1 - p);
    ctx.beginPath(); ctx.ellipse(px, py, r * TW, r * TH, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5 * (1 - p) + 1;
    ctx.strokeStyle = col("1"); ctx.globalAlpha = 0.95 * (1 - p);
    ctx.beginPath(); ctx.ellipse(px, py, r * TW, r * TH, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = col("2"); ctx.lineWidth = 2; ctx.globalAlpha = 0.7 * (1 - p);
    ctx.beginPath(); ctx.ellipse(px, py, r * 0.8 * TW, r * 0.8 * TH, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 空中: 体の高さで回る剣の軌跡（三日月）と、外へ飛ぶ斬撃の線（ユニットの上に描く）
function drawSpinsAir(ctx) {
  const TW = CONFIG.TILE_W / 2 * 1.414, TH = CONFIG.TILE_H / 2 * 1.414, R = CONFIG.SPIN_RADIUS;
  for (const s of game.spins) {
    const px = isoX(s.x, s.y), py = isoY(s.x, s.y, s.h) - s.body * 0.45;
    // 剣の軌跡: 回る間に一回り。後ろほど細く薄い
    const q = Math.min(1, s.t / CONFIG.SPIN_SEC), fade = Math.max(0, 1 - Math.max(0, s.t - CONFIG.SPIN_SEC) / (CONFIG.SPIN_RING_SEC - CONFIG.SPIN_SEC));
    const head = s.a0 + q * CONFIG.SPIN_TURNS * Math.PI * 2, rr = R * 0.55 * (0.6 + 0.4 * q);
    const N = 14;
    for (let i = 0; i < N; i++) {
      const k = i / N, a1 = head - k * CONFIG.SPIN_TRAIL, a2 = head - (k + 1 / N) * CONFIG.SPIN_TRAIL;
      ctx.globalAlpha = fade * (1 - k) * 0.95;
      ctx.strokeStyle = col(k < 0.25 ? "1" : "2"); ctx.lineWidth = 7 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(px, py, rr * TW, rr * TH, 0, a2, a1); ctx.stroke();
    }
    // 斬撃の線: 輪のふちから外へ伸びて消える
    const p = Math.min(1, s.t / CONFIG.SPIN_RING_SEC);
    ctx.strokeStyle = col("1"); ctx.lineWidth = 2;
    for (const a of s.slashes) {
      const c = Math.cos(a), sn = Math.sin(a), r0 = R * (0.3 + 0.7 * p), r1 = r0 + R * 0.35 * (1 - p);
      ctx.globalAlpha = 0.9 * (1 - p);
      const gy = isoY(s.x, s.y, s.h);
      ctx.beginPath(); ctx.moveTo(px + c * r0 * TW, gy + sn * r0 * TH - 4); ctx.lineTo(px + c * r1 * TW, gy + sn * r1 * TH - 4); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// 回っている間の絵: 攻撃のコマで、右下 → 左下 → 左上 → 右上 と向きを変える（{ frame, flip }。回っていなければ null）
function spinPose(u) {
  if (!(u.spinT > 0)) return null;
  const q = Math.floor((1 - u.spinT / CONFIG.SPIN_SEC) * CONFIG.SPIN_TURNS * 4) % 4;
  return { frame: (q >= 2 ? 8 : 0) + 4, flip: q === 1 || q === 2 };
}

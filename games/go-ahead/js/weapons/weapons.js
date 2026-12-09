"use strict";

// ===== 攻撃（狙い・撃つ・飛んでいく攻撃・斧の振り・爆発・雷） =====
// 使うもの: CONFIG・game・player・boss・project など（world/projection.js）・effects/・juice

function weaponStat(slot) {
  const w = DATA.weapons[slot.kind], l = slot.lv - 1;
  return {
    dmg: w.dmg * (1 + w.dmgPerLv * l) * game.dmgMul,
    cd: w.cd * Math.pow(w.cdMulPerLv, l),
    count: (w.count || 1) + Math.floor(l * (w.countPerLv || 0)),
    reach: (w.reach || 0) * (1 + (w.reachPerLv || 0) * l),
    width: (w.width || 0) * (1 + (w.reachPerLv || 0) * l),
    radius: (w.radius || 0) * (1 + (w.radiusPerLv || 0) * l),
    chain: (w.chain || 0) + Math.floor(l * (w.chainPerLv || 0)),
  };
}
function targets() {
  const list = game.enemies.filter(e => !e.dead);
  if (boss.targetable()) list.push(boss);
  return list;
}
// 届く範囲（攻撃ごとの range、無ければ TARGET_MIN_DZ〜TARGET_MAX_DZ）の敵のうち、
// TARGET_IDEAL_DZ に近く、横にずれていない敵ほど選ばれやすい
function findTarget(range) {
  const lo = range ? range[0] : CONFIG.TARGET_MIN_DZ, hi = range ? range[1] : CONFIG.TARGET_MAX_DZ;
  let best = null, bestScore = Infinity;
  for (const e of targets()) {
    const dz = e.z - game.z;
    if (dz < lo || dz > hi) continue;
    const score = Math.abs(dz - CONFIG.TARGET_IDEAL_DZ) + Math.abs(e.x - player.x) * CONFIG.TARGET_X_WEIGHT;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}
const weapons = {
  update(dt) {
    const slot = game.slots[game.selected];
    if (!slot) return;
    slot.cd -= dt;
    if (slot.cd > 0) return;
    if (slot.kind === "axe") {   // 斧は狙って飛ばさず、届く所に敵がいたら振る
      const stat = weaponStat(slot);
      if (!axeTargets(stat).length && !axeShots(stat).length) return;
      slot.cd = stat.cd;
      swingAxe(stat);
      return;
    }
    const target = findTarget(DATA.weapons[slot.kind].range);
    if (!target) return;
    const stat = weaponStat(slot);
    slot.cd = stat.cd;
    this.fire(slot.kind, stat, target);
  },
  fire(kind, stat, target) {
    if (kind === "thunder") { fireThunder(stat, target); return; }
    for (let i = 0; i < stat.count; i++) {
      const off = (i - (stat.count - 1) / 2) * (DATA.weapons[kind].spread || 0);
      spawnShot(kind, stat, target, off);
    }
    juice.play("fire_" + kind);
  },
};

// 飛んでいく攻撃（弓・魔法）。目標へある程度ホーミングする
function spawnShot(kind, stat, target, angOffset) {
  const w = DATA.weapons[kind];
  const sx = player.x, sz = game.z + 0.3;
  game.shots.push({
    kind, x: sx, z: sz, h: CONFIG.SHOT_HEIGHT, ang: Math.atan2(target.x - sx, target.z - sz) + angOffset,
    stat, target, hitSet: new Set(), life: CONFIG.SHOT_LIFE, dead: false,
    update(dt) {
      if (!this.target || this.target.dead) this.target = findTarget(w.range);
      if (this.target) {
        const want = Math.atan2(this.target.x - this.x, this.target.z - this.z);
        this.ang += clamp(wrapAngle(want - this.ang), -w.turn * dt, w.turn * dt);
      }
      const pz = this.z;
      this.x += Math.sin(this.ang) * w.speed * dt;
      this.z += Math.cos(this.ang) * w.speed * dt;
      for (const e of targets()) {
        if (this.hitSet.has(e)) continue;
        if (Math.abs(e.x - this.x) > e.radius + CONFIG.SHOT_HIT_X) continue;
        if (e.z < Math.min(pz, this.z) - e.radius || e.z > Math.max(pz, this.z) + e.radius) continue;
        this.onHit(e);
        if (this.dead) break;
      }
      this.life -= dt;
      if (this.life <= 0 || this.z < game.z - 1 || Math.abs(this.x) > CONFIG.ROAD_HALF_WIDTH + 2) this.dead = true;
    },
    onHit(e) {
      if (kind === "magic") { explode(this.x, this.z, this.stat.radius, this.stat.dmg); this.dead = true; return; }
      this.hitSet.add(e);
      e.damage(this.stat.dmg, kind);
      this.dead = true;
    },
    draw(ctx) {
      const p = project(this.x, this.z, this.h); if (!p) return;
      if (kind === "bow") {
        const q = project(this.x - Math.sin(this.ang) * 0.6, this.z - Math.cos(this.ang) * 0.6, this.h);
        if (!q) return;
        ctx.strokeStyle = col("2"); ctx.lineWidth = Math.max(1, p.s * 0.03);
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      } else {
        const r = Math.max(1.5, 0.12 * p.s);
        ctx.fillStyle = col("a"); ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col("b"); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
    },
  });
}
// 斧: 主人公のすぐ前の扇形（前に reach、横に width の半楕円）にいる敵へ、まとめて当てる。敵の弾も切って消す
function inAxeArea(stat, x, z, radius) {
  const dz = z - game.z, dx = x - player.x;
  if (dz < -CONFIG.PLAYER_HIT_DZ) return false;
  const rx = stat.width + radius, rz = stat.reach + radius;
  return (dx * dx) / (rx * rx) + (Math.max(0, dz) * Math.max(0, dz)) / (rz * rz) <= 1;
}
function axeTargets(stat) { return targets().filter(e => inAxeArea(stat, e.x, e.z, e.radius)); }
function axeShots(stat) { return game.enemyShots.filter(o => !o.dead && inAxeArea(stat, o.x, o.z, CONFIG.AXE_SHOT_RADIUS)); }
function swingAxe(stat) {
  const hit = axeTargets(stat);
  for (const e of hit) e.damage(stat.dmg, "axe");
  for (const o of axeShots(stat)) {
    o.dead = true;
    const p = project(o.x, o.z, o.h);
    if (p) juice.burst(p.x, p.y, col("2"), 5);
  }
  game.axeSide = -(game.axeSide || 1);   // 振る向きを左右交互にする
  game.effects.push(makeSwing(stat.reach, stat.width, game.axeSide));
  juice.shake(hit.length ? 2.5 : 1);
  if (hit.length) juice.hitstop(CONFIG.HITSTOP_SEC);
  juice.play("axe_swing");
  if (hit.length) juice.play("axe_hit");
}
function explode(x, z, radius, dmg) {
  for (const e of targets()) {
    if (Math.hypot(e.x - x, e.z - z) < radius + e.radius) e.damage(dmg, "magic");
  }
  game.effects.push(makeRing(x, z, radius, "b"));
  const p = project(x, z, 0.3);
  if (p) juice.burst(p.x, p.y, col("b"), 8);
  juice.play("magic_boom");
}
// 雷: 主人公から狙った敵の方へ、届く奥（range の遠い端）まで一直線に走り、筋の上（横に beamHalf）の敵を全部つらぬく。
// 一番奥で当たった敵から、近くの敵へ chain 回飛び移る（飛び移るほど chainFalloff 倍に弱まる）
function fireThunder(stat, first) {
  const w = DATA.weapons.thunder;
  const sx = player.x, sz = game.z + 0.3;
  const len = Math.hypot(first.x - sx, first.z - sz) || 1;
  const ux = (first.x - sx) / len, uz = (first.z - sz) / len, reach = w.range[1];
  const hit = new Set(), onBeam = [];
  for (const e of targets()) {
    const dx = e.x - sx, dz = e.z - sz, along = dx * ux + dz * uz;
    if (along < 0 || along > reach + e.radius) continue;
    if (Math.abs(dx * uz - dz * ux) > w.beamHalf + e.radius) continue;
    onBeam.push({ e, along });
  }
  onBeam.sort((a, b) => a.along - b.along);
  const pts = [{ x: sx, z: sz, h: 1.0 }];
  for (const { e } of onBeam) { hit.add(e); e.damage(stat.dmg, "thunder"); pts.push({ x: e.x, z: e.z, h: 0.4 }); }
  pts.push({ x: sx + ux * reach, z: sz + uz * reach, h: 0.4 });
  game.effects.push(makeLightning(pts));
  // 一番奥の敵から飛び移る
  let cur = onBeam.length ? onBeam[onBeam.length - 1].e : null, dmg = stat.dmg;
  const chainPts = cur ? [{ x: cur.x, z: cur.z, h: 0.4 }] : [];
  for (let i = 0; i < stat.chain && cur; i++) {
    let next = null, nd = w.chainRange;
    for (const e of targets()) {
      if (hit.has(e)) continue;
      const d = Math.hypot(e.x - cur.x, e.z - cur.z);
      if (d < nd) { nd = d; next = e; }
    }
    if (!next) break;
    dmg *= w.chainFalloff;
    hit.add(next); next.damage(dmg, "thunder"); chainPts.push({ x: next.x, z: next.z, h: 0.4 });
    cur = next;
  }
  if (chainPts.length > 1) game.effects.push(makeLightning(chainPts));
  juice.shake(1.5);
  juice.play("thunder");
}

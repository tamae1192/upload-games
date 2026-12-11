"use strict";

// ===== 攻撃の当たり方（射程・向き・高さ・ダメージ）と、矢と魔法の爆発。Godot では combat.gd（autoload）と shot.tscn・blast.tscn =====
// 使うもの: CONFIG・game（state.js）・tileAt と heightAt（world/map.js）・isoX と isoY（world/iso.js）・juice
//           ・kindOf と faceToward と unitHeightPx（units/unit.js）・onUnitDied（stages/stage.js、実行時だけ）

function isFoe(a, b) { return (a.team === "enemy") !== (b.team === "enemy"); }
function tileH(u) { return tileAt(game.map, Math.round(u.x), Math.round(u.y)).h; }

// 射程: 矢と魔法は、高い所からだと伸びる。殴る攻撃は高さの差が大きいと届かない。回復は高さに関係ない
function rangeOf(u, target) {
  const k = kindOf(u), dh = tileH(u) - tileH(target);
  if (k.attack === "melee") return Math.abs(dh) > CONFIG.MELEE_MAX_DH ? -1 : u.range;
  if (k.attack === "heal") return u.range;
  return u.range + clamp(dh, 0, CONFIG.HEIGHT_MAX_DIFF) * CONFIG.HEIGHT_RANGE;
}
function inRange(u, target) { return dist(u.x, u.y, target.x, target.y) <= rangeOf(u, target); }

// 回復する相手: 射程の中で、体力の割合がいちばん減っている仲間（自分も含む）
function healTarget(u) {
  const f = u.healFor;   // 指した味方が減っていて届けば、その味方
  if (f && !f.dead && f.hp < f.maxHp && inRange(u, f)) return f;
  let best = null, bestR = 1;
  for (const o of game.units) {
    if (o.dead || isFoe(u, o) || o.hp >= o.maxHp || !inRange(u, o)) continue;
    const r = o.hp / o.maxHp;
    if (r < bestR) { bestR = r; best = o; }
  }
  return best;
}

function attack(u, target) {
  const k = kindOf(u);
  faceToward(u, target.x, target.y);
  u.attackAnim = 0.15;
  u.swingT = CONFIG.ANIM_STRIKE_SEC + CONFIG.ANIM_FOLLOW_SEC;
  if (k.attack === "heal") {
    u.cd = u.cdMax;
    const amount = Math.round(u.atk * (1 + (Math.random() * 2 - 1) * CONFIG.DAMAGE_RAND));
    target.hp = Math.min(target.maxHp, target.hp + amount);
    u.heals++;
    const head = headPos(target), foot = { x: isoX(target.x, target.y), y: isoY(target.x, target.y) - unitHeightPx(target) - 6 };
    juice.popup(head.x, head.y, "+" + amount, "c", 8);
    juice.burst(foot.x, foot.y, "c", 10, 30);
    juice.sfx({ type: "triangle", freq: 660, freqEnd: 1320, dur: 0.2, vol: 0.06, key: "heal" });
  } else if (k.attack === "melee") {
    u.cd = u.cdMax;
    strike(u, target, { x: u.x, y: u.y });
    juice.sfx({ type: "noise", freq: 800, dur: 0.06, vol: 0.08, key: "swing" });
  } else if (k.attack === "shot") {
    u.cd = u.cdMax;
    game.shots.push({ from: u, target, x: u.x, y: u.y, h: tileH(u) + 1.2, sx: u.x, sy: u.y });
    juice.sfx({ type: "triangle", freq: 900, freqEnd: 500, dur: 0.07, vol: 0.08, key: "bow" });
  } else {
    // 詠唱を始める。狙うのは今相手がいるマス（詠唱の間に逃げられると外れる）
    startCast(u, Math.round(target.x), Math.round(target.y));
  }
}

// 詠唱を始める（自動の攻撃と、プレイヤーが指した魔法の両方）
function startCast(u, x, y) {
  const k = kindOf(u);
  faceToward(u, x, y);
  u.attackAnim = 0.15;
  u.swingT = CONFIG.ANIM_STRIKE_SEC + CONFIG.ANIM_FOLLOW_SEC;
  u.cast = { t: k.cast, max: k.cast, x, y };
  juice.sfx({ type: "triangle", freq: 300, freqEnd: 700, dur: 0.3, vol: 0.06, key: "cast" });
}

// 向きの関係: 相手から見て、こちらが正面・側面・背面のどこにいるか
function sideOf(from, target) {
  const dx = from.x - target.x, dy = from.y - target.y, len = Math.hypot(dx, dy) || 1;
  const d = (dx * target.facing.x + dy * target.facing.y) / len;
  return d > 0.5 ? "front" : d < -0.5 ? "back" : "side";
}

// 1 回の攻撃を当てる（from は撃ったときの位置）。mul は魔法などの倍率。sure なら外れない（回転剣）
function strike(u, target, from, mul = 1, sure = false) {
  if (target.dead) return;
  const side = sideOf(from, target);
  const hit = { front: CONFIG.HIT_FRONT, side: CONFIG.HIT_SIDE, back: CONFIG.HIT_BACK }[side];
  const head = headPos(target);
  if (!sure && Math.random() > hit) {
    juice.popup(head.x, head.y, "ミス", "d", 7);
    return;
  }
  const dh = clamp(heightAt(game.map, from.x, from.y) - tileH(target), -CONFIG.HEIGHT_MAX_DIFF, CONFIG.HEIGHT_MAX_DIFF);
  const ka = kindOf(u), kt = kindOf(target);
  // 背面は BACK_BONUS（シーフなどは backMul）。正面は、盾を持つ者（guard）なら減る。矢は盾でほとんど防ぎ（guardShot）、魔法は盾で防げない
  const shield = side === "front" && kt.guard && ka.attack !== "magic";
  const guard = !shield ? 1 : ka.attack === "shot" ? (kt.guardShot || kt.guard) : kt.guard;
  const bonus = side === "back" ? (ka.backMul || CONFIG.BACK_BONUS) : side === "side" ? CONFIG.SIDE_BONUS : guard;
  if (shield) juice.popup(head.x + 8, head.y + 6, "盾", "d", 6);
  // 剣士（turnOnHit）は、側面・背面から近くで斬られたら振り向く。背後を取ったシーフも、2 回目からは正面になる
  if (kt.turnOnHit && side !== "front" && ka.attack === "melee") faceToward(target, from.x, from.y);
  const amount = u.atk * mul * bonus * Math.max(0.3, 1 + dh * CONFIG.HEIGHT_POWER) * (1 + (Math.random() * 2 - 1) * CONFIG.DAMAGE_RAND);
  damage(target, Math.max(1, Math.round(amount)), u, side);
}

function headPos(u) { return { x: isoX(u.x, u.y), y: isoY(u.x, u.y) - unitHeightPx(u) - 20 }; }

function damage(target, amount, by, side = "front") {
  if (target.invT > 0) return;   // 無敵の間（広告で復活したあと）は何も受けない
  target.hp -= amount;
  target.hurtT = CONFIG.HURT_BLINK_SEC;
  target.hurtPoseT = CONFIG.ANIM_HURT_SEC;
  if (target.auto) target.aggro = true;   // 殴られたら動き出す
  if (by && !by.dead) {
    target.revenge = by;   // 攻撃してきた相手を覚える（射程に入れば優先して狙う）
    // プレイヤーの味方は、攻撃を受けたら攻撃モードになり、攻撃してきた敵を追う
    // ただし今の相手を射程に捉えて戦っている間は変えない。歩かせている間は HIT_BREAKS_MOVE のときだけ変わる
    const o = target.order;
    const fighting = target.mode === "attack" && o && !o.dead && inRange(target, o);
    if (!target.auto && !target.spell && kindOf(target).attack !== "heal" && (target.mode !== "move" || CONFIG.HIT_BREAKS_MOVE) && o !== by && !fighting) {
      target.order = by; target.mode = "attack"; target.thinkT = 0;
    }
  }
  const head = headPos(target), foot = { x: isoX(target.x, target.y), y: isoY(target.x, target.y) - unitHeightPx(target) - 8 };
  const color = target.team === "enemy" ? "1" : "3";
  juice.popup(head.x, head.y, String(amount), side === "back" ? "2" : color, side === "back" ? 10 : 8);
  if (side === "back") juice.popup(head.x, head.y - 9, "背後!", "2", 7);
  juice.burst(foot.x, foot.y, target.team === "enemy" ? "3" : "4", side === "back" ? 14 : 8);
  juice.sfx({ type: "square", freq: 220, freqEnd: 90, dur: 0.08, vol: 0.08, key: "hit" });
  if (side === "back") { juice.hitstop(); juice.shake(); }
  if (target.hp <= 0) {
    target.hp = 0; target.dead = true; target.step = null; target.path = []; target.cast = null;
    juice.burst(foot.x, foot.y, "1", 18, 80);
    juice.shake(target.boss ? 6 : 3);
    juice.hitstop(target.boss ? 0.2 : 0.06);
    juice.sfx({ type: "noise", freq: 400, dur: 0.25, vol: 0.12 });
    if (target.team !== "enemy") juice.flash("4");
    onUnitDied(target, by);
  }
}

function releaseMagic(u, cast) {
  game.blasts.push({ x: cast.x, y: cast.y, r: u.radius, t: 0, team: u.team });
  for (const o of game.units) {
    if (!o.dead && isFoe(u, o) && dist(o.x, o.y, cast.x, cast.y) <= u.radius) strike(u, o, { x: u.x, y: u.y });
  }
  juice.shake(CONFIG.MAGIC_SHAKE); juice.hitstop(CONFIG.MAGIC_HITSTOP);
  // 火の粉: 真ん中から大きく、まわりから小さく
  const h = tileAt(game.map, cast.x, cast.y).h, px = isoX(cast.x, cast.y), py = isoY(cast.x, cast.y, h);
  const c1 = u.team === "enemy" ? "3" : "b", c2 = u.team === "enemy" ? "2" : "1";
  juice.burst(px, py - 4, c1, CONFIG.MAGIC_SPARKS, 110);
  juice.burst(px, py - 4, c2, CONFIG.MAGIC_SPARKS / 2, 70);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    juice.burst(px + Math.cos(a) * u.radius * CONFIG.TILE_W / 2, py + Math.sin(a) * u.radius * CONFIG.TILE_H / 2, c1, 4, 40);
  }
  juice.sfx({ type: "square", freq: 1200, freqEnd: 2400, dur: 0.08, vol: 0.05 });
  juice.sfx({ type: "noise", freq: 200, dur: 0.45, vol: 0.18, delay: 0.03 });
  juice.sfx({ type: "square", freq: 500, freqEnd: 60, dur: 0.4, vol: 0.08, delay: 0.03 });
  juice.sfx({ type: "triangle", freq: 90, freqEnd: 40, dur: 0.5, vol: 0.2, delay: 0.03 });
}

function updateShots(dt) {
  for (const s of game.shots) {
    const t = s.target, d = dist(s.x, s.y, t.x, t.y);
    const step = kindOf(s.from).shotSpeed * dt;
    if (d <= step || t.dead) {
      s.done = true;
      if (!t.dead) strike(s.from, t, { x: s.sx, y: s.sy });
      continue;
    }
    s.x += (t.x - s.x) / d * step; s.y += (t.y - s.y) / d * step;
    s.h = lerp(s.h, tileH(t) + 1.2, Math.min(1, step / d));
  }
  game.shots = game.shots.filter(s => !s.done);
  for (const b of game.blasts) b.t += dt;
  game.blasts = game.blasts.filter(b => b.t < CONFIG.MAGIC_BLAST_SEC);
}

"use strict";

// ===== ユニット（味方・ゲスト・敵）の歩き方と攻撃の始め方。Godot では unit.tscn（Node2D） =====
// 使うもの: CONFIG・ROSTER（stages/roster.js）・game（state.js）・findPath と canStep と stepCost と tileAt（world/map.js）
//           ・levelData と levelMul（progression/level.js）・equipMul（items/items.js）・attack と inRange と isFoe と healTarget（units/combat.js、実行時だけ）・trapSlowMul（units/traps.js、実行時だけ）・think と approachTarget（units/ai.js、実行時だけ）

// team: "ally"（プレイヤーが動かす）・"guest"（自動で動く味方）・"enemy"
// 職業の値（CONFIG.KINDS）にキャラの倍率（ROSTER）を掛けて、このユニットの値にする
function spawnUnit(id, team, x, y, opts = {}) {
  const r = ROSTER[id], k = CONFIG.KINDS[r.kind], foe = team === "enemy";
  const lvId = r.mob ? Object.keys(ROSTER).find(i => ROSTER[i].hero) || id : id;   // 名無しの仲間はレベルを持たず、主人公と同じレベル
  const lv = foe ? 1 : levelData(lvId).lv, lm = levelMul(lv);   // 味方とゲストはレベルで強くなる（progression/level.js）
  const u = {
    id, team, name: r.name, kind: r.kind, face: r.face, colors: r.colors, art: r.art || null,
    skill: r.skill || k.skill || null,   // プレイヤーが使わせる技（caltrops: マキビシ・spin: 回転剣）。キャラ（ROSTER）が決めていればそれ、なければ職業（KINDS）
    mob: !!r.mob,   // 名無しの仲間（主人公たちが率いる同じ職業の者）。顔の列と結果の画面に出さない
    hero: !!r.hero, boss: !!r.boss, tag: opts.tag || null, scale: r.scale || 1, float: !!r.float,
    x, y, tx: x, ty: y, dest: { x, y }, step: null, path: [],
    maxHp: Math.round(k.hp * (r.hpMul || 1) * (foe ? CONFIG.ENEMY_HP_MUL : lm.hp)),
    atk: k.atk * (r.atkMul || 1) * (foe && k.attack !== "heal" ? CONFIG.ENEMY_ATK_MUL : lm.atk),
    lv, kills: 0, bossKills: 0, heals: 0, slain: [],   // このステージで倒した数・ボスを倒した数・治した回数・倒した敵の姿（結果の画面に出す）
    speed: k.speed * (r.speedMul || 1), cdMax: k.cd * (r.cdMul || 1), range: k.range * (r.rangeMul || 1), radius: (k.radius || 0) * (r.radiusMul || 1),
    cd: 0, cast: null, order: null, revenge: null, skillCd: 0, traps: CONFIG.TRAP_STOCK,
    spell: null,   // プレイヤーが指した魔法の落とす場所 { x, y }（届く所まで歩いてから詠唱する）
    healFor: null, // プレイヤーが指した、ヒーラーが治す味方（寄っていって優先して治す。ついて行く）   // skillCd: 技（マキビシ）を次に使えるまでの秒数
    mode: "idle",   // プレイヤーの味方のモード: move（指したマスへ歩く）・attack（狙う敵を追って攻撃）・idle（待機）
    facing: opts.facing || (foe ? { x: 0, y: 1 } : { x: 0, y: -1 }), fixedFacing: !!opts.facing,   // 面の初めは、いちばん近い相手のほうを向き直す（stages/stage.js の faceNearestFoe）
    flip: false, back: !foe, attackAnim: 0, hurtT: 0, invT: 0, dead: false, deadT: 0,
    swingT: 0, hurtPoseT: 0, walkT: 0, windup: false, spinT: 0,   // 絵のコマ（units/unit_view.js の unitPose）
    auto: team !== "ally", aggro: team !== "enemy" || !!opts.aggro || !!opts.hunt || !!r.hunt, hold: !!opts.hold,
    hunt: !!opts.hunt || !!r.hunt,   // 索敵の外からでも、最初から向かってくる
    sight: opts.sight || CONFIG.AGGRO_RANGE,   // この距離に相手が来たら動き出す（ステージの opts の sight で、持ち場を守る兵を狭くできる）
    thinkT: Math.random() * CONFIG.AI_THINK_SEC, aiTarget: null,
  };
  if (!foe && !r.mob) {   // 名前のある味方とゲストは、付けている装備の倍率を掛ける（items/items.js）
    const em = key => equipMul(id, key);
    u.maxHp = Math.round(u.maxHp * em("hp")); u.atk *= em("atk"); u.speed *= em("speed"); u.cdMax *= em("cd"); u.range *= em("range"); u.radius *= em("radius");
  }
  u.hp = u.maxHp;
  u.cd = Math.random() * u.cdMax;
  game.units.push(u);
  return u;
}

function kindOf(u) { return CONFIG.KINDS[u.kind]; }
function isMoving(u) { return !!u.step || u.path.length > 0; }
// 今の高さ（歩いている途中は 2 つのマスの間。段では跳ねる）
function unitHeightPx(u) {
  const map = game.map;
  if (!u.step) return tileAt(map, u.tx, u.ty).h * CONFIG.STEP_H;
  const s = u.step, k = s.t / s.dur;
  const h0 = tileAt(map, s.fx, s.fy).h, h1 = tileAt(map, s.nx, s.ny).h;
  return lerp(h0, h1, k) * CONFIG.STEP_H + (h0 !== h1 ? Math.sin(k * Math.PI) * CONFIG.STEP_HOP : 0);
}

// 移動を指す。行けなければ false。歩いている途中なら、今の 1 歩を終えてから新しい道に移る
function moveTo(u, x, y) {
  const fromX = u.step ? u.step.nx : u.tx, fromY = u.step ? u.step.ny : u.ty;
  const goal = freeTileNear(x, y, u);
  if (!goal) return false;
  const path = findPath(game.map, fromX, fromY, goal.x, goal.y);
  if (!path) return false;
  u.path = path; u.dest = goal;
  u.cast = null;   // 詠唱は取りやめ
  return true;
}
// 歩くのをやめる。止まるマスにほかの者がいれば、道の先の空いているマスまでは歩く
function stopMoving(u) {
  const here = u.step ? { x: u.step.nx, y: u.step.ny } : { x: u.tx, y: u.ty };
  if (!occupied(here.x, here.y, u)) { u.path = []; u.dest = here; return; }
  const i = u.path.findIndex(p => !occupied(p.x, p.y, u));
  if (i < 0) return;   // 空きがなければ、もとの行き先まで歩く
  u.path = u.path.slice(0, i + 1);
  u.dest = { x: u.path[i].x, y: u.path[i].y };
}

// ほかのユニットが立っている（向かっている）マスか。途中で足を止めて戦っている者は、今いるマスもふさぐ
function occupied(x, y, except) {
  return game.units.some(o => o !== except && !o.dead &&
    (Math.hypot(o.dest.x - x, o.dest.y - y) < CONFIG.UNIT_SPACING || (!o.step && Math.hypot(o.tx - x, o.ty - y) < CONFIG.UNIT_SPACING)));
}
// (x, y) から近い順に、通れて誰もいないマスを探す
function freeTileNear(x, y, self, maxR = CONFIG.FREE_SEARCH_R) {
  let best = null, bestD = Infinity;
  for (let dy = -maxR; dy <= maxR; dy++) for (let dx = -maxR; dx <= maxR; dx++) {
    const t = tileAt(game.map, x + dx, y + dy);
    if (!t || t.block || occupied(t.x, t.y, self)) continue;
    const d = Math.hypot(dx, dy) + Math.abs(t.h - (tileAt(game.map, x, y) || t).h) * 0.3;
    if (d < bestD) { bestD = d; best = t; }
  }
  return best && { x: best.x, y: best.y };
}

// 向きを変える。見た目は 4 方向（画面の右下・左下・右上・左上）
function faceToward(u, x, y) {
  const dx = x - u.x, dy = y - u.y, len = Math.hypot(dx, dy);
  if (len < 0.01) return;
  u.facing = { x: dx / len, y: dy / len };
  const sx = dx - dy, sy = dx + dy;   // 画面の上で右へ・下へ向かうか
  if (Math.abs(sx) > 0.01) u.flip = sx < 0;
  if (Math.abs(sy) > 0.01) u.back = sy < 0;
}

function updateUnit(u, dt) {
  if (u.dead) { u.deadT += dt; return; }
  u.hurtT = Math.max(0, u.hurtT - dt);
  u.invT = Math.max(0, u.invT - dt);   // 無敵の残り（広告で復活したあと）
  u.attackAnim = Math.max(0, u.attackAnim - dt);
  u.swingT = Math.max(0, u.swingT - dt);
  u.hurtPoseT = Math.max(0, u.hurtPoseT - dt);
  u.cd -= dt;
  u.skillCd = Math.max(0, u.skillCd - dt);
  u.spinT = Math.max(0, u.spinT - dt);
  u.orderT = Math.max(0, (u.orderT || 0) - dt);   // 指してからの残り（0 になると索敵範囲の敵へ向かう）
  u.thinkT -= dt;
  if (u.thinkT <= 0) { u.thinkT = CONFIG.AI_THINK_SEC; if (u.auto) think(u); else chase(u); }
  // 攻撃: 歩いている途中でも、射程に相手がいれば決まった間隔で攻撃する
  const heal = kindOf(u).attack === "heal";
  const target = u.cast || u.spell ? null : heal ? healTarget(u) : chooseTarget(u);
  if (u.cast) {
    u.cast.t -= dt;
    if (!u.step) faceToward(u, u.cast.x, u.cast.y);
    if (u.cast.t <= 0) { releaseMagic(u, u.cast); u.cast = null; u.cd = u.cdMax; }
  } else if (u.spell) {
    // 指した場所に届いたら止まり、攻撃の間隔が明けしだい詠唱する
    if (dist(u.x, u.y, u.spell.x, u.spell.y) <= rangeOf(u, u.spell)) {
      if (u.path.length) stopMoving(u);
      if (u.cd <= 0) { startCast(u, u.spell.x, u.spell.y); u.spell = null; u.mode = "idle"; }
    }
  } else if (target && u.cd <= 0) attack(u, target);
  u.windup = !!target && !u.cast && u.cd > 0 && u.cd < CONFIG.ANIM_WINDUP_SEC;   // もうすぐ攻撃する（構えのコマ）
  // 歩く。戦っている間（射程に相手がいる・詠唱中）は COMBAT_MOVE_MUL まで遅くなる
  const fighting = !!target || !!u.cast;
  if (!u.step && u.path.length) {
    const n = u.path[0];
    if (!canStep(game.map, u.tx, u.ty, n.x, n.y)) stopMoving(u);
    else {
      u.path.shift();
      u.step = { fx: u.tx, fy: u.ty, nx: n.x, ny: n.y, t: 0, dur: stepCost(game.map, u.tx, u.ty, n.x, n.y) / (u.speed * CONFIG.MOVE_SPEED_MUL) };
      if (!fighting) faceToward(u, n.x, n.y);
    }
  }
  if (u.step) {
    const s = u.step;
    u.walkT += dt;
    s.t = Math.min(s.dur, s.t + dt * (fighting ? CONFIG.COMBAT_MOVE_MUL : 1) * trapSlowMul(u));   // 敵のマキビシの上は遅い
    u.x = lerp(s.fx, s.nx, s.t / s.dur); u.y = lerp(s.fy, s.ny, s.t / s.dur);
    if (s.t >= s.dur) { u.tx = s.nx; u.ty = s.ny; u.x = u.tx; u.y = u.ty; u.step = null; }
  }
  if (u.mode === "move" && !isMoving(u)) u.mode = "idle";   // 指された場所に着いたら待機
}

// プレイヤーの味方のモード（ヒーラーは持たない。射程の仲間を治すだけ）
//   move: 指したマスへ歩く。射程に敵が入っても歩き続ける（歩きながら攻撃はする）。着いたら idle
//   idle: その場で待つ。射程に敵が入ったら attack
//   attack: 狙う敵（order）を、射程に入るまで追って攻撃する。倒したら、射程にほかの敵がいればそれを狙い、いなければ idle
//   heal: ヒーラーが指した味方に寄って、優先して治す（ヒーラーのモードはこれと move・idle だけ）
//   spell: 指した場所へ魔法を落とす（届く所まで歩き、詠唱する。終わったら idle）。攻撃を受けても変わらない
//   攻撃を受けたら attack になる（damage()、units/combat.js）
function chase(u) {
  // ヒーラー: 指した味方がいれば、届く所まで寄る（相手が動けばついて行く）
  if (kindOf(u).attack === "heal") {
    const f = u.healFor;
    if (f && f.dead) { u.healFor = null; u.mode = "idle"; return; }
    if (f && !isMoving(u) && !inRange(u, f)) approachTarget(u, f);
    return;
  }
  // 指した魔法: 届かなければ、届く最初のマスまで歩く
  if (u.spell) { if (!isMoving(u) && dist(u.x, u.y, u.spell.x, u.spell.y) > rangeOf(u, u.spell)) approachTarget(u, u.spell); return; }
  // 移動モード: 歩いている間は敵を追わない。ただ、指してから ORDER_HOLD_SEC 秒たって索敵範囲に敵がいれば、そちらへ切り替える
  if (u.mode === "move") {
    if (isMoving(u)) {
      const s = u.orderT > 0 ? null : sightTarget(u);
      if (!s) return;
      stopMoving(u); u.order = s;
    } else u.mode = "idle";
  }
  let t = u.order;
  if (t && (t.dead || !isFoe(u, t))) t = u.order = null;
  if (!t) {
    t = chooseTarget(u) || (u.orderT > 0 ? null : sightTarget(u));   // 射程の中の敵 → 索敵範囲の中の敵
    if (!t) { u.mode = "idle"; return; }
    u.order = t;
  }
  u.mode = "attack";
  if (inRange(u, t)) { if (u.path.length) stopMoving(u); return; }
  approachTarget(u, t);
}

// 索敵範囲（SIGHT_RANGE。射程 + 2 より狭くはしない）の中でいちばん近い敵。いなければ null
function sightRange(u) { return Math.max(CONFIG.SIGHT_RANGE, u.range + 2); }
function sightTarget(u) {
  let best = null, bestD = sightRange(u);
  for (const o of game.units) {
    if (o.dead || !isFoe(u, o)) continue;
    const d = dist(u.x, u.y, o.x, o.y);
    if (d <= bestD) { bestD = d; best = o; }
  }
  return best;
}

// 狙う相手: 指された敵 → 攻撃してきた敵 → 自動で選んだ敵 の順に、射程にいればその敵。いなければ射程の中でいちばん近い敵
function chooseTarget(u) {
  for (const key of ["order", "revenge", "aiTarget"]) {
    const o = u[key];
    if (o && (o.dead || !isFoe(u, o))) u[key] = null;
    else if (o && inRange(u, o)) return o;
  }
  let best = null, bestD = Infinity;
  for (const o of game.units) {
    if (o.dead || !isFoe(u, o) || !inRange(u, o)) continue;
    const d = dist(u.x, u.y, o.x, o.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

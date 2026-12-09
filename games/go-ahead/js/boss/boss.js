"use strict";

// ===== ボス（Godot では boss.tscn。行動は 4 種類。どれも予兆が見える） =====
// 使うもの: CONFIG・game と scene（state.js）・player・spawnEnemy と spawnEnemyShot（enemies/）・effects/・project など（world/projection.js）・juice・addScore（progression/score.js）
// ステージの boss.actions が無いボスは、この 4 つを使う
const BOSS_ACTIONS = ["slam", "sweep", "barrage", "charge"];
const boss = {
  active: false, dead: false, def: null, x: 0, z: 0, radius: CONFIG.BOSS_RADIUS,
  hp: 0, maxHp: 0, state: "", t: 0, flash: 0, action: "", last: "", tx: 0, side: 1,
  summonT: 0, chargeBack: false, chargeHit: false, aura: [], lanes: [], gapX: 0, alpha: 1,
  timeline: [], actLen: 0, pillars: [], burns: [], combs: [],
  reset() { this.active = false; this.dead = false; },
  start(def) {
    Object.assign(this, {
      active: true, dead: false, def, hp: def.hp, maxHp: def.hp, x: 0,
      z: game.z + CONFIG.BOSS_DZ + CONFIG.BOSS_ENTER_DIST, state: "enter", t: 0, flash: 0, last: "",
      summonT: CONFIG.BOSS_SUMMON_SEC, alpha: 1,
      aura: def.aura ? Array.from({ length: auraCount(def.aura) }, () => newAuraDot(def.aura, true)) : [],
      timeline: [], pillars: [], burns: [],
    });
  },
  targetable() { return this.active && !this.dead && this.state !== "enter"; },
  homeZ() { return game.z + CONFIG.BOSS_DZ; },
  update(dt) {
    if (!this.active || this.dead) return;
    const tempo = this.def.tempo;
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    this.updateAura(dt);
    if (this.state === "enter") {
      this.z = approach(this.z, this.homeZ(), CONFIG.BOSS_ENTER_SPEED * dt);
      if (this.z === this.homeZ()) {
        this.state = "idle"; this.t = 0;
        juice.shake(CONFIG.SHAKE_BIG); juice.play("boss_land");
      }
      return;
    }
    this.summonT -= dt;
    if (this.summonT <= 0) { this.summonT = CONFIG.BOSS_SUMMON_SEC / tempo; this.summon(); }
    if (this.state === "idle") {
      this.x = approach(this.x, player.x * 0.5, CONFIG.BOSS_MOVE_SPEED * dt);
      if (this.t >= CONFIG.BOSS_IDLE_SEC / tempo) this.begin();
    } else if (this.state === "tele") {
      if (this.action === "charge") this.x = approach(this.x, this.tx, CONFIG.BOSS_CHARGE_AIM_SPEED * dt);
      if (this.action === "dive") this.tx = approach(this.tx, clamp(player.x, -CONFIG.PLAYER_X_LIMIT, CONFIG.PLAYER_X_LIMIT), CONFIG.BOSS_DIVE_TRACK * dt);   // 潜っている間、筋が主人公を追う
      if (this.t >= CONFIG.BOSS_TELEGRAPH_SEC / tempo) this.execute();
    } else if (this.state === "act") {
      // 予定（timeline）の時間が来たものから実行する。火柱・隕石・2 連の火の玉のように時間差のある行動に使う
      while (this.timeline.length && this.t >= this.timeline[0].t) this.timeline.shift().fn();
      this.updateBurns(dt);
      if (this.action === "charge") this.updateCharge(dt);
      else if (this.t >= this.actLen && !this.timeline.length) { this.state = "idle"; this.t = 0; }
    }
  },
  // 予兆を出し始める（同じ行動は続けない）
  begin() {
    const all = this.def.actions || BOSS_ACTIONS;
    const options = all.length > 1 ? all.filter(a => a !== this.last) : all;
    this.action = options[randInt(0, options.length - 1)];
    this.last = this.action;
    this.state = "tele"; this.t = 0;
    this.tx = clamp(player.x, -CONFIG.PLAYER_X_LIMIT, CONFIG.PLAYER_X_LIMIT);
    this.side = player.x >= 0 ? 1 : -1;
    if (this.action === "rain") {   // 主人公の筋と、離れたもう 1 筋に降らせる
      const lim = CONFIG.PLAYER_X_LIMIT, other = this.tx > 0 ? rand(-lim, this.tx - CONFIG.BOSS_RAIN_SAFE) : rand(this.tx + CONFIG.BOSS_RAIN_SAFE, lim);
      this.lanes = [this.tx, clamp(other, -lim, lim)];
    } else if (this.action === "tide") {   // 大波のすき間は、揺れても道からはみ出さない所に
      const lim = CONFIG.PLAYER_X_LIMIT - CONFIG.BOSS_TIDE_SWAY;
      this.gapX = rand(-lim, lim);
    } else if (this.action === "comb") {   // すき間の壁: BOSS_COMB_PERIOD おきにすき間。2 枚目はすき間を半分ずらす
      const lim = CONFIG.PLAYER_X_LIMIT, P = CONFIG.BOSS_COMB_PERIOD, o = rand(-lim, -lim + P);
      this.combs = [0, 1].map(w => {
        const gaps = [];
        for (let c = o + w * P / 2 - P; c <= lim; c += P) if (c >= -lim) gaps.push(c);
        return { gaps, done: false };
      });
    } else if (this.action === "pillars") {   // 道を BOSS_PILLAR_LANES 本の筋に分け、1 本おきに 2 回に分けて火柱を立てる
      const n = CONFIG.BOSS_PILLAR_LANES, lim = CONFIG.PLAYER_X_LIMIT, first = randInt(0, 1);
      this.pillars = [];
      for (let i = 0; i < n; i++) this.pillars.push({ x: -lim + (2 * lim) * i / (n - 1), wave: (i + first) % 2, done: false });
    } else if (this.action === "wall") {   // すき間は主人公と反対の側に空ける（動かないとよけられない）
      const lim = CONFIG.PLAYER_X_LIMIT;
      this.gapX = this.side > 0 ? rand(-lim, -lim * 0.3) : rand(lim * 0.3, lim);
    }
    juice.play("boss_telegraph");
  },
  execute() {
    this.state = "act"; this.t = 0; this.actLen = CONFIG.BOSS_ACT_SEC; this.timeline = [];
    const atk = this.def.atk, near = game.z - 0.6;
    if (this.action === "slam") {          // 振り下ろし: 狙った筋に衝撃
      if (!player.airborne() && Math.abs(player.x - this.tx) < CONFIG.BOSS_SLAM_HALF + CONFIG.PLAYER_RADIUS) player.hurt(atk);   // ジャンプで飛び越せる
      game.effects.push(makeGroundFlash(this.tx - CONFIG.BOSS_SLAM_HALF, this.tx + CONFIG.BOSS_SLAM_HALF, near, this.z, "2"));
      game.effects.push(makeRing(this.tx, game.z + 1, 0.8, "3"));
      juice.shake(CONFIG.SHAKE_BIG); juice.play("boss_slam");
    } else if (this.action === "sweep") {  // 横なぎ: 道の半分をなぎ払う
      if (!player.airborne() && player.x * this.side > -CONFIG.BOSS_SWEEP_MARGIN) player.hurt(atk);   // ジャンプで飛び越せる
      const [a, b] = this.sweepRange();
      game.effects.push(makeGroundFlash(a, b, near, this.z, "1"));
      juice.shake(CONFIG.SHAKE_BIG); juice.play("boss_sweep");
    } else if (this.action === "barrage") { // 火の玉を扇形に撃つ
      const n = CONFIG.BOSS_ORB_COUNT, base = Math.atan2(player.x - this.x, this.z - game.z);
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - 0.5) * CONFIG.BOSS_ORB_SPREAD;
        spawnEnemyShot("orb", this.x, this.z - 0.5, 0.6, Math.sin(a) * CONFIG.BOSS_ORB_SPEED, -Math.cos(a) * CONFIG.BOSS_ORB_SPEED, Math.round(atk * 0.6));
      }
      juice.play("boss_barrage");
    } else if (this.action === "scatter") { // 揺れる粒: 色の粒を扇形に撃つ。左右に揺れながら来る（ジャンプで飛び越せる）
      const n = CONFIG.BOSS_SHARD_COUNT, base = Math.atan2(player.x - this.x, this.z - game.z), sp = CONFIG.BOSS_SHARD_SPEED;
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - 0.5) * CONFIG.BOSS_SHARD_SPREAD;
        spawnEnemyShot("pixel", this.x, this.z - 0.5, 0.5, Math.sin(a) * sp, -Math.cos(a) * sp, Math.round(atk * 0.5),
          { color: this.shotColor(), wave: { amp: CONFIG.BOSS_SHARD_WAVE, freq: CONFIG.BOSS_SHARD_WAVE_FREQ } });
      }
      juice.play("boss_scatter");
    } else if (this.action === "rain") {    // 粒の雨: 光った筋に上から降る（ジャンプでは避けられない）
      for (const lx of this.lanes) for (let i = 0; i < CONFIG.BOSS_RAIN_DROPS; i++) {
        spawnEnemyShot("pixel", lx + rand(-0.12, 0.12), game.z + rand(-0.1, 0.4), CONFIG.BOSS_RAIN_HEIGHT * (1 + i * 0.25), 0, 0,
          Math.round(atk * 0.7), { color: this.shotColor(), vh: -CONFIG.BOSS_RAIN_FALL_SPEED });
      }
      this.actLen = CONFIG.BOSS_RAIN_ACT_SEC;
      juice.play("boss_rain");
    } else if (this.action === "wall") {    // 粒の壁: 道いっぱいに迫る。すき間に入ってよける（ジャンプでは越せない）
      this.spawnWall([this.gapX], CONFIG.BOSS_WALL_GAP, atk);
      juice.shake(CONFIG.SHAKE_POWER); juice.play("boss_wall");
    } else if (this.action === "comb") {    // すき間の壁: すき間がいくつもある壁を 2 枚。2 枚目はすき間が互い違い（ジャンプでは越せない）
      this.combs.forEach((cb, w) => this.timeline.push({ t: w * CONFIG.BOSS_COMB_DELAY, fn: () => {
        cb.done = true;
        this.spawnWall(cb.gaps, CONFIG.BOSS_COMB_GAP, atk);
        juice.shake(CONFIG.SHAKE_POWER); juice.play("boss_wall");
      } }));
    } else if (this.action === "bubbles") { // 泡: 大きな泡が、大きく揺れながらゆっくり来る（ジャンプで飛び越せる）
      const n = CONFIG.BOSS_BUBBLE_COUNT, base = Math.atan2(player.x - this.x, this.z - game.z), sp = CONFIG.BOSS_BUBBLE_SPEED;
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - 0.5) * CONFIG.BOSS_BUBBLE_SPREAD;
        spawnEnemyShot("bubble", this.x, this.z - 0.5, 0.45, Math.sin(a) * sp, -Math.cos(a) * sp, Math.round(atk * 0.5),
          { color: this.shotColor(), wave: { amp: CONFIG.BOSS_BUBBLE_WAVE, freq: CONFIG.BOSS_BUBBLE_WAVE_FREQ } });
      }
      juice.play("boss_bubbles");
    } else if (this.action === "tide") {    // 大波: すき間のある壁が、すき間ごと左右に揺れながら迫る（ジャンプでは越せない）
      this.spawnWall([this.gapX], CONFIG.BOSS_TIDE_GAP, atk, { wave: { amp: CONFIG.BOSS_TIDE_SWAY, freq: CONFIG.BOSS_TIDE_SWAY_FREQ }, phase: 0 });
      juice.shake(CONFIG.SHAKE_POWER); juice.play("boss_tide");
    } else if (this.action === "dive") {    // 潜って噛みつく: 光った筋（主人公を追っていた）の下から飛び出す（ジャンプでは避けられない）
      this.timeline.push({ t: CONFIG.BOSS_DIVE_DELAY, fn: () => {
        this.burns.push({ x: this.tx, t: CONFIG.BOSS_DIVE_BURN, half: CONFIG.BOSS_DIVE_HALF });
        game.effects.push(makeFirePillar(this.tx, CONFIG.BOSS_DIVE_HALF, game.z + 0.4, CONFIG.BOSS_DIVE_BURN, ["8", "6", "b"]));
        juice.shake(CONFIG.SHAKE_BIG * 0.6); juice.play("boss_dive");
      } });
      this.actLen = CONFIG.BOSS_DIVE_DELAY + CONFIG.BOSS_DIVE_BURN;
    } else if (this.action === "stars") {   // 流れ星: 道のばらばらな所へ星が続けて降る。1 つ目は主人公の所（影を見て動く）
      const lim = CONFIG.PLAYER_X_LIMIT;
      for (let i = 0; i < CONFIG.BOSS_STAR_COUNT; i++) {
        this.timeline.push({ t: i * CONFIG.BOSS_STAR_INTERVAL, fn: () => {
          spawnEnemyShot("meteor", i === 0 ? player.x : rand(-lim, lim), game.z + 0.1, CONFIG.BOSS_METEOR_HEIGHT, 0, 0, Math.round(atk * 0.6),
            { vh: -CONFIG.BOSS_STAR_FALL_SPEED, radius: CONFIG.BOSS_STAR_RADIUS, h0: CONFIG.BOSS_METEOR_HEIGHT, color: "2", colors: ["2", "1", "1"] });
          juice.play("boss_star");
        } });
      }
      this.actLen = (CONFIG.BOSS_STAR_COUNT - 1) * CONFIG.BOSS_STAR_INTERVAL + CONFIG.BOSS_METEOR_HEIGHT / CONFIG.BOSS_STAR_FALL_SPEED;
    } else if (this.action === "blink") {   // 消えて現れる: 反対側へ移り、追ってくる粒を撃つ（ジャンプで飛び越せる）
      const p0 = project(this.x, this.z, 1.2);
      if (p0) juice.burst(p0.x, p0.y, col(this.shotColor()), 16);
      this.x = this.x >= 0 ? -CONFIG.BOSS_BLINK_X : CONFIG.BOSS_BLINK_X;
      const p1 = project(this.x, this.z, 1.2);
      if (p1) juice.burst(p1.x, p1.y, col(this.shotColor()), 16);
      for (let i = 0; i < CONFIG.BOSS_HOMING_COUNT; i++) {
        const a = (i / Math.max(1, CONFIG.BOSS_HOMING_COUNT - 1) - 0.5) * 1.2, sp = CONFIG.BOSS_HOMING_SPEED;
        spawnEnemyShot("pixel", this.x, this.z - 0.5, 0.5, Math.sin(a) * sp, -Math.cos(a) * sp, Math.round(atk * 0.6),
          { color: this.shotColor(), turn: CONFIG.BOSS_HOMING_TURN });
      }
      juice.play("boss_blink");
    } else if (this.action === "pillars") { // 火柱: 先の組 → BOSS_PILLAR_GAP 秒後に残りの組（ジャンプでは避けられない）
      for (const w of [0, 1]) this.timeline.push({ t: w * CONFIG.BOSS_PILLAR_GAP, fn: () => this.eruptPillars(w) });
      this.actLen = CONFIG.BOSS_PILLAR_GAP + CONFIG.BOSS_PILLAR_BURN;
    } else if (this.action === "firewave") { // 炎の波: 道いっぱいの低い炎（ジャンプで飛び越す）
      const r = CONFIG.ROAD_HALF_WIDTH, fire = ["4", "3", "2"];
      for (let x = -r; x <= r; x += CONFIG.BOSS_FIREWAVE_STEP) {
        spawnEnemyShot("pixel", x, this.z - 0.5, 0.12, 0, -CONFIG.BOSS_FIREWAVE_SPEED, Math.round(atk * 0.6), { color: fire[randInt(0, 2)] });
      }
      juice.shake(CONFIG.SHAKE_POWER); juice.play("boss_firewave");
    } else if (this.action === "meteor") {  // 隕石: そのとき主人公がいる所へ、続けて落とす（動き続けてよける）
      for (let i = 0; i < CONFIG.BOSS_METEOR_COUNT; i++) {
        this.timeline.push({ t: i * CONFIG.BOSS_METEOR_INTERVAL, fn: () => {
          spawnEnemyShot("meteor", player.x, game.z + 0.1, CONFIG.BOSS_METEOR_HEIGHT, 0, 0, Math.round(atk * 0.8),
            { vh: -CONFIG.BOSS_METEOR_FALL_SPEED, radius: CONFIG.BOSS_METEOR_RADIUS, h0: CONFIG.BOSS_METEOR_HEIGHT, color: "3" });
          juice.play("boss_meteor");
        } });
      }
      this.actLen = (CONFIG.BOSS_METEOR_COUNT - 1) * CONFIG.BOSS_METEOR_INTERVAL + CONFIG.BOSS_METEOR_HEIGHT / CONFIG.BOSS_METEOR_FALL_SPEED;
    } else if (this.action === "volley") {  // 2 連の火の玉: 主人公を狙った扇を、間を空けて 2 回（2 回目は、そのとき主人公がいる所を狙う）
      for (const w of [0, 1]) this.timeline.push({ t: w * CONFIG.BOSS_VOLLEY_DELAY, fn: () => {
        const n = CONFIG.BOSS_VOLLEY_COUNT, base = Math.atan2(player.x - this.x, this.z - game.z), sp = CONFIG.BOSS_VOLLEY_SPEED;
        for (let i = 0; i < n; i++) {
          const a = base + (i / (n - 1) - 0.5) * CONFIG.BOSS_VOLLEY_SPREAD;
          spawnEnemyShot("orb", this.x, this.z - 0.5, 0.6, Math.sin(a) * sp, -Math.cos(a) * sp, Math.round(atk * 0.5));
        }
        juice.play("boss_barrage");
      } });
    } else {                                // 突進: 自分の筋をまっすぐ突っ込んでくる
      this.chargeBack = false; this.chargeHit = false;
      juice.play("boss_charge");
    }
  },
  // 火柱を立てる。立っている間（BOSS_PILLAR_BURN）その筋にいると当たる（burns は潜って噛みつくでも使う）
  eruptPillars(wave) {
    for (const p of this.pillars) {
      if (p.wave !== wave) continue;
      p.done = true;
      this.burns.push({ x: p.x, t: CONFIG.BOSS_PILLAR_BURN, half: CONFIG.BOSS_PILLAR_HALF });
      game.effects.push(makeFirePillar(p.x, CONFIG.BOSS_PILLAR_HALF, game.z + 0.4, CONFIG.BOSS_PILLAR_BURN));
    }
    juice.shake(CONFIG.SHAKE_BIG * 0.6); juice.play("boss_pillar");
  },
  updateBurns(dt) {
    for (const b of this.burns) {
      b.t -= dt;
      if (Math.abs(player.x - b.x) < b.half + CONFIG.PLAYER_RADIUS * 0.5) player.hurt(this.def.atk);
    }
    this.burns = this.burns.filter(b => b.t > 0);
  },
  // 撃つ粒の色: まとう粒（aura）の色から選ぶ
  shotColor() {
    const c = this.def.aura ? this.def.aura.colors : ["1"];
    return c[randInt(0, c.length - 1)];
  },
  // 道いっぱいのモザイクの壁を出す。gaps の各位置に、幅 gap のすき間を空ける
  spawnWall(gaps, gap, atk, extra = {}) {
    const r = CONFIG.ROAD_HALF_WIDTH + (extra.wave ? extra.wave.amp : 0);   // 揺れる壁は、揺れても道の端にすき間ができないよう広く
    for (let x = -r; x <= r; x += CONFIG.BOSS_WALL_STEP) {
      if (gaps.some(g => Math.abs(x - g) < gap / 2)) continue;
      spawnEnemyShot("pixel", x, this.z - 0.5, 0.2, 0, -CONFIG.BOSS_WALL_SPEED, Math.round(atk * 0.6), { tall: true, colors: this.mosaicColumn(CONFIG.BOSS_WALL_HEIGHT), ...extra });
    }
  },
  // 壁の 1 列ぶんの色（下から上へ）。モザイクに見えるよう、上下に隣り合う粒は同じ色にしない
  mosaicColumn(n) {
    const pal = [...new Set(this.def.aura ? this.def.aura.colors : ["1", "d"])], out = [];
    for (let i = 0; i < n; i++) {
      const choices = pal.length > 1 ? pal.filter(c => c !== out[i - 1]) : pal;
      out.push(choices[randInt(0, choices.length - 1)]);
    }
    return out;
  },
  sweepRange() {
    const m = CONFIG.BOSS_SWEEP_MARGIN, r = CONFIG.ROAD_HALF_WIDTH;
    return this.side > 0 ? [-m, r] : [-r, m];
  },
  updateCharge(dt) {
    const stopZ = game.z + CONFIG.BOSS_CHARGE_STOP_DZ;
    if (!this.chargeBack) {
      this.z = approach(this.z, stopZ, CONFIG.BOSS_CHARGE_SPEED * dt);
      if (!this.chargeHit && this.z - stopZ < 0.8 && Math.abs(this.x - player.x) < CONFIG.BOSS_CHARGE_HALF + CONFIG.PLAYER_RADIUS) {
        this.chargeHit = true; player.hurt(this.def.atk);
      }
      if (this.z === stopZ) { this.chargeBack = true; juice.shake(); }
    } else {
      this.z = approach(this.z, this.homeZ(), CONFIG.BOSS_CHARGE_SPEED * 0.4 * dt);
      if (this.z === this.homeZ()) { this.state = "idle"; this.t = 0; }
    }
  },
  summon() {
    for (let i = 0; i < CONFIG.BOSS_SUMMON_COUNT; i++) {
      const kind = pickWeighted(game.stage.enemies);
      spawnEnemy(kind, clamp(this.x + rand(-1, 1), -CONFIG.ENEMY_X_SPREAD, CONFIG.ENEMY_X_SPREAD), this.z - 0.5 - i * 0.6, CONFIG.BOSS_MINION_SPEED);
    }
  },
  damage(amount, weapon) {
    if (!this.targetable()) return;
    const weak = weapon === this.def.weak;
    const dmg = amount * (weak ? CONFIG.WEAK_MUL : 1);
    this.hp -= dmg; this.flash = 0.06;
    const p = project(this.x + rand(-0.3, 0.3), this.z, 1.2);
    if (p) juice.popup(p.x, p.y, Math.round(dmg) + (weak ? "!" : ""), weak ? "2" : "1");
    juice.play("boss_hit");
    if (this.hp <= 0) this.defeat();
  },
  defeat() {
    this.dead = true; this.hp = 0;
    game.clearT = CONFIG.CLEAR_DELAY;
    addScore(CONFIG.SCORE_BOSS);
    game.pendingLevelUps = 0;
    for (const e of game.enemies) e.kill(false);
    game.enemyShots = [];
    juice.hitstop(CONFIG.BOSS_DOWN_HITSTOP); juice.shake(CONFIG.SHAKE_BIG * 1.5); juice.flash("1");
    const p = project(this.x, this.z, 0.8);
    if (p) for (const c of ["2", "3", "4", this.def.tint]) juice.burst(p.x, p.y, col(c), 20);
    juice.play("boss_down");
  },
  // まとう粒: 色の粒（ふつう）はちらついて置き直す。style "rise"（炎の粉・泡）は下から上へ立ちのぼり、上で消えて下から出直す
  updateAura(dt) {
    const a = this.def.aura; if (!a) return;
    for (let i = 0; i < this.aura.length; i++) {
      const d = this.aura[i];
      if (a.style === "rise") { d.fy += CONFIG.BOSS_RISE_SPEED * d.sp * dt; if (d.fy >= 1) this.aura[i] = newAuraDot(a, false); }
      else if (Math.random() < CONFIG.BOSS_AURA_FLICKER * dt) this.aura[i] = newAuraDot(a, true);
    }
  },
  // まとう粒を、絵の後ろに描く。1 粒 1 ドットの大きさで、ドットの升目にそろえて置く
  drawAura(ctx, sprite, x, lift, tele) {
    if (!this.aura.length) return;
    const p = project(x, this.z, lift); if (!p) return;
    const dot = p.s * CONFIG.SPRITE_M_PER_PX * CONFIG.BOSS_SCALE;
    const rows = SPRITES[sprite], rx = rows[0].length / 2, ry = rows.length / 2;
    const grow = tele ? CONFIG.BOSS_AURA_TELE_GROW : 1;
    const cy = p.y - ry * dot;
    const rise = this.def.aura.style === "rise";
    for (const d of this.aura) {
      let gx, gy;
      if (rise) {   // 絵の下の端から、頭の上 BOSS_AURA_REACH ドットまで。上ほど細く
        gx = Math.round(d.fx * (rx + 2) * grow * (1 - 0.5 * d.fy));
        gy = Math.round(ry - d.fy * (2 * ry + CONFIG.BOSS_AURA_REACH * grow));
      } else {
        gx = Math.round(Math.cos(d.a) * (rx * 0.8 + d.d * grow));
        gy = Math.round(Math.sin(d.a) * (ry * 0.8 + d.d * grow));
      }
      ctx.fillStyle = col(d.c);
      ctx.fillRect(p.x + gx * dot - dot / 2, cy + gy * dot - dot / 2, dot, dot);
    }
  },
  drawWarnings(ctx) {
    if (!this.active || this.dead) return;
    const raining = this.state === "act" && ["rain", "pillars", "comb", "dive"].includes(this.action);   // 粒の雨・火柱は、終わるまで筋を光らせておく
    if (this.state !== "tele" && !raining) return;
    const k = raining ? 1 : this.t / (CONFIG.BOSS_TELEGRAPH_SEC / this.def.tempo);
    const alpha = (0.2 + 0.4 * k) * (0.6 + 0.4 * Math.sin(this.t * 30));
    const near = game.z - 0.6;
    if (this.action === "slam") {
      fillGroundQuad(ctx, this.tx - CONFIG.BOSS_SLAM_HALF, this.tx + CONFIG.BOSS_SLAM_HALF, near, this.z, "4", alpha);
    } else if (this.action === "sweep") {
      const [a, b] = this.sweepRange();
      fillGroundQuad(ctx, a, b, near, this.z, "4", alpha);
    } else if (this.action === "charge") {
      fillGroundQuad(ctx, this.x - CONFIG.BOSS_CHARGE_HALF, this.x + CONFIG.BOSS_CHARGE_HALF, near, this.z, "4", alpha);
    } else if (this.action === "rain") {   // 降る筋が赤く光る
      for (const lx of this.lanes) fillGroundQuad(ctx, lx - CONFIG.BOSS_RAIN_HALF, lx + CONFIG.BOSS_RAIN_HALF, near, game.z + 1.5, "4", alpha);
    } else if (this.action === "pillars") {   // 先に立つ組は赤く、あとの組は橙で薄く光る
      for (const p of this.pillars) {
        if (p.done) continue;
        fillGroundQuad(ctx, p.x - CONFIG.BOSS_PILLAR_HALF, p.x + CONFIG.BOSS_PILLAR_HALF, near, game.z + 2, p.wave === 0 ? "4" : "3", p.wave === 0 || this.state === "act" ? alpha : alpha * 0.4);
      }
    } else if (this.action === "firewave") {   // 足元に炎がたまる
      fillGroundQuad(ctx, -CONFIG.ROAD_HALF_WIDTH, CONFIG.ROAD_HALF_WIDTH, this.z - 1.5, this.z, "3", alpha);
    } else if (this.action === "tide") {   // 大波のすき間が緑に光る
      fillGroundQuad(ctx, this.gapX - CONFIG.BOSS_TIDE_GAP / 2, this.gapX + CONFIG.BOSS_TIDE_GAP / 2, near, this.z, "5", alpha);
    } else if (this.action === "dive") {   // 飛び出す筋が赤く光る（予兆の間は主人公を追う）。飛び出したら消す
      if (this.state === "tele" || this.t < CONFIG.BOSS_DIVE_DELAY) fillGroundQuad(ctx, this.tx - CONFIG.BOSS_DIVE_HALF, this.tx + CONFIG.BOSS_DIVE_HALF, near, game.z + 1.5, "4", alpha);
    } else if (this.action === "comb") {   // 次に来る壁のすき間だけが緑に光る（1 枚目が出たら 2 枚目のすき間）
      const next = this.combs.find(cb => !cb.done);
      if (next) for (const g of next.gaps) fillGroundQuad(ctx, g - CONFIG.BOSS_COMB_GAP / 2, g + CONFIG.BOSS_COMB_GAP / 2, near, this.z, "5", alpha);
    } else if (this.action === "wall") {   // すき間が緑に光る
      fillGroundQuad(ctx, this.gapX - CONFIG.BOSS_WALL_GAP / 2, this.gapX + CONFIG.BOSS_WALL_GAP / 2, near, this.z, "5", alpha);
    }
  },
  draw(ctx) {
    if (!this.active) return;
    if (this.dead && Math.floor(game.clearT * 12) % 2) return;
    const tele = this.state === "tele";
    const jitter = tele ? rand(-0.04, 0.04) : 0;
    // 振りかぶり: 予兆の間は少し持ち上がる
    const lift = tele && ["slam", "sweep", "charge", "firewave"].includes(this.action) ? 0.25 * Math.min(1, this.t * 3) : 0;
    // 消えて現れる: 予兆の間、ちらつきながら薄くなる
    if (this.action === "dive" && (tele || (this.state === "act" && this.t < CONFIG.BOSS_DIVE_DELAY))) {   // 潜る: 予兆の間に沈んで消え、飛び出すまで見えない
      ctx.globalAlpha = tele ? 1 - Math.min(1, this.t / (CONFIG.BOSS_TELEGRAPH_SEC / this.def.tempo)) : 0;
    }
    if (tele && this.action === "blink") ctx.globalAlpha = Math.random() < 0.3 ? 0 : 1 - 0.7 * Math.min(1, this.t / (CONFIG.BOSS_TELEGRAPH_SEC / this.def.tempo));
    drawShadow(ctx, this.x, this.z, this.radius);
    const sprite = this.def.sprite || "boss";   // 決まった絵が無いボスは、共通の絵の '4' をステージの色に塗る
    if (this.flash <= 0 && !this.dead) this.drawAura(ctx, sprite, this.x + jitter, lift, tele);
    const r = drawWorldSprite(ctx, sprite, this.x + jitter, this.z, lift,
      { scale: CONFIG.BOSS_SCALE, swap: this.flash > 0 ? "white" : (this.def.sprite ? null : { "4": this.def.tint }) });
    ctx.globalAlpha = 1;
    if (tele && this.action === "barrage" && r) {   // 火の玉をためる光
      const p = project(this.x, this.z, 1.0);
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.t * 25);
      ctx.fillStyle = col("3");
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.25 * p.s * Math.min(1, this.t * 2), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  },
};
// まとう粒を 1 つ作る。色は aura.colors から選ぶ
// ふつう: 縁の近くほど多い（d は影の縁からの距離、ドット）/ 立ちのぼる: 左右 fx（-1〜1、外ほど多い）、高さ fy（0 = 下、1 = 上。anywhere なら途中から）
function newAuraDot(aura, anywhere) {
  const c = aura.colors[randInt(0, aura.colors.length - 1)];
  if (aura.style === "rise") {
    const side = Math.random() < 0.5 ? -1 : 1;
    return { fx: side * Math.pow(Math.random(), 0.5), fy: anywhere ? Math.random() : 0, sp: rand(0.6, 1.4), c };
  }
  return { a: rand(0, Math.PI * 2), d: CONFIG.BOSS_AURA_REACH * Math.pow(Math.random(), 2), c };
}
function auraCount(aura) { return aura.style === "rise" ? CONFIG.BOSS_RISE_COUNT : CONFIG.BOSS_AURA_COUNT; }
function startBoss() {
  game.phase = "boss";
  for (const e of game.enemies) e.kill(false);
  game.enemyShots = [];
  game.hazards = [];
  boss.start(game.stage.boss);
  game.banner = { text: "BOSS", sub: loc(game.stage.boss, "name"), t: CONFIG.BANNER_SEC };
  juice.play("boss_start");
}

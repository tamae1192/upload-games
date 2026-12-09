"use strict";

// ===== 主人公（Godot では player.tscn） =====
// 使うもの: CONFIG・game と scene（state.js）・input・juice・project など（world/projection.js）
const player = {
  x: 0, vx: 0, h: 0, vh: 0, jumpBuf: 0, hp: 0, maxHp: 0, inv: 0, t: 0,
  reset() {
    this.x = 0; this.vx = 0; this.h = 0; this.vh = 0; this.jumpBuf = 0;
    this.maxHp = CONFIG.PLAYER_HP; this.hp = this.maxHp; this.inv = 0; this.t = 0;
  },
  update(dt) {
    this.t += dt;
    const ix = (input.isDown("right") ? 1 : 0) - (input.isDown("left") ? 1 : 0);
    const max = CONFIG.PLAYER_SPEED * game.speedMul;
    this.vx = approach(this.vx, ix * max, (ix ? CONFIG.PLAYER_ACCEL : CONFIG.PLAYER_FRICTION) * dt);
    this.x = clamp(this.x + this.vx * dt, -CONFIG.PLAYER_X_LIMIT, CONFIG.PLAYER_X_LIMIT);
    this.inv = Math.max(0, this.inv - dt);
    this.updateJump(dt);
  },
  // ジャンプ: action（Space・Enter）・up（W・↑）・上へのスワイプ。空中でも左右に動ける
  updateJump(dt) {
    if (input.justPressed("action") || input.justPressed("up")) this.jumpBuf = CONFIG.JUMP_BUFFER_SEC;
    else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    if (this.h === 0 && this.jumpBuf > 0) {
      this.jumpBuf = 0; this.vh = CONFIG.JUMP_SPEED;
      juice.play("jump");
    }
    if (this.h > 0 || this.vh > 0) {
      this.vh -= CONFIG.JUMP_GRAVITY * dt;
      this.h += this.vh * dt;
      if (this.h <= 0) {   // 着地
        this.h = 0; this.vh = 0;
        const p = project(this.x, game.z, 0);
        if (p) juice.burst(p.x, p.y, col("d"), 6);
        juice.play("land");
      }
    }
  },
  // 地面の攻撃を飛び越えている高さにいるか
  airborne() { return this.h >= CONFIG.JUMP_CLEAR_H; },
  hurt(amount) {
    if (this.inv > 0 || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.inv = CONFIG.INVINCIBLE_SEC;
    juice.hitstop(CONFIG.PLAYER_HIT_HITSTOP); juice.shake(CONFIG.SHAKE_BIG); juice.flash("4");
    juice.play("hurt");
    const p = project(this.x, game.z, 0.6);
    if (p) juice.popup(p.x, p.y, "-" + Math.round(amount), "4", 10);
  },
  heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); },
  draw(ctx) {
    if (this.inv > 0 && Math.floor(this.inv * 20) % 2 === 0) return;
    const running = scene === "title" || game.phase === "run";
    const bob = running && this.h === 0 ? Math.abs(Math.sin(this.t * CONFIG.RUN_BOB_FREQ)) * CONFIG.RUN_BOB_HEIGHT : 0;
    drawShadow(ctx, this.x, game.z, CONFIG.PLAYER_RADIUS * Math.max(0.5, 1 - this.h * 0.6));   // 高いほど影が小さい
    drawWorldSprite(ctx, "hero", this.x, game.z, bob + this.h);
  },
};

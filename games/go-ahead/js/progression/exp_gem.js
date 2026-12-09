"use strict";

// ===== 経験値の玉（倒した所に跳ねて落ち、近づくと吸い寄せられ、拾うと経験値が入る）。Godot では exp_gem.tscn =====
// 使うもの: CONFIG・game・player・gainExp（progression/progression.js）・project など（world/projection.js）・juice

function spawnExpGem(x, z, value) {
  const tier = CONFIG.EXP_GEM_TIERS.filter(t => value >= t.min).pop() || CONFIG.EXP_GEM_TIERS[0];
  game.gems.push({
    x, z, h: 0.05, vh: CONFIG.EXP_GEM_POP_SPEED, vx: rand(-1, 1) * CONFIG.EXP_GEM_SCATTER,
    value, tier, t: Math.random() * 10, magnet: false, dead: false,
    update(dt) {
      this.t += dt;
      // 跳ねて落ちる
      if (this.h > 0 || this.vh > 0) {
        this.vh -= CONFIG.EXP_GEM_GRAVITY * dt;
        this.h = Math.max(0, this.h + this.vh * dt);
        this.x = clamp(this.x + this.vx * dt, -CONFIG.ROAD_HALF_WIDTH, CONFIG.ROAD_HALF_WIDTH);
        if (this.h === 0) this.vh = 0;
      }
      let dx = player.x - this.x, dz = game.z - this.z, dist = Math.hypot(dx, dz);
      if (dist < CONFIG.EXP_PICKUP_RADIUS) { this.collect(); return; }
      if (dist < CONFIG.EXP_MAGNET_RADIUS) this.magnet = true;
      if (this.magnet) {   // 一度吸い寄せ始めたら、主人公が離れても追いかける
        const speed = CONFIG.EXP_MAGNET_SPEED + (game.phase === "run" ? runSpeed() : 0);
        const step = Math.min(dist, speed * dt);
        this.x += dx / dist * step; this.z += dz / dist * step;
      } else if (game.phase === "boss") {
        this.z = approach(this.z, game.z, CONFIG.EXP_BOSS_DRIFT * dt);   // ボス戦では前に進まないので、玉のほうが寄ってくる
      }
      if (this.z < game.z - 1) this.dead = true;   // 取りこぼし
    },
    collect() {
      this.dead = true;
      gainExp(this.value);
      // 続けて拾うほど音が高くなる
      game.gemChain = game.t - game.gemLastT < CONFIG.EXP_CHAIN_SEC ? Math.min(game.gemChain + 1, CONFIG.EXP_CHAIN_MAX) : 0;
      game.gemLastT = game.t;
      juice.play("gem", Math.pow(2, game.gemChain / 12));
      // 続けて拾った分は 1 つの数字にまとめ、増えるたびに弾ませる
      const gp = game.gemPop;
      if (gp && gp.life > 0 && gp.max - gp.life < CONFIG.EXP_MERGE_SEC) {
        gp.total += this.value;
        juice.repop(gp, "+" + gp.total, gp.tierColor(gp.total));
      } else {
        const p = project(player.x, game.z, 0.9);
        if (!p) return;
        game.gemPop = juice.pop(p.x, p.y, "+" + this.value, this.tier.color);
        game.gemPop.total = this.value;
        game.gemPop.tierColor = v => (CONFIG.EXP_GEM_TIERS.filter(t => v >= t.min).pop() || CONFIG.EXP_GEM_TIERS[0]).color;
      }
    },
    draw(ctx) {
      const bob = this.h === 0 ? Math.sin(this.t * 6) * 0.03 : 0;
      drawShadow(ctx, this.x, this.z, 0.08 * this.tier.scale);
      drawWorldSprite(ctx, "gem", this.x, this.z, this.h + CONFIG.EXP_GEM_HOVER + bob, { swap: { b: this.tier.color }, scale: this.tier.scale });
    },
  });
}

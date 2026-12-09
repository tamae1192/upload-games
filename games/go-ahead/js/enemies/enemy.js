"use strict";

// ===== 敵（1 体 1 まとまり。Godot では enemy.tscn） =====
// 使うもの: CONFIG・game・player・project など（world/projection.js）・juice・spawnExpGem（progression/exp_gem.js）・addScore（progression/score.js）

function spawnEnemy(kind, x, z, extraSpeed = 0) {
  const d = DATA.enemies[kind];
  const hp = d.hp * enemyHpMul();
  const e = {
    kind, d, x, baseX: x, z, hp, maxHp: hp, radius: d.radius, extraSpeed,
    t: Math.random() * 10, flash: 0, hpBarT: 0, dead: false, shootT: d.shootSec ? rand(0.5, d.shootSec) : 0,
    update(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt); this.hpBarT = Math.max(0, this.hpBarT - dt);
      this.z -= (d.speed + this.extraSpeed) * dt;
      if (d.zigzag) {
        this.x = clamp(this.baseX + Math.sin(this.t * d.zigzagFreq) * d.zigzag, -CONFIG.ROAD_HALF_WIDTH, CONFIG.ROAD_HALF_WIDTH);
      }
      const dz = this.z - game.z;
      if (d.shootSec) {
        this.shootT -= dt;
        if (this.shootT <= 0 && dz > CONFIG.ENEMY_SHOT_RANGE[0] && dz < CONFIG.ENEMY_SHOT_RANGE[1]) {
          this.shootT = d.shootSec;
          // 主人公の今いる位置へ届くように横の速さを決める
          const closing = CONFIG.ENEMY_SHOT_SPEED + (game.phase === "run" ? runSpeed() : 0);
          const sh = d.shot || { kind: "bone" };   // 撃つ物は敵ごと（骨・胞子・火の玉・光の粒）
          spawnEnemyShot(sh.kind, this.x, this.z, 0.5, (player.x - this.x) / (dz / closing), -CONFIG.ENEMY_SHOT_SPEED, enemyAtk(d.shotAtk), { color: sh.color });
        }
      }
      // 地面の敵はジャンプで飛び越せる。飛んでいる敵（hover あり）は避けられない
      const jumped = !d.hover && player.airborne();
      if (!jumped && Math.abs(dz) < CONFIG.PLAYER_HIT_DZ && Math.abs(this.x - player.x) < this.radius + CONFIG.PLAYER_RADIUS) {
        player.hurt(enemyAtk(d.atk));
        this.kill(false);
      } else if (dz < -1) {
        this.dead = true;   // 後ろへ流れていった
      }
    },
    damage(amount, weapon) {
      if (this.dead) return;
      const weak = weapon === d.weak;
      const dmg = amount * (weak ? CONFIG.WEAK_MUL : 1);
      this.hp -= dmg; this.flash = 0.08; this.hpBarT = CONFIG.ENEMY_HPBAR_SEC;   // 当たったときだけ HP バーを出す
      const p = project(this.x, this.z, (d.hover || 0) + 0.45);
      if (p) juice.popup(p.x, p.y, Math.round(dmg) + (weak ? "!" : ""), weak ? "2" : "1");
      juice.play(weak ? "enemy_hit_weak" : "enemy_hit");
      if (this.hp <= 0) this.kill(true);
    },
    kill(byPlayer) {
      if (this.dead) return;
      this.dead = true;
      const p = project(this.x, this.z, (d.hover || 0) + 0.2);
      if (p) juice.burst(p.x, p.y, col(d.color));
      if (byPlayer) {
        spawnExpGem(this.x, this.z, d.exp); addScore(d.exp * CONFIG.SCORE_PER_EXP); registerKill();
        juice.play("enemy_kill");
      }
    },
    draw(ctx) {
      drawShadow(ctx, this.x, this.z, this.radius);
      const bob = d.hover ? Math.sin(this.t * 8) * 0.05 : 0;
      if (d.alpha) ctx.globalAlpha = d.alpha * (0.85 + 0.15 * Math.sin(this.t * 5));   // 半透明の敵（亡霊）
      const top = drawWorldSprite(ctx, d.sprite, this.x, this.z, (d.hover || 0) + bob, { swap: this.flash > 0 ? "white" : null });
      ctx.globalAlpha = 1;
      if (this.hpBarT > 0 && top) this.drawHpBar(ctx, top);
    },
    // 頭の上の HP バー。最後の ENEMY_HPBAR_FADE 秒で薄くなって消える
    drawHpBar(ctx, top) {
      const w = CONFIG.ENEMY_HPBAR_W * top.s, h = Math.max(2, CONFIG.ENEMY_HPBAR_H * top.s);
      const x = top.x - w / 2, y = top.y - h - Math.max(2, 0.05 * top.s);
      const k = clamp(this.hp / this.maxHp, 0, 1);
      ctx.globalAlpha = Math.min(1, this.hpBarT / CONFIG.ENEMY_HPBAR_FADE);
      ctx.fillStyle = col("0"); ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = col(k > 0.5 ? "5" : k > 0.25 ? "2" : "4"); ctx.fillRect(x, y, w * k, h);
      ctx.globalAlpha = 1;
    },
  };
  game.enemies.push(e);
  return e;
}

// 敵の固さ（ステージの倍率に、進むほど上乗せ）
// 道中の敵（体当たりと弾）のダメージ。ステージの atkMul 倍（書いていなければ 1 倍）。ボスは掛けない
function enemyAtk(atk) { return Math.max(1, Math.round(atk * (game.stage.atkMul ?? 1))); }
function enemyHpMul() { return game.stage.hpMul * (1 + CONFIG.ENEMY_HP_GROWTH * progress()); }

// まとめて倒した瞬間を強調する
function registerKill() {
  game.recentKills++;
  game.recentT = CONFIG.MULTI_KILL_WINDOW;
  if (game.recentKills === CONFIG.MULTI_KILL_COUNT) {
    juice.hitstop(CONFIG.MULTI_KILL_HITSTOP); juice.shake();
    addScore(CONFIG.SCORE_MULTI_KILL);
    juice.popup(CONFIG.WIDTH / 2, 110, t("popup.combo"), "2", 12);
    juice.play("multi_kill");
  }
}

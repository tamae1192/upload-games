"use strict";

// ===== 敵の弾（ガイコツの骨・ボスの火の玉・虚ろの影の色の粒・炎の魔王の炎と隕石・大蛇の泡・星喰らいの流れ星）。Godot では enemy_shot.tscn =====
// 使うもの: game・player・project と drawWorldSprite（world/projection.js）
// opts（どれも無くてよい）:
//   color: 粒（kind "pixel"）の色 / colors: 縦に積む粒の色（下から。壁） / wave: { amp, freq } 左右に揺れる / turn: 主人公へ曲がる速さ rad/秒
//   tall: ジャンプで飛び越せない（壁） / vh: 上下の速さ（降ってくる粒・隕石。地面に着いたところで当たるか決まる）
//   radius: 降ってくる物の当たる半径 m / h0: 隕石の落ち始めの高さ（影の濃さに使う）/ colors: 隕石・流れ星の色（外・中・芯）
//   phase: 揺れの始まり（そろえると、壁がまとめて揺れる）
function spawnEnemyShot(kind, x, z, h, vx, vz, atk, opts = {}) {
  game.enemyShots.push({
    kind, x, z, h, vx, vz, atk, opts, t: 0, dead: false, baseX: x, phase: opts.phase ?? rand(0, Math.PI * 2),
    update(dt) {
      const o = this.opts;
      this.t += dt;
      if (o.turn) {   // 主人公の方へ少しずつ向きを変える（速さは変えない）
        const sp = Math.hypot(this.vx, this.vz);
        const ang = Math.atan2(this.vx, -this.vz), want = Math.atan2(player.x - this.x, -(game.z - this.z));
        const a = ang + clamp(wrapAngle(want - ang), -o.turn * dt, o.turn * dt);
        this.vx = Math.sin(a) * sp; this.vz = -Math.cos(a) * sp;
      }
      this.baseX += this.vx * dt; this.z += this.vz * dt;
      this.x = this.baseX + (o.wave ? Math.sin(this.t * o.wave.freq * Math.PI * 2 + this.phase) * o.wave.amp : 0);
      if (o.vh) {     // 降ってくる粒: 地面に着いたときに、主人公の真上ならジャンプしていても当たる
        this.h += o.vh * dt;
        if (this.h <= 0) {
          if (Math.abs(this.z - game.z) < 0.6 && Math.abs(this.x - player.x) < (o.radius || 0.15) + CONFIG.PLAYER_RADIUS) player.hurt(this.atk);
          const p = project(this.x, this.z, 0);
          if (p) juice.burst(p.x, p.y, col(o.color || "1"), this.kind === "meteor" ? 14 : 3);
          if (this.kind === "meteor") { game.effects.push(makeRing(this.x, this.z, o.radius * 1.6, "3")); juice.shake(CONFIG.SHAKE_POWER); juice.play("boss_meteor_land"); }
          this.dead = true;
        }
        return;
      }
      const hz = o.tall ? 0.35 : CONFIG.ENEMY_SHOT_HIT_Z, hx = o.tall ? 0.2 + CONFIG.PLAYER_RADIUS : CONFIG.ENEMY_SHOT_HIT_X;   // 壁は前のまま
      if ((o.tall || !player.airborne()) && Math.abs(this.z - game.z) < hz && Math.abs(this.x - player.x) < hx) {   // ふつうはジャンプで飛び越せる
        player.hurt(this.atk); this.dead = true;
      } else if (this.z < game.z - 1) this.dead = true;
    },
    draw(ctx) {
      if (this.kind === "bone") {
        drawWorldSprite(ctx, "bone", this.x, this.z, this.h, { rot: this.t * 12 });
      } else if (this.kind === "meteor") {   // 隕石: 落ちる所の影が、近づくほど濃く大きくなる
        const k = clamp(1 - this.h / this.opts.h0, 0, 1);
        const g = project(this.x, this.z, 0);
        if (g) {
          ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * k})`;
          const rr = this.opts.radius * (0.4 + 0.6 * k) * g.s;
          ctx.beginPath(); ctx.ellipse(g.x, g.y, rr, rr * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        }
        const p = project(this.x, this.z, this.h); if (!p) return;
        const r = Math.max(2, this.opts.radius * 0.8 * p.s);
        const cs = this.opts.colors || ["4", "3", "2"];
        for (const [c, m] of [[cs[0], 1], [cs[1], 0.75], [cs[2], 0.45]]) {
          ctx.fillStyle = col(c); ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.3 * (1 - m), r * m, 0, Math.PI * 2); ctx.fill();
        }
      } else if (this.kind === "bubble") {   // 泡: 縁だけの丸に、光る点
        const p = project(this.x, this.z, this.h); if (!p) return;
        const r = Math.max(2, CONFIG.BOSS_BUBBLE_SIZE * p.s);
        ctx.fillStyle = "rgba(115,239,247,0.25)"; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = col(this.opts.color || "b"); ctx.lineWidth = Math.max(1, r * 0.18);
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col("1"); ctx.fillRect(p.x - r * 0.5, p.y - r * 0.55, Math.max(1, r * 0.3), Math.max(1, r * 0.3));
      } else if (this.kind === "pixel") {   // 色の粒: 四角いドット。1 粒はちらつく。壁は colors の色で縦に積む（モザイク）
        const p = project(this.x, this.z, this.h); if (!p) return;
        const d = Math.max(2, CONFIG.BOSS_PIXEL_SIZE * p.s);
        if (this.opts.colors) {
          this.opts.colors.forEach((c, i) => { ctx.fillStyle = col(c); ctx.fillRect(p.x - d / 2, p.y - d / 2 - i * d, d, d); });
        } else {
          ctx.fillStyle = col(Math.random() < 0.15 ? "1" : this.opts.color || "1");
          ctx.fillRect(p.x - d / 2, p.y - d / 2, d, d);
        }
      } else {
        const p = project(this.x, this.z, this.h); if (!p) return;
        const r = Math.max(1.5, 0.14 * p.s);
        ctx.fillStyle = col("3"); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col("2"); ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    },
  });
}

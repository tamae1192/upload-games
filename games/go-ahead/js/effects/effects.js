"use strict";

// ===== 見た目だけの物（爆発の輪・稲妻・地面の光・火柱・斧の振り）。Godot では effects/*.tscn =====
// 使うもの: CONFIG・game・player・project と fillGroundQuad と drawWorldSprite（world/projection.js）・col と lerp（core/util.js）
function makeRing(x, z, r, color) {
  const max = 0.3;
  return {
    life: max, dead: false,
    update(dt) { this.life -= dt; this.dead = this.life <= 0; },
    draw(ctx) {
      const p = project(x, z, 0); if (!p) return;
      const k = 1 - this.life / max, rx = r * (0.4 + 0.6 * k) * p.s;
      ctx.globalAlpha = Math.max(0, this.life / max);
      ctx.strokeStyle = col(color); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    },
  };
}
function makeLightning(pts) {
  const max = 0.18;
  return {
    life: max, dead: false,
    update(dt) { this.life -= dt; this.dead = this.life <= 0; },
    draw(ctx) {
      const sp = pts.map(p => project(p.x, p.z, p.h)).filter(Boolean);
      if (sp.length < 2) return;
      for (const [color, width] of [["b", 2], ["1", 1]]) {
        ctx.strokeStyle = col(color); ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y);
        for (let i = 1; i < sp.length; i++) {
          const a = sp[i - 1], b = sp[i];
          for (let k = 1; k <= 3; k++) {
            const t = k / 3, j = k < 3 ? rand(-4, 4) : 0;
            ctx.lineTo(lerp(a.x, b.x, t) + j, lerp(a.y, b.y, t) + j * 0.5);
          }
        }
        ctx.stroke();
      }
    },
  };
}
function makeGroundFlash(x1, x2, z1, z2, color) {
  const max = 0.25;
  return {
    life: max, dead: false,
    update(dt) { this.life -= dt; this.dead = this.life <= 0; },
    draw(ctx) { fillGroundQuad(ctx, x1, x2, z1, z2, color, 0.6 * this.life / max); },
  };
}

// 火柱: 筋の幅（x ± half）で地面から立ちのぼる炎。外が赤、中が黄色（colors で変えられる。大蛇の水柱にも使う）。ちらつく
function makeFirePillar(x, half, z, max, colors = ["4", "3", "2"]) {
  return {
    life: max, dead: false,
    update(dt) { this.life -= dt; this.dead = this.life <= 0; },
    draw(ctx) {
      const k = this.life / max, top = CONFIG.BOSS_PILLAR_HEIGHT * Math.min(1, (1 - k) * 6);
      for (const [c, m] of [[colors[0], 1], [colors[1], 0.7], [colors[2], 0.35]]) {
        const w = half * m * (0.85 + 0.3 * Math.random());
        const a = project(x - w, z, 0), b = project(x + w, z, top);
        if (!a || !b) continue;
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.fillStyle = col(c); ctx.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
      }
      ctx.globalAlpha = 1;
    },
  };
}

// 斧の振り: 主人公の前を side の側から反対側へ扇形になぎ、先に斧を描く
function makeSwing(reach, width, side) {
  const max = DATA.weapons.axe.swingSec;
  const point = a => ({ x: player.x + Math.sin(a) * width, z: game.z + 0.1 + Math.cos(a) * reach });
  return {
    life: max, dead: false,
    update(dt) { this.life -= dt; this.dead = this.life <= 0; },
    draw(ctx) {
      const k = clamp(1 - this.life / max, 0, 1);
      const a0 = side * Math.PI / 2, a1 = lerp(a0, -a0, k);
      const pts = [];
      for (let i = 0; i <= 8; i++) { const w = point(lerp(a0, a1, i / 8)); const p = project(w.x, w.z, 0.4); if (p) pts.push(p); }
      const c = project(player.x, game.z + 0.1, 0.4);
      if (!c || pts.length < 2) return;
      ctx.globalAlpha = 0.45 * (1 - k * 0.5);
      ctx.fillStyle = col("1");
      ctx.beginPath(); ctx.moveTo(c.x, c.y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      const tip = point(a1);
      drawWorldSprite(ctx, "axe", tip.x, tip.z, 0.3, { rot: a1 * side + Math.PI / 4, scale: 2 });
    },
  };
}

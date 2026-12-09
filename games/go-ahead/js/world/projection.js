"use strict";

// ===== 疑似 3D（カメラは主人公の CAM_BACK m 後ろ、CAM_HEIGHT m の高さ） =====
// 使うもの: CONFIG・spriteCanvas（sprites.js）・col（core/util.js）
// Godot では 3D（Camera3D + Sprite3D のビルボード）か、2D でこの計算をそのまま使う
const cam = { z: 0 };
function project(x, z, h = 0) {
  const dz = z - cam.z;
  if (dz < 0.5) return null;
  const s = CONFIG.FOCAL / dz;   // 1 m が何ピクセルか
  return { x: CONFIG.WIDTH / 2 + x * s, y: CONFIG.HORIZON_Y + (CONFIG.CAM_HEIGHT - h) * s, s };
}
function drawWorldSprite(ctx, name, x, z, h = 0, opts = {}) {
  const p = project(x, z, h); if (!p) return null;
  const c = spriteCanvas(name, opts.swap);
  const sc = p.s * CONFIG.SPRITE_M_PER_PX * (opts.scale || 1) / (SPRITE_DETAIL[name] || 1);
  const w = c.width * sc, hh = c.height * sc;
  if (opts.rot) {
    ctx.save(); ctx.translate(p.x, p.y - hh / 2); ctx.rotate(opts.rot);
    ctx.drawImage(c, -w / 2, -hh / 2, w, hh); ctx.restore();
  } else {
    ctx.drawImage(c, p.x - w / 2, p.y - hh, w, hh);
  }
  return { x: p.x, y: p.y - hh, s: p.s };
}
function drawShadow(ctx, x, z, r) {
  const p = project(x, z, 0); if (!p) return;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * p.s, r * p.s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}
function fillGroundQuad(ctx, x1, x2, z1, z2, color, alpha) {
  z1 = Math.max(z1, cam.z + 0.6);
  const pts = [project(x1, z1), project(x2, z1), project(x2, z2), project(x1, z2)];
  if (pts.some(p => !p)) return;
  ctx.globalAlpha = alpha; ctx.fillStyle = col(color);
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

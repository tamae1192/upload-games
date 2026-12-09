"use strict";

// ===== 小さな道具（計算・乱数・文字の描き方） =====
// 使うもの: PALETTE（sprites.js）
function approach(v, target, step) { return v < target ? Math.min(v + step, target) : Math.max(v - step, target); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function hash(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
// 種から同じ並びを出す乱数（マップを毎回同じ形に作るため）。Godot では RandomNumberGenerator.seed
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function col(k) { return PALETTE[k] || k; }
// 色を明るく（amt > 0）・暗く（amt < 0）する
function shade(k, amt) {
  const hex = PALETTE[k] || k, n = parseInt(hex.slice(1), 16);
  const ch = s => { const v = (n >> s) & 255; return Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)); };
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function inRect(px, py, r) { return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h; }
function text(ctx, str, x, y, o = {}) {
  str = L(str);   // 英語のときは訳す（core/lang.js）
  ctx.font = `${o.bold ? "bold " : ""}${o.size || 8}px sans-serif`;
  ctx.textAlign = o.align || "left";
  ctx.textBaseline = o.baseline || "alphabetic";
  if (o.outline) {
    ctx.lineWidth = o.outline; ctx.lineJoin = "round"; ctx.strokeStyle = col("0");
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = col(o.color || "1");
  ctx.fillText(str, x, y);
}

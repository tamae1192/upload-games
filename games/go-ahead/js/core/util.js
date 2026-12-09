"use strict";

// ===== 小さな道具（計算・乱数・文字の描き方） =====
// 使うもの: PALETTE
function approach(v, target, step) { return v < target ? Math.min(v + step, target) : Math.max(v - step, target); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pickWeighted(weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = Math.random() * total;
  for (const k in weights) { r -= weights[k]; if (r < 0) return k; }
  return Object.keys(weights)[0];
}
function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function hash(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
function col(k) { return PALETTE[k]; }
// 色を明るく（amt > 0）・暗く（amt < 0）する。立体感の明暗に使う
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

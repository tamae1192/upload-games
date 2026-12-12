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
    ctx.strokeText(str, x, y, o.maxWidth);
  }
  ctx.fillStyle = col(o.color || "1");
  ctx.fillText(str, x, y, o.maxWidth);   // maxWidth: 長い文は横に縮めて収める（無ければそのまま）
}

// 押すキーを枠で囲んで出す文字。str の中の [Esc] のような角かっこの所を、キーの形（明るい縁・上が明るい地・下に厚み）で描く
// ほかの所は text と同じ（o.size・o.color・o.outline・o.align は left か center）
function keyText(ctx, str, x, y, o = {}) {
  str = L(str);
  const size = o.size || 8, parts = str.split(/\[([^\]]+)\]/);   // 偶数番目が普通の文字、奇数番目がキー
  const pad = 2, gap = 1;
  ctx.font = `${o.bold ? "bold " : ""}${size}px sans-serif`;
  const plainW = s => ctx.measureText(s).width;
  const keyW = s => { ctx.font = `bold ${size}px sans-serif`; const w = ctx.measureText(s).width + pad * 2; ctx.font = `${o.bold ? "bold " : ""}${size}px sans-serif`; return w; };
  const widths = parts.map((p, i) => i % 2 ? keyW(p) + gap * 2 : plainW(p));
  let cx = o.align === "center" ? x - widths.reduce((a, b) => a + b, 0) / 2 : x;
  parts.forEach((p, i) => {
    if (i % 2 === 0) { if (p) text(ctx, p, cx, y, { ...o, align: "left" }); }
    else {
      const w = widths[i] - gap * 2, h = size + 3, kx = Math.round(cx + gap), ky = Math.round(y - size - 0.5);
      ctx.fillStyle = col("0"); roundRect(ctx, kx - 1, ky - 1, w + 2, h + 3, 2); ctx.fill();   // 黒い縁
      ctx.fillStyle = "#1e2440"; roundRect(ctx, kx, ky + 1, w, h + 1, 2); ctx.fill();          // 下の厚み
      const gr = ctx.createLinearGradient(0, ky, 0, ky + h);
      gr.addColorStop(0, "#7d8fd0"); gr.addColorStop(1, "#3c4a86");
      ctx.fillStyle = gr; roundRect(ctx, kx, ky, w, h, 2); ctx.fill();
      ctx.strokeStyle = "#c9d4ff"; ctx.lineWidth = 0.6; roundRect(ctx, kx + 0.3, ky + 0.3, w - 0.6, h - 0.6, 2); ctx.stroke();
      ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#ffffff"; ctx.fillText(p, kx + w / 2, y);
    }
    cx += widths[i];
  });
}

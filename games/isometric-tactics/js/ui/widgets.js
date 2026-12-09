"use strict";

// ===== いくつもの画面で使う部品（パネル・ボタン・顔）。Godot では Theme の StyleBoxFlat と TextureRect =====
// 使うもの: col と shade と roundRect と text と inRect（core/util.js）・drawSprite と portraitImage（sprites.js）・ROSTER（stages/roster.js）・input

// パネル: 落ちる影・上が明るいグラデーション・縁。on なら金の縁で光らせる
function drawPanel(ctx, r, on = false, base = "0") {
  roundRect(ctx, r.x, r.y + 2, r.w, r.h, 3); ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fill();
  roundRect(ctx, r.x, r.y, r.w, r.h, 3);
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, shade(base, 0.2)); g.addColorStop(1, shade(base, -0.2));
  ctx.fillStyle = g; ctx.fill();
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3);
  ctx.strokeStyle = col(on ? "2" : "e"); ctx.lineWidth = on ? 1.2 : 0.8; ctx.stroke();
}

// ボタン: マウスが乗ると明るくなる
function drawButton(ctx, r, label, opts = {}) {
  const hover = input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r);
  drawPanel(ctx, r, hover || opts.on, opts.disabled ? "f" : hover ? "9" : "f");
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 0.5, { size: opts.size || 8, bold: true, align: "center", baseline: "middle", color: opts.disabled ? "e" : "1" });
}

// 顔。ROSTER の portrait（無ければ id）の顔の絵で描く。絵が無いときは face と colors のドット絵。size は描く大きさ
function drawFace(ctx, rosterId, x, y, size, gray = false) {
  const r = ROSTER[rosterId], img = portraitImage(r.portrait || rosterId), s = size / 16;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col(gray ? "f" : "9"); ctx.fillRect(0, 0, 16, 16);
  if (gray) ctx.globalAlpha = 0.4;
  if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, 16, 16); }
  else drawSprite(ctx, r.face, 0, 0, r.colors);
  ctx.restore();
}

// 日本語を幅で折り返す（文字ごとに測る）
// 英語などは単語の切れ目で折る（日本語は 1 文字ずつ）
function wrapText(ctx, str, maxW, size) {
  ctx.font = `${size}px sans-serif`;
  const lines = []; let line = "";
  for (const w of L(str).match(/[\x21-\x7e…—]+|\s+|./gu) || []) {
    if (ctx.measureText(line + w).width > maxW && line.trim()) { lines.push(line.trimEnd()); line = ""; }
    if (!line && !w.trim()) continue;   // 行の頭の空白は捨てる
    line += w;
  }
  if (line) lines.push(line);
  return lines;
}

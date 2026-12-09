"use strict";

// ===== いくつもの画面で使う部品（ゲージ・暗幕・パネル・メニューのカーソル）。Godot では StyleBoxFlat・TextureProgressBar のテーマ =====
// 使うもの: CONFIG・col と shade と roundRect と text（core/util.js）・input・juice・menuCursor（state.js）

// ゲージ: へこんだ枠に、上が明るいグラデーションの中身。trail は減った分を白く残す所（0〜1）、sheen は流れる光沢
function bar(ctx, x, y, w, h, ratio, color, opts = {}) {
  ratio = clamp(ratio, 0, 1);
  const r = Math.min(2, h / 2);
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, r + 1); ctx.fillStyle = col("0"); ctx.fill();
  roundRect(ctx, x, y, w, h, r); ctx.fillStyle = shade("f", -0.3); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x + 1, y, w - 2, 1);   // 内側の影
  ctx.save(); roundRect(ctx, x, y, w, h, r); ctx.clip();
  if (opts.trail != null && opts.trail > ratio) {
    ctx.fillStyle = "rgba(244,244,244,0.75)"; ctx.fillRect(x + w * ratio, y, w * (opts.trail - ratio), h);
  }
  if (ratio > 0) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(color, 0.45)); g.addColorStop(0.45, col(color)); g.addColorStop(1, shade(color, -0.35));
    ctx.fillStyle = g; ctx.fillRect(x, y, w * ratio, h);
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(x, y, w * ratio, Math.max(0.5, h * 0.2));   // 上の縁の光
    if (opts.sheen) {
      const k = (performance.now() / 1000 / CONFIG.BAR_SHEEN_SEC) % 1, sx = x - 12 + (w + 24) * k;
      const sg = ctx.createLinearGradient(sx - 8, 0, sx + 8, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255,0.45)"); sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg; ctx.fillRect(x, y, w * ratio, h);
    }
  }
  if (opts.ticks) {   // 目盛り
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    for (let i = 1; i < opts.ticks; i++) ctx.fillRect(x + w * i / opts.ticks, y, 0.5, h);
  }
  ctx.restore();
}

function dim(ctx, alpha = 0.6) {
  const g = ctx.createRadialGradient(CONFIG.WIDTH / 2, 150, 20, CONFIG.WIDTH / 2, 150, 200);
  g.addColorStop(0, `rgba(26,28,44,${alpha * 0.8})`); g.addColorStop(1, `rgba(10,10,20,${Math.min(1, alpha * 1.3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.FIELD_BOTTOM - CONFIG.HUD_HEIGHT);
}

// パネル: 影・上が明るいグラデーション・上の縁の光。border が "2"（金）なら選ばれている印に光らせる
function drawPanel(ctx, r, border, opts = {}) {
  const on = border === "2", base = opts.fill || (on ? "9" : "0"), rad = opts.radius ?? 4;
  roundRect(ctx, r.x, r.y + 2, r.w, r.h, rad); ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fill();   // 落ちる影
  ctx.save();
  if (on) { ctx.shadowColor = col("2"); ctx.shadowBlur = CONFIG.GLOW_BLUR; }
  roundRect(ctx, r.x, r.y, r.w, r.h, rad);
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, shade(base, on ? 0.25 : 0.18)); g.addColorStop(1, shade(base, -0.25));
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, rad);
  ctx.strokeStyle = on ? col("2") : shade(border, 0.1); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(r.x + rad, r.y + 1.5, r.w - rad * 2, 0.75);   // 上の縁の光
}

function moveCursor(n) {
  const before = menuCursor;
  if (input.justPressed("left") || input.justPressed("up")) menuCursor = (menuCursor + n - 1) % n;
  if (input.justPressed("right") || input.justPressed("down")) menuCursor = (menuCursor + 1) % n;
  if (menuCursor !== before) juice.play("cursor");
}

// キーの説明の 1 行。文の中の [キーの名前] は、キーの形（地の色と枠を変えた小さな札）で描く。cx を真ん中にそろえる
function keyHint(ctx, str, cx, y, o = {}) {
  const size = o.size || 7, pad = 2, gap = 1;
  ctx.font = `${size}px sans-serif`;
  const parts = str.split(/(\[[^\]]+\])/).filter(Boolean).map(s => {
    const key = s.startsWith("[");
    const label = key ? s.slice(1, -1) : s;
    return { key, label, w: ctx.measureText(label).width + (key ? pad * 2 + gap : 0) };
  });
  let x = cx - parts.reduce((a, p) => a + p.w, 0) / 2;
  for (const p of parts) {
    if (p.key) {
      const r = { x, y: y - size - 0.5, w: p.w - gap, h: size + 3 };
      roundRect(ctx, r.x, r.y + 1, r.w, r.h, 2); ctx.fillStyle = col("0"); ctx.fill();          // 下の厚み
      roundRect(ctx, r.x, r.y, r.w, r.h, 2); ctx.fillStyle = shade("e", 0.1); ctx.fill();       // 地
      ctx.strokeStyle = col("d"); ctx.lineWidth = 0.75; ctx.stroke();                          // 枠
      text(ctx, p.label, r.x + r.w / 2, y, { size, align: "center", color: "1" });
    } else {
      text(ctx, p.label, x, y, { size, color: o.color || "d" });
    }
    x += p.w;
  }
}

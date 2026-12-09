"use strict";

// ===== 下の 3 つの攻撃のボタンの見た目（押したときの動きは weapons/slots.js） =====
// 使うもの: CONFIG・input・game・scene と menuCursor（state.js）・weaponStat（weapons/）・hud（ui/hud.js）・ui/layout.js・ui/widgets.js

function drawSlots(ctx) {
  const top = CONFIG.FIELD_BOTTOM, W = CONFIG.WIDTH, H = CONFIG.HEIGHT;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, shade("f", 0.05)); g.addColorStop(1, shade("0", -0.3));
  ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
  const sg = ctx.createLinearGradient(0, top - 6, 0, top);                         // ゲーム画面へ落ちる影
  sg.addColorStop(0, "rgba(0,0,0,0)"); sg.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = sg; ctx.fillRect(0, top - 6, W, 6);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(0, top, W, 1);            // 上の縁の光
  const replacing = scene === "replace";
  for (let i = 0; i < 3; i++) {
    const r = slotRect(i), s = game.slots[i], sel = i === game.selected && !!s;
    const aimed = replacing && menuCursor === i, pulse = replacing && Math.floor(game.t * 4) % 2 === 0;
    // 選んでいるボタンは押し込まれ、押した瞬間はさらに沈む
    const edge = CONFIG.SLOT_EDGE, sink = hud.slotPress[i] > 0 ? edge : sel ? edge - 1 : 0;
    const base = sel ? "9" : s ? "f" : "0", fy = r.y + sink, fh = r.h - edge;
    roundRect(ctx, r.x, r.y + edge, r.w, fh, 5); ctx.fillStyle = shade(base, -0.6); ctx.fill();          // 側面
    ctx.save();
    if (sel || aimed) { ctx.shadowColor = col(aimed ? "3" : "2"); ctx.shadowBlur = CONFIG.GLOW_BLUR + 2; }
    roundRect(ctx, r.x, fy, r.w, fh, 5);
    const fg = ctx.createLinearGradient(0, fy, 0, fy + fh);
    fg.addColorStop(0, shade(base, sel ? 0.35 : 0.22)); fg.addColorStop(1, shade(base, -0.2));
    ctx.fillStyle = fg; ctx.fill();
    ctx.restore();
    roundRect(ctx, r.x + 0.5, fy + 0.5, r.w - 1, fh - 1, 5);
    ctx.strokeStyle = aimed ? col("2") : replacing && pulse ? col("3") : sel ? col("2") : shade("e", 0.1);
    ctx.lineWidth = sel || aimed ? 1.5 : 1; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fillRect(r.x + 5, fy + 1.5, r.w - 10, 0.75);           // 上の縁の光
    if (s) {
      const w = DATA.weapons[s.kind];
      const halo = ctx.createRadialGradient(r.x + r.w / 2, fy + 16, 1, r.x + r.w / 2, fy + 16, 14);    // アイコンの後ろの光
      halo.addColorStop(0, sel ? "rgba(255,205,117,0.45)" : "rgba(148,176,194,0.18)"); halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo; ctx.fillRect(r.x, fy, r.w, fh);
      text(ctx, w.icon, r.x + r.w / 2, fy + 22, { size: 18, align: "center" });
      text(ctx, `${loc(w, "name")} Lv${s.lv}`, r.x + r.w / 2, fy + fh - 4, { size: 7, bold: sel, align: "center", color: sel ? "2" : "d", outline: 2 });
      if (sel) {   // 次に撃つまでの時間
        const ratio = 1 - clamp(s.cd / weaponStat(s).cd, 0, 1);
        bar(ctx, r.x + 6, fy + 4, r.w - 12, 2, ratio, "2");
      }
    } else {
      text(ctx, t("slots.empty"), r.x + r.w / 2, fy + fh / 2 + 3, { size: 8, align: "center", color: "e" });
    }
  }
  if (replacing && game.newWeapon) {   // 新しい攻撃はボタンの上に出す
    const w = DATA.weapons[game.newWeapon];
    const bob = Math.sin(game.t * 6) * 1.5;
    text(ctx, t("slots.where", { icon: w.icon, weapon: loc(w, "name") }), CONFIG.WIDTH / 2, CONFIG.SLOT_Y - 7 + bob, { size: 8, bold: true, align: "center", color: "2", outline: 2 });
  } else if (scene === "play" && !input.touchMode) {   // PC: キーの説明をずっと出す（スマホではこの帯がジャンプのボタン）
    keyHint(ctx, `${t("hint.move")}　${t("hint.jump")}`, CONFIG.WIDTH / 2, CONFIG.SLOT_Y - 7);
  }
  if (scene === "play" && input.touchMode) drawJumpButton(ctx);
}

// スマホの横長のジャンプのボタン。透かさず、紺の地に明るい枠と ▲ で、どの背景でもはっきり見せる
// 押している間は地を少し明るくし、少し沈める
function drawJumpButton(ctx) {
  const r = jumpButtonRect(), down = [...input.pointers.values()].some(p => inRect(p.x, p.y, r));
  const y = r.y + (down ? 1 : 0);
  roundRect(ctx, r.x, r.y + 2, r.w, r.h, 6); ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fill();   // 落ちる影
  roundRect(ctx, r.x, y, r.w, r.h, 6);
  const g = ctx.createLinearGradient(0, y, 0, y + r.h);
  g.addColorStop(0, shade(down ? "a" : "9", 0.3)); g.addColorStop(1, shade("9", -0.3));
  ctx.fillStyle = g; ctx.fill();
  roundRect(ctx, r.x + 0.75, y + 0.75, r.w - 1.5, r.h - 1.5, 6);   // 枠
  ctx.strokeStyle = col(down ? "1" : "d"); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(r.x + 6, y + 2.5, r.w - 12, 0.75);   // 上の縁の光
  const size = CONFIG.TOUCH_JUMP_MARK_SIZE;
  text(ctx, "▲", r.x + r.w / 2, y + r.h / 2 + size * 0.35, { size, align: "center", color: "1" });
}

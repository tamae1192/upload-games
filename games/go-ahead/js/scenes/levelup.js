"use strict";

// ===== 場面: レベルアップの選択肢（ゲームは止まる） =====
// 使うもの: game と menuCursor（state.js）・chooseOffer と skipOffer と offerLabel（progression/）・drawPlayBase（scenes/play.js）・ui/

const levelupScene = {
  update(dt) {
    if (input.justPressed("menu")) { openPause(); return; }
    moveCursor(game.offers.length + 1);   // 最後 = スキップ
    if (input.justPressed("action")) { if (menuCursor === game.offers.length) skipOffer(); else chooseOffer(menuCursor); }
  },
  draw(ctx) {
    drawPlayBase(ctx);
    dim(ctx);
    text(ctx, "LEVEL UP!", CONFIG.WIDTH / 2, 64, { size: 16, bold: true, align: "center", color: "2", outline: 3 });
    text(ctx, t("levelup.choose", { lv: game.level }), CONFIG.WIDTH / 2, 80, { size: 8, align: "center" });
    game.offers.forEach((o, i) => {
      const r = cardRect(i), l = offerLabel(o);
      drawPanel(ctx, r, menuCursor === i ? "2" : "e");
      const on = menuCursor === i, halo = ctx.createRadialGradient(r.x + 18, r.y + 21, 1, r.x + 18, r.y + 21, 15);
      halo.addColorStop(0, on ? "rgba(255,205,117,0.55)" : "rgba(115,239,247,0.2)"); halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo; ctx.fillRect(r.x + 2, r.y + 2, 32, r.h - 4);
      text(ctx, l.icon, r.x + 18, r.y + 28, { size: 18, align: "center" });
      text(ctx, l.name, r.x + 36, r.y + 17, { size: 9, bold: true, color: menuCursor === i ? "2" : "1" });
      text(ctx, l.text, r.x + 36, r.y + 31, { size: 7, color: "d" });
    });
    const r = skipRect(), on = menuCursor === game.offers.length;
    drawPanel(ctx, r, on ? "2" : "e");
    text(ctx, t("levelup.skip"), r.x + r.w / 2, r.y + 15, { size: 8, align: "center", color: on ? "2" : "1" });
  },
  tap(x, y) {
    if (inRect(x, y, menuButtonRect())) { openPause(); return; }
    for (let i = 0; i < game.offers.length; i++) if (inRect(x, y, cardRect(i))) chooseOffer(i);
    if (inRect(x, y, skipRect())) skipOffer();
  },
};

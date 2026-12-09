"use strict";

// ===== 場面: 新しい攻撃をどのボタンに入れるか（ゲームは止まる）。カーソル 0〜2 = ボタン、3 = 捨てる =====
// 使うもの: game と menuCursor（state.js）・placeWeapon と discardWeapon（weapons/slots.js）・drawPlayBase（scenes/play.js）・ui/

const replaceScene = {
  update(dt) {
    if (input.justPressed("menu")) { openPause(); return; }
    moveCursor(4);
    if (input.justPressed("action")) { if (menuCursor === 3) discardWeapon(); else placeWeapon(menuCursor); }
  },
  draw(ctx) {
    drawPlayBase(ctx);
    dim(ctx);
    const w = DATA.weapons[game.newWeapon];
    text(ctx, t("replace.title"), CONFIG.WIDTH / 2, 90, { size: 12, bold: true, align: "center", color: "2", outline: 3 });
    text(ctx, w.icon, CONFIG.WIDTH / 2, 134, { size: 32, align: "center" });
    text(ctx, `${loc(w, "name")}  ${loc(w, "text")}`, CONFIG.WIDTH / 2, 156, { size: 7, align: "center" });
    text(ctx, t("replace.how"), CONFIG.WIDTH / 2, 176, { size: 8, align: "center", color: "d" });
    text(ctx, t("replace.note"), CONFIG.WIDTH / 2, 187, { size: 6, align: "center", color: "d" });
    const r = discardRect();
    drawPanel(ctx, r, menuCursor === 3 ? "2" : "e");
    text(ctx, t("replace.discard"), r.x + r.w / 2, r.y + 15, { size: 8, align: "center", color: menuCursor === 3 ? "2" : "1" });
  },
  tap(x, y) {
    if (inRect(x, y, menuButtonRect())) { openPause(); return; }
    for (let i = 0; i < 3; i++) if (inRect(x, y, slotRect(i))) { hud.pressSlot(i); placeWeapon(i); }
    if (inRect(x, y, discardRect())) discardWeapon();
  },
};

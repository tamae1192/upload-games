"use strict";

// ===== 場面: ステージ選択（Esc・「もどる」でタイトルへ） =====
// 使うもの: CONFIG・menuCursor と scene（state.js）・save と stageReached と stageUnlocked と stageNeedsAd と adGroup（core/save.js）・openUnlock（scenes/unlock.js）・bestScore（progression/score.js）・startStage（world/stage.js）・ui/

const selectScene = {
  update(dt) {
    if (input.justPressed("menu")) { goTitle(); return; }
    moveCursor(DATA.stages.length);
    if (input.justPressed("action")) tryStartStage(menuCursor);
  },
  draw(ctx) {
    ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    text(ctx, t("select.title"), CONFIG.WIDTH / 2, 44, { size: 12, bold: true, align: "center", color: "2" });
    DATA.stages.forEach((st, i) => {
      const r = stageRect(i), open = stageUnlocked(i), on = menuCursor === i;
      ctx.fillStyle = col(on ? "9" : "f"); ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = col(on ? "2" : "e"); ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      text(ctx, `${i + 1}. ${loc(st, "name")}`, r.x + 8, r.y + r.h * 0.36 + 4, { size: 10, bold: true, color: open ? "1" : "e" });
      if (bestScore(i)) text(ctx, t("select.best", { score: bestScore(i) }), r.x + r.w - 6, r.y + r.h * 0.36 + 4, { size: 6, align: "right", color: "2" });
      const boss = loc(st.boss, "name");
      const ad = stageReached(i) && stageNeedsAd(i), g = adGroup(i);
      const sub = ad ? t(g.first === g.last ? "select.ad_one" : "select.ad_two", { a: g.first + 1, b: g.last + 1 }) : !open ? t("select.locked") : t(i < save.cleared ? "select.cleared_boss" : "select.boss", { boss });
      text(ctx, sub, r.x + 8, r.y + r.h * 0.72 + 3, { size: 7, color: ad ? "3" : open ? "d" : "e" });
    });
    text(ctx, t("select.keys"), CONFIG.WIDTH / 2, 290, { size: 7, align: "center", color: "d" });
    text(ctx, t("select.tap"), CONFIG.WIDTH / 2, 302, { size: 7, align: "center", color: "e" });
    const b = backButtonRect();
    drawPanel(ctx, b, "e");
    text(ctx, t("select.back"), b.x + b.w / 2, b.y + 11, { size: 7, align: "center", color: "d" });
    juice.draw(ctx);
  },
  tap(x, y) {
    if (inRect(x, y, backButtonRect())) { goTitle(); return; }
    for (let i = 0; i < DATA.stages.length; i++) if (inRect(x, y, stageRect(i))) { menuCursor = i; tryStartStage(i); }
  },
};

function goSelect() {
  scene = "select";
  menuCursor = Math.min(save.cleared, DATA.stages.length - 1);
}

function tryStartStage(i) {
  if (stageUnlocked(i)) startStage(i);
  else if (stageReached(i)) { openUnlock(i); juice.play("cursor"); }   // 前をクリアしてあり、広告で開くステージ
  else juice.play("locked");
}
function goTitle() {
  scene = "title";
  juice.play("back");
}

"use strict";

// ===== 場面: タイトル（後ろで主人公を走らせておく） =====
// 使うもの: CONFIG・game・player・input・drawWorld（world/stage_view.js）・goSelect（scenes/select.js）・t と nextLang（core/lang.js）・ui/

const titleScene = {
  update(dt) {
    game.z += CONFIG.RUN_SPEED * dt; player.t += dt;
    if (input.justPressed("lang")) switchLang();
    else if (input.justPressed("action")) goSelect();
  },
  draw(ctx) {
    drawWorld(ctx);
    ctx.globalAlpha = 0.35; ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT); ctx.globalAlpha = 1;
    text(ctx, "GO AHEAD", CONFIG.WIDTH / 2, 110, { size: 26, bold: true, align: "center", color: "2", outline: 4 });
    text(ctx, t("title.tagline"), CONFIG.WIDTH / 2, 128, { size: 8, align: "center", outline: 2 });
    if (Math.floor(performance.now() / 500) % 2 === 0) {
      text(ctx, t("title.start"), CONFIG.WIDTH / 2, 290, { size: 9, align: "center", color: "1", outline: 2 });
    }
    const b = langButtonRect();
    drawPanel(ctx, b, "e");
    text(ctx, t("lang.button"), b.x + b.w / 2, b.y + 10, { size: 7, align: "center", color: "d" });
    juice.draw(ctx);
  },
  tap(x, y) {
    if (inRect(x, y, langButtonRect())) switchLang();
    else goSelect();
  },
};

function switchLang() {
  nextLang();
  juice.play("cursor");
}

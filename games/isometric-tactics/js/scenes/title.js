"use strict";

// ===== 場面: タイトル（後ろで 1 ステージ目の戦場をゆっくり流す）。Godot では title.tscn =====
// 使うもの: CONFIG・cam（state.js）・input・drawBattleBase（scenes/battle.js）・goSelect（scenes/select.js）・text（core/util.js）

const titleScene = {
  update(dt) {
    cam.x += 10 * dt; cam.y += 4 * dt;
    if (input.justPressed("action") || input.justPressed("menu") || input.justPressed("cancel")) goSelect();
  },
  draw(ctx) {
    drawBattleBase(ctx, false);
    ctx.fillStyle = "rgba(10,10,20,0.55)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    text(ctx, "ISOMETRIC TACTICS", CONFIG.WIDTH / 2, 100, { size: 30, bold: true, align: "center", color: "2", outline: 5 });
    text(ctx, "― 盤上の戦記 ―", CONFIG.WIDTH / 2, 122, { size: 10, align: "center", outline: 3 });
    if (Math.floor(performance.now() / 500) % 2 === 0) {
      text(ctx, "クリック / Enter でスタート", CONFIG.WIDTH / 2, 200, { size: 9, align: "center", outline: 3 });
    }
  },
  tap() { goSelect(); },
};

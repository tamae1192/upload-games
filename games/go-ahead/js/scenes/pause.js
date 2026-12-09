"use strict";

// ===== 場面: ポーズ（ゲームは止まる）。つづける・ステージ選択へ。Esc でもつづける =====
// 使うもの: scene と menuCursor と game（state.js）・goSelect（scenes/select.js）・drawPlayBase（scenes/play.js）・ui/

const PAUSE_ITEMS = ["pause.resume", "pause.to_select"];   // data/text.json の文の名前

// プレイ・レベルアップ・入れ替えの場面から開く。閉じたら元の場面とカーソルに戻す
function openPause() {
  game.paused = { scene, cursor: menuCursor };
  scene = "pause";
  menuCursor = 0;
  juice.play("pause_open");
}
function closePause() {
  scene = game.paused.scene;
  menuCursor = game.paused.cursor;
  game.paused = null;
  juice.play("pause_close");
}
function choosePause(i) {
  if (i === 0) closePause();
  else { game.paused = null; goSelect(); }
}

const pauseScene = {
  update(dt) {
    if (input.justPressed("menu")) { closePause(); return; }
    moveCursor(PAUSE_ITEMS.length);
    if (input.justPressed("action")) choosePause(menuCursor);
  },
  draw(ctx) {
    drawPlayBase(ctx);
    dim(ctx, 0.7);
    text(ctx, t("pause.title"), CONFIG.WIDTH / 2, 100, { size: 14, bold: true, align: "center", outline: 3 });
    PAUSE_ITEMS.forEach((label, i) => {
      const r = pauseItemRect(i), on = menuCursor === i;
      drawPanel(ctx, r, on ? "2" : "e");
      text(ctx, t(label), r.x + r.w / 2, r.y + 17, { size: 9, bold: on, align: "center", color: on ? "2" : "1" });
    });
    text(ctx, t("pause.esc"), CONFIG.WIDTH / 2, 200, { size: 7, align: "center", color: "d" });
  },
  tap(x, y) {
    if (inRect(x, y, menuButtonRect())) { closePause(); return; }
    PAUSE_ITEMS.forEach((_, i) => { if (inRect(x, y, pauseItemRect(i))) choosePause(i); });
  },
};

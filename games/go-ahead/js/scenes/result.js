"use strict";

// ===== 場面: クリア・ゲームオーバー（GAMEOVER_LOCK_SEC の間は押しても進まない） =====
// 使うもの: CONFIG・game・goSelect（scenes/select.js）・platform（core/platform.js）・player・scoreNow と bestScore（progression/score.js）・drawPlayBase（scenes/play.js）・ui/widgets.js

// next: 押したあとに行く場面
function makeResultScene(title, color, next) {
  return {
    update(dt) {
      game.lockT -= dt;
      if (game.lockT <= 0 && (input.justPressed("action") || input.justPressed("menu"))) next();
    },
    draw(ctx) { drawPlayBase(ctx); drawResult(ctx, title, color); },
    tap() { if (game.lockT <= 0) next(); },
  };
}
const clearScene = makeResultScene("STAGE CLEAR!", "2", goSelect);

// ゲームオーバー: 1 ステージに 1 回だけ、広告を見てその場で復活できる（docs/detail/ads.md）。もう使ったら、押すとステージ選択へ
const gameoverPlain = makeResultScene("GAME OVER", "4", goSelect);
function canRevive() { return !game.revived; }
function reviveItems() { return [{ id: "revive", label: platform.busy ? "…" : t("revive.watch") }, { id: "select", label: t("revive.no") }]; }
function chooseRevive(i) {
  if (game.lockT > 0 || platform.busy) return;
  if (reviveItems()[i].id === "select") { goSelect(); return; }
  juice.play("offer_choose");
  platform.rewarded(ok => {
    if (!ok) { game.reviveMsg = "unlock.failed"; juice.play("locked"); return; }
    revivePlayer();
  });
}
function revivePlayer() {
  game.revived = true; game.reviveMsg = "";
  player.hp = player.maxHp;
  player.inv = CONFIG.REVIVE_INVINCIBLE_SEC;
  game.enemyShots = [];   // 復活した瞬間に当たらないように、飛んでいる敵の弾は消す
  scene = "play";
  juice.flash("2"); juice.play("level_up");
}
const gameoverScene = {
  update(dt) {
    if (!canRevive()) { gameoverPlain.update(dt); return; }
    game.lockT -= dt;
    if (game.lockT > 0 || platform.busy) return;
    moveCursor(reviveItems().length);
    if (input.justPressed("action")) chooseRevive(menuCursor);
    else if (input.justPressed("menu")) goSelect();
  },
  draw(ctx) {
    drawPlayBase(ctx); drawResult(ctx, "GAME OVER", "4");
    if (!canRevive() || game.lockT > 0) return;
    reviveItems().forEach((item, i) => {
      const r = reviveItemRect(i), on = menuCursor === i;
      drawPanel(ctx, r, on ? "2" : "e");
      text(ctx, item.label, r.x + r.w / 2, r.y + 15, { size: 8, bold: on, align: "center", color: on ? "2" : "1" });
    });
    if (game.reviveMsg) text(ctx, t(game.reviveMsg), CONFIG.WIDTH / 2, 268, { size: 7, align: "center", color: "c", outline: 2 });
  },
  tap(x, y) {
    if (!canRevive()) { gameoverPlain.tap(x, y); return; }
    reviveItems().forEach((_, i) => { if (inRect(x, y, reviveItemRect(i))) { menuCursor = i; chooseRevive(i); } });
  },
};

function drawResult(ctx, title, color) {
  dim(ctx, 0.7);
  text(ctx, title, CONFIG.WIDTH / 2, 110, { size: 18, bold: true, align: "center", color, outline: 3 });
  text(ctx, `${loc(game.stage, "name")}  Lv${game.level}`, CONFIG.WIDTH / 2, 130, { size: 8, align: "center" });
  text(ctx, t("result.distance", { m: Math.floor(game.z) }), CONFIG.WIDTH / 2, 142, { size: 8, align: "center" });
  if (game.hpBonus) text(ctx, t("result.hp_bonus", { bonus: game.hpBonus }), CONFIG.WIDTH / 2, 154, { size: 7, align: "center", color: "c" });
  text(ctx, `SCORE ${scoreNow()}`, CONFIG.WIDTH / 2, 172, { size: 12, bold: true, align: "center", color: "2", outline: 2 });
  if (game.newRecord) text(ctx, "NEW RECORD!", CONFIG.WIDTH / 2, 186, { size: 8, bold: true, align: "center", color: Math.floor(performance.now() / 150) % 2 ? "3" : "1", outline: 2 });
  else text(ctx, t("result.best", { score: bestScore(game.stageIndex) }), CONFIG.WIDTH / 2, 186, { size: 7, align: "center", color: "d" });
  if (game.lockT <= 0 && !(scene === "gameover" && canRevive())) text(ctx, t("result.to_select"), CONFIG.WIDTH / 2, 208, { size: 8, align: "center", color: "2" });
}

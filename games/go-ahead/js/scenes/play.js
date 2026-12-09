"use strict";

// ===== 場面: プレイ（走る・ボス戦）。レベルアップ・入れ替え・結果の場面も、この画面の上に重ねて描く =====
// 使うもの: ほぼ全部（game・player・spawner・hazardSpawner・weapons・boss・敵・攻撃・演出・HUD・保存・スコア）

const playScene = {
  update(dt) {
    if (input.justPressed("menu")) { openPause(); return; }
    game.t += dt;
    hud.update(dt);
    if (game.banner) { game.banner.t -= dt; if (game.banner.t <= 0) game.banner = null; }
    if (game.phase === "run") {
      game.z += runSpeed() * dt;
      spawner.update(dt);
      hazardSpawner.update(dt);
      if (game.z >= game.stage.length) startBoss();
    }
    player.update(dt);
    weapons.update(dt);
    boss.update(dt);
    for (const list of [game.hazards, game.enemies, game.shots, game.enemyShots, game.gems, game.effects]) for (const o of list) o.update(dt);
    game.enemies = game.enemies.filter(o => !o.dead);
    game.shots = game.shots.filter(o => !o.dead);
    game.enemyShots = game.enemyShots.filter(o => !o.dead);
    game.effects = game.effects.filter(o => !o.dead);
    game.gems = game.gems.filter(o => !o.dead);
    game.hazards = game.hazards.filter(o => !o.dead);
    game.recentT -= dt;
    if (game.recentT <= 0) game.recentKills = 0;

    if (player.hp <= 0) {
      scene = "gameover"; game.lockT = CONFIG.GAMEOVER_LOCK_SEC; menuCursor = 0; game.reviveMsg = "";
      failedStages.add(game.stageIndex);   // 次にこのステージを始めたら「やり直し」
      finishScore(false);
      juice.play("gameover");
      return;
    }
    if (boss.dead) {
      game.clearT -= dt;
      if (game.clearT <= 0) {
        scene = "clear"; game.lockT = CONFIG.GAMEOVER_LOCK_SEC;
        save.cleared = Math.max(save.cleared, game.stageIndex + 1);
        failedStages.delete(game.stageIndex);
        storeCarry();        // 次のステージへ、攻撃 1 つと残りの体力を引き継ぐ
        finishScore(true);   // 保存もする
      }
      return;
    }
    if (game.pendingLevelUps > 0) {
      game.levelUpWait -= dt;
      if (game.levelUpWait <= 0) openLevelUp();
    }
  },
  draw(ctx) { drawPlayBase(ctx); },
  tap(x, y) {
    if (inRect(x, y, menuButtonRect())) { openPause(); return; }
    for (let i = 0; i < 3; i++) if (inRect(x, y, slotRect(i))) { selectSlot(i); hud.pressSlot(i); }
  },
};

// 世界（揺れ付き）・HUD・下のボタン
function drawPlayBase(ctx) {
  const [sx, sy] = juice.shakeOffset();
  ctx.save();
  ctx.beginPath(); ctx.rect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.FIELD_BOTTOM - CONFIG.HUD_HEIGHT); ctx.clip();
  ctx.translate(sx, sy);
  drawWorld(ctx);
  juice.draw(ctx);
  ctx.restore();
  if (scene === "play") { drawMoveHints(ctx); drawBanner(ctx); }
  drawHud(ctx);
  drawSlots(ctx);
}

"use strict";

// ===== 場面: 戦闘（入力を指示にする・一時停止・戻るか聞く窓）。Godot では battle.tscn =====
// 使うもの: CONFIG・game と cam（state.js）・input・juice・hud（ui/hud.js）・updateCamera と lookAt（world/iso.js）・pickTile と pickUnit（world/map_view.js）
//           ・updateUnit（units/unit.js）・updateShots（units/combat.js）・指示（units/orders.js）・描き方（scenes/battle_draw.js）・updateStage（stages/stage.js）
//           ・tileAt（world/map.js）

// 「マップステージに戻りますか？」の窓（game.quitAsk の間は戦いが止まる）。はいで戻る（このステージの経験値は入らない）
function openQuit() {
  if (game.result) return;
  game.quitAsk = true; menuCursor = 1;
  juice.play("ui_open");
}
function chooseQuit(j) {
  game.quitAsk = false;
  if (j === 0) goSelect();
  else juice.play("ui_back");
}
function togglePause() {
  game.paused = !game.paused;
  juice.play(game.paused ? "pause" : "resume");
}

const battleScene = {
  update(dt, realDt) {
    if (game.quitAsk) {   // 窓の間は、窓のボタンだけ
      if (input.justPressed("left") || input.justPressed("right")) menuCursor = 1 - menuCursor;
      if (input.justPressed("action")) chooseQuit(menuCursor);
      else if (input.justPressed("cancel") || input.justPressed("menu")) chooseQuit(1);
      return;
    }
    hud.updateTouch(realDt);
    updateCamera(realDt, (x, y) => hud.blocked(x, y));
    if (input.justPressed("menu") && !game.result) togglePause();
    if (input.justPressed("cancel") && !game.result) cancelOrder();
    if (input.justPressed("skill") && !game.result) useSkill();
    if (input.justPressed("magic") && !game.result) toggleAim("magic");
    if (input.justPressed("heal") && !game.result) toggleAim("heal");
    for (let n = 1; n <= 9; n++) if (input.justPressed("squad_" + n) && !game.result) selectSquad(n - 1);
    if (game.aim && !aimUnits().length) game.aim = null;
    if (game.marker) game.marker.t -= realDt;
    if (game.paused) return;
    dt *= CONFIG.BATTLE_SPEED;   // 戦いの時間の進み（ユニット・矢・魔法・きっかけの秒数）。カメラと画面の操作は realDt のまま
    game.t += dt;
    for (const u of game.units) updateUnit(u, dt);
    updateShots(dt);
    updateTraps(dt);
    updateSpins(dt);
    updateChests(dt);
    juice.update(dt);
    updateStage(dt);
  },
  draw(ctx) {
    drawBattleBase(ctx);
    hud.draw(ctx);
    if (game.quitAsk) drawQuitWindow(ctx);
    if (game.result) {
      text(ctx, game.result === "clear" ? "勝利！" : "主人公が倒れた……", CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2,
        { size: 20, bold: true, align: "center", outline: 4, color: game.result === "clear" ? "2" : "3" });
    }
  },
  // ドラッグで四角を描いたら、その中の味方を選ぶ（HUD の上から始めたドラッグは無視）
  drag(d) {
    if (game.result || game.quitAsk || hud.blocked(d.x0, d.y0)) return;
    selectInRect(d);
  },
  tap(x, y) {
    if (game.result) return;
    if (game.quitAsk) { for (const j of [0, 1]) if (inRect(x, y, hud.quitRect(j))) chooseQuit(j); return; }
    if (hud.tap(x, y)) return;
    const sel = game.selection.filter(u => !u.dead);
    // 魔法の落とす場所を選んでいる間は、押したマスに魔法を落とす
    if (game.aim === "magic") {
      const t = pickTile(x, y);
      if (t) castAt(magicUnits(), t.x, t.y);
      return;
    }
    // 回復する味方を選んでいる間は、押した味方（ゲストも）を治しに行く
    if (game.aim === "heal") {
      const ally = pickUnit(x, y, u => u.team !== "enemy");
      if (ally) healFor(healerUnits(), ally);
      return;
    }
    // 味方を押したら、その 1 人だけを選ぶ
    const ally = pickUnit(x, y, u => u.team === "ally");
    if (ally) { selectUnit(ally); return; }
    if (!sel.length) return;
    // 敵を押したら、選んでいる全員でその敵を追いかけて攻撃する（倒すか、ほかの敵に攻撃されるまで）
    const foe = pickUnit(x, y, u => u.team === "enemy");
    if (foe) {
      for (const s of sel) { if (kindOf(s).attack === "heal") continue; s.order = foe; s.mode = "attack"; s.spell = null; s.thinkT = 0; s.orderT = CONFIG.ORDER_HOLD_SEC; }
      juice.popup(isoX(foe.x, foe.y), isoY(foe.x, foe.y) - unitHeightPx(foe) - 26, "狙え", "2", 7);
      juice.play("attack_order");
      return;
    }
    // マスを押したら、そこへ歩かせる
    const t = pickTile(x, y);
    if (!t) return;
    const ok = !t.block && moveGroup(sel, t.x, t.y);
    if (ok) for (const s of sel) { s.order = null; s.spell = null; s.healFor = null; s.mode = "move"; s.orderT = CONFIG.ORDER_HOLD_SEC; }   // 歩かせると移動モード（狙いを解く）
    game.marker = { x: t.x, y: t.y, t: 0.6, ok };
    juice.play(ok ? "move_order" : "ui_ng");
  },
};

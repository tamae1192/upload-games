"use strict";

// ===== 場面: 戦闘（味方を選ぶ・移動先を指す・敵を狙わせる・一時停止）。Godot では battle.tscn =====
// 使うもの: CONFIG・game と cam（state.js）・input・juice・hud（ui/hud.js）・updateCamera と applyCamera と lookAt と isoX と isoY と worldToScreen（world/iso.js）
//           ・drawWorld と pickTile と pickUnit（world/map_view.js）・updateUnit と moveTo（units/unit.js）・updateShots（units/combat.js）
//           ・updateStage（stages/stage.js）・tileAt（world/map.js）

function isSelected(u) { return game.selection.includes(u); }
function selectUnits(list) {
  game.selection = list;
  if (list.length) juice.sfx({ type: "square", freq: 880, dur: 0.04, vol: 0.06 });
}
function selectUnit(u) { selectUnits([u]); }

// 顔の列の i 番目のキャラの軍団: 本人と、同じ職業の名無しの仲間（同じ職業の名前のある者が何人かいれば、列の先の者に付く）
function squadOf(i) {
  const lead = hud.faceUnits()[i];
  if (!lead || lead.team !== "ally") return [];
  const head = hud.faceUnits().find(u => u.team === "ally" && u.kind === lead.kind);
  const mobs = head === lead ? game.units.filter(u => u.mob && u.team === "ally" && !u.dead && u.kind === lead.kind) : [];
  return (lead.dead ? [] : [lead]).concat(mobs);
}
// 1〜9 のキー。もう選んでいる軍団をもう一度押すと、そこへ見る所を動かす
function selectSquad(i) {
  const list = squadOf(i);
  if (!list.length) return;
  const same = list.length === game.selection.length && list.every(isSelected);
  if (same) { const u = list[0]; lookAt(u.x, u.y, tileAt(game.map, u.tx, u.ty).h, true); return; }
  game.aim = null;
  selectUnits(list);
}

// 画面の四角（ドラッグ）の中に足もとがある味方を選ぶ。だれもいなければ選んでいたのを外す
function selectInRect(d) {
  const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
  selectUnits(game.units.filter(u => {
    if (u.dead || u.team !== "ally") return false;
    const p = worldToScreen(isoX(u.x, u.y), isoY(u.x, u.y) - unitHeightPx(u) - 6);
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  }));
}

// 選んでいる全員を (x, y) のあたりへ。並び（真ん中からのずれ）を保ったまま動かす
function moveGroup(list, x, y) {
  if (list.length === 1) return moveTo(list[0], x, y);
  const cx = list.reduce((a, u) => a + u.dest.x, 0) / list.length, cy = list.reduce((a, u) => a + u.dest.y, 0) / list.length;
  // 真ん中に近い者から決める（空いたマスの取り合いで外側の者がはみ出すように）
  const order = list.slice().sort((a, b) => dist(a.dest.x, a.dest.y, cx, cy) - dist(b.dest.x, b.dest.y, cx, cy));
  let any = false;
  for (const u of order) {
    const ox = clamp(Math.round(u.dest.x - cx), -CONFIG.GROUP_SPREAD, CONFIG.GROUP_SPREAD);
    const oy = clamp(Math.round(u.dest.y - cy), -CONFIG.GROUP_SPREAD, CONFIG.GROUP_SPREAD);
    const tx = clamp(x + ox, 0, game.map.w - 1), ty = clamp(y + oy, 0, game.map.h - 1);
    if (moveTo(u, tx, ty) || moveTo(u, x, y)) any = true;
  }
  return any;
}
// 魔法: 選んでいる中のメイジ。ボタンで落とす場所を選ぶ状態にし、マスを押すとそこへ（もう一度押すとやめる）
function magicUnits() { return game.selection.filter(u => !u.dead && u.team === "ally" && kindOf(u).attack === "magic"); }
function healerUnits() { return game.selection.filter(u => !u.dead && u.team === "ally" && kindOf(u).attack === "heal"); }
function aimUnits(kind = game.aim) { return kind === "magic" ? magicUnits() : kind === "heal" ? healerUnits() : []; }
// kind: "magic"（落とす場所を選ぶ）・"heal"（治す味方を選ぶ）。同じボタンをもう一度押すとやめる
function toggleAim(kind = "magic") {
  if (!aimUnits(kind).length) return;
  game.aim = game.aim === kind ? null : kind;
  juice.sfx({ type: "square", freq: game.aim ? 990 : 440, dur: 0.05, vol: 0.06 });
}
function castAt(list, x, y) {
  for (const u of list) { u.spell = { x, y }; u.mode = "spell"; u.order = null; u.thinkT = 0; }
  game.aim = null;
  juice.sfx({ type: "triangle", freq: 500, freqEnd: 1000, dur: 0.15, vol: 0.06 });
}
// 回復: 選んでいるヒーラーを、その味方に寄らせて治させる
function healFor(list, ally) {
  for (const u of list) { if (u === ally) continue; u.healFor = ally; u.mode = "heal"; u.thinkT = 0; }
  game.aim = null;
  juice.popup(isoX(ally.x, ally.y), isoY(ally.x, ally.y) - unitHeightPx(ally) - 26, "治す", "c", 7);
  juice.sfx({ type: "triangle", freq: 660, freqEnd: 1320, dur: 0.15, vol: 0.06 });
}

// 技（Q）: 選んでいる中のシーフがマキビシをまき、リオが回転剣で回る（一時停止中も使える）
function useSkill() {
  const a = placeTraps(game.selection), b = doSpins(game.selection);
  if (!a && !b) juice.sfx({ type: "square", freq: 160, dur: 0.12, vol: 0.06 });
}
// やめる（Esc）: 魔法・回復の狙いを選んでいればそれをやめ、なければ選んでいる味方を外す
function cancelOrder() {
  if (game.aim) { game.aim = null; juice.sfx({ type: "square", freq: 440, dur: 0.05, vol: 0.06 }); return; }
  if (game.selection.length) { game.selection = []; juice.sfx({ type: "square", freq: 330, dur: 0.04, vol: 0.06 }); }
}
// 「マップステージに戻りますか？」の窓（game.quitAsk の間は戦いが止まる）。はいで戻る（このステージの経験値は入らない）
function openQuit() {
  if (game.result) return;
  game.quitAsk = true; menuCursor = 1;
  juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 });
}
function chooseQuit(j) {
  game.quitAsk = false;
  if (j === 0) goSelect();
  else juice.sfx({ type: "square", freq: 440, dur: 0.05, vol: 0.06 });
}
function drawQuitWindow(ctx) {
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  const box = { x: CONFIG.WIDTH / 2 - 110, y: 96, w: 220, h: 84 };
  drawPanel(ctx, box, true, "9");
  text(ctx, "マップステージに戻りますか？", CONFIG.WIDTH / 2, box.y + 22, { size: 10, bold: true, align: "center", color: "2", outline: 2 });
  text(ctx, "このステージの経験値は入りません", CONFIG.WIDTH / 2, box.y + 38, { size: 7, align: "center", color: "d" });
  ["はい", "いいえ"].forEach((label, j) => {
    const r = hud.quitRect(j);
    if (input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r)) menuCursor = j;
    drawButton(ctx, r, label, { on: menuCursor === j });
  });
}
function togglePause() {
  game.paused = !game.paused;
  juice.sfx({ type: "square", freq: game.paused ? 440 : 660, dur: 0.06, vol: 0.06 });
}

// 戦場（マップ・ユニット・印）をカメラで描く。会話・結果の場面でも下に敷く
function drawBattleBase(ctx, withMarks = true) {
  const marks = new Map();
  if (withMarks) {
    for (const s of game.selection) {
      for (const p of s.path) marks.set(p.x + "," + p.y, "1");
      marks.set(s.dest.x + "," + s.dest.y, "2");
    }
    const m = input.mouse;
    if (m.inside && !hud.blocked(m.x, m.y)) {
      const t = pickTile(m.x, m.y);
      if (t) marks.set(t.x + "," + t.y, t.block ? "4" : "b");
    }
    if (game.marker && game.marker.t > 0) marks.set(game.marker.x + "," + game.marker.y, game.marker.ok ? "2" : "4");
  }
  ctx.save();
  const [sx, sy] = juice.shakeOffset();
  ctx.translate(sx, sy);
  applyCamera(ctx);
  drawWorld(ctx, marks);
  // 狙わせている敵の印
  const targets = new Set(game.selection.map(s => s.order).filter(o => o && !o.dead));
  if (withMarks) for (const o of targets) {
    const px = isoX(o.x, o.y), py = isoY(o.x, o.y) - unitHeightPx(o);
    ctx.strokeStyle = col("2"); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(px, py, 10, 5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 魔法の落とす場所を選んでいる間: メイジの届く範囲と、マウスの下に落ちる広さ
  if (withMarks && !game.aim) drawSight(ctx);
  if (withMarks && game.aim === "magic") drawAim(ctx);
  if (withMarks && game.aim === "heal") drawHealAim(ctx);
  // ヒーラーが治しに行く味方の印（緑の輪）
  if (withMarks) for (const u of game.units) if (u.healFor && !u.dead && !u.healFor.dead) {
    const f = u.healFor, px = isoX(f.x, f.y), py = isoY(f.x, f.y) - unitHeightPx(f);
    ctx.strokeStyle = col("c"); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(px, py, 10, 5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 指した魔法の落とす場所（歩いている間）
  if (withMarks) for (const u of game.units) if (u.spell && !u.dead) {
    const t = tileAt(game.map, u.spell.x, u.spell.y), px = isoX(u.spell.x, u.spell.y), py = isoY(u.spell.x, u.spell.y, t.h);
    ctx.strokeStyle = col("b"); ctx.lineWidth = 0.8; ctx.setLineDash([2, 2]);
    diamondPath(ctx, px, py, u.radius * CONFIG.TILE_W * 0.75, u.radius * CONFIG.TILE_H * 0.75); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  // ドラッグ中の四角
  const d = input.drag;
  if (withMarks && d && d.moved && !hud.blocked(d.x0, d.y0)) {
    const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
    ctx.fillStyle = "rgba(255,205,117,0.12)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = col("2"); ctx.lineWidth = 0.75; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }
}

// 選んでいる味方の索敵範囲（点線の輪）。この中に敵が来ると自分から向かう
function drawSight(ctx) {
  ctx.save();
  ctx.setLineDash([2, 2]); ctx.lineWidth = 0.5; ctx.strokeStyle = col("1"); ctx.globalAlpha = 0.35;
  for (const u of game.selection) {
    if (u.dead || kindOf(u).attack === "heal") continue;
    const px = isoX(u.x, u.y), py = isoY(u.x, u.y) - unitHeightPx(u) + 0.5, R = sightRange(u);
    ctx.beginPath(); ctx.ellipse(px, py, R * CONFIG.TILE_W / Math.SQRT2, R * CONFIG.TILE_H / Math.SQRT2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawAim(ctx) {
  for (const u of magicUnits()) {
    const px = isoX(u.x, u.y), py = isoY(u.x, u.y) - unitHeightPx(u) + 0.5, R = u.range;
    ctx.strokeStyle = col("b"); ctx.lineWidth = 0.6; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.ellipse(px, py, R * CONFIG.TILE_W / Math.SQRT2, R * CONFIG.TILE_H / Math.SQRT2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const m = input.mouse;
  if (!m.inside || hud.blocked(m.x, m.y)) return;
  const t = pickTile(m.x, m.y), u = magicUnits()[0];
  if (!t || !u) return;
  const px = isoX(t.x, t.y), py = isoY(t.x, t.y, t.h);
  ctx.globalAlpha = 0.3 + 0.1 * Math.sin(performance.now() / 120);
  ctx.fillStyle = col("b");
  diamondPath(ctx, px, py, u.radius * CONFIG.TILE_W * 0.75, u.radius * CONFIG.TILE_H * 0.75); ctx.fill();
  ctx.globalAlpha = 1;
}

// 回復する味方を選んでいる間: ヒーラーの届く範囲と、マウスの下の味方の輪
function drawHealAim(ctx) {
  for (const u of healerUnits()) {
    const px = isoX(u.x, u.y), py = isoY(u.x, u.y) - unitHeightPx(u) + 0.5, R = u.range;
    ctx.strokeStyle = col("c"); ctx.lineWidth = 0.6; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.ellipse(px, py, R * CONFIG.TILE_W / Math.SQRT2, R * CONFIG.TILE_H / Math.SQRT2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const m = input.mouse;
  const ally = m.inside && !hud.blocked(m.x, m.y) && pickUnit(m.x, m.y, u => u.team !== "enemy");
  if (!ally) return;
  const px = isoX(ally.x, ally.y), py = isoY(ally.x, ally.y) - unitHeightPx(ally);
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(performance.now() / 120); ctx.fillStyle = col("c");
  ctx.beginPath(); ctx.ellipse(px, py, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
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
      juice.sfx({ type: "square", freq: 990, dur: 0.05, vol: 0.06 });
      return;
    }
    // マスを押したら、そこへ歩かせる
    const t = pickTile(x, y);
    if (!t) return;
    const ok = !t.block && moveGroup(sel, t.x, t.y);
    if (ok) for (const s of sel) { s.order = null; s.spell = null; s.healFor = null; s.mode = "move"; s.orderT = CONFIG.ORDER_HOLD_SEC; }   // 歩かせると移動モード（狙いを解く）
    game.marker = { x: t.x, y: t.y, t: 0.6, ok };
    juice.sfx(ok ? { type: "square", freq: 660, freqEnd: 880, dur: 0.06, vol: 0.06 } : { type: "square", freq: 160, dur: 0.12, vol: 0.06 });
  },
};

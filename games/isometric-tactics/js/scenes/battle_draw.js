"use strict";

// ===== 戦闘の場面の描き方（戦場・索敵の輪・狙いの印・戻るか聞く窓）。Godot では battle.tscn の見た目の部分 =====
// 使うもの: CONFIG・game と cam（state.js）・input・hud（ui/hud.js）・applyCamera と isoX と isoY（world/iso.js）・drawWorld（world/map_view.js）
//           ・unitHeightPx と kindOf（units/unit.js）・aimUnits と isSelected（units/orders.js）・drawPanel と drawButton（ui/widgets.js）・text と col と inRect（core/util.js）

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

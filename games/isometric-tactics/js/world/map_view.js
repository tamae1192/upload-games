"use strict";

// ===== マップとユニットを描く。マスの指し方（画面の位置 → マス）。Godot では TileMapLayer（y_sort）と local_to_map =====
// 使うもの: CONFIG・game と cam（state.js）・isoX と isoY と screenToWorld と isoToTile（world/iso.js）・tileAt（world/map.js）
//           ・drawSprite と spriteSize と propSheet と drawProp（sprites.js）・drawUnit と drawCastZones と drawShots と diamondPath（units/unit_view.js）・drawSpinsGround と drawSpinsAir（units/spin.js）
//           ・unitHeightPx（units/unit.js）・juice・col（core/util.js）
// マスは細かいので、地形（マスの上面と側面）はステージの始めにまとまりごとの絵にしておき、毎フレームはそれを貼るだけにする。
// 木・岩・ユニットは奥から順に描く。高い段の陰にいるユニットの上には、手前の高いマスだけを描き直す

const terrain = {
  chunks: [],
  build(map) {
    const N = CONFIG.TERRAIN_CHUNK, S = CONFIG.TERRAIN_SCALE, TW = CONFIG.TILE_W / 2, TH = CONFIG.TILE_H / 2, SH = CONFIG.STEP_H;
    this.chunks = [];
    for (let cy = 0; cy < map.h; cy += N) for (let cx = 0; cx < map.w; cx += N) {
      const x1 = Math.min(map.w, cx + N) - 1, y1 = Math.min(map.h, cy + N) - 1;
      let hMax = 0;
      for (let y = cy; y <= y1; y++) for (let x = cx; x <= x1; x++) hMax = Math.max(hMax, tileAt(map, x, y).h);
      // このまとまりが画面のどこを占めるか（左端・右端・上端・下端）
      const left = isoX(cx, y1) - TW, right = isoX(x1, cy) + TW;
      const top = isoY(cx, cy, hMax) - TH, bottom = isoY(x1, y1) + TH + 2;
      const c = document.createElement("canvas");
      c.width = Math.ceil((right - left) * S); c.height = Math.ceil((bottom - top) * S);
      const g = c.getContext("2d");
      g.setTransform(S, 0, 0, S, -left * S, -top * S);
      for (let d = cx + cy; d <= x1 + y1; d++) {
        for (let x = Math.max(cx, d - y1); x <= Math.min(x1, d - cy); x++) drawTileFaces(g, tileAt(map, x, d - x), map);
      }
      this.chunks.push({ img: c, x: left, y: top, w: right - left, h: bottom - top, d: cx + cy });
    }
    this.chunks.sort((a, b) => a.d - b.d);
  },
  draw(ctx) {
    const tl = screenToWorld(0, 0), br = screenToWorld(CONFIG.WIDTH, CONFIG.HEIGHT);
    for (const c of this.chunks) {
      if (c.x > br.x || c.x + c.w < tl.x || c.y > br.y || c.y + c.h < tl.y) continue;
      ctx.drawImage(c.img, c.x, c.y, c.w, c.h);
    }
  },
};

// マスの上面と側面。側面は、手前のマスより高い分だけ描く
function drawTileFaces(ctx, t, map) {
  const TW = CONFIG.TILE_W / 2, TH = CONFIG.TILE_H / 2, SH = CONFIG.STEP_H;
  const px = isoX(t.x, t.y), py = isoY(t.x, t.y, t.h);
  const hl = (tileAt(map, t.x, t.y + 1) || { h: 0 }).h, hr = (tileAt(map, t.x + 1, t.y) || { h: 0 }).h;
  const dl = (t.h - Math.min(hl, t.h)) * SH + (t.y === map.h - 1 ? 2 : 0), dr = (t.h - Math.min(hr, t.h)) * SH + (t.x === map.w - 1 ? 2 : 0);
  if (dl > 0) {
    ctx.fillStyle = t.colLeft;
    ctx.beginPath(); ctx.moveTo(px - TW, py); ctx.lineTo(px, py + TH); ctx.lineTo(px, py + TH + dl); ctx.lineTo(px - TW, py + dl); ctx.closePath(); ctx.fill();
  }
  if (dr > 0) {
    ctx.fillStyle = t.colRight;
    ctx.beginPath(); ctx.moveTo(px, py + TH); ctx.lineTo(px + TW, py); ctx.lineTo(px + TW, py + dr); ctx.lineTo(px, py + TH + dr); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = t.colTop;
  ctx.beginPath(); ctx.moveTo(px, py - TH - 0.05); ctx.lineTo(px + TW + 0.05, py); ctx.lineTo(px, py + TH + 0.05); ctx.lineTo(px - TW - 0.05, py); ctx.closePath(); ctx.fill();
  // マス目の線（4 マスごとに少し濃く）
  ctx.strokeStyle = (t.x % 4 === 0 || t.y % 4 === 0) ? "rgba(0,0,0,0.13)" : "rgba(0,0,0,0.05)";
  ctx.lineWidth = 0.3;
  ctx.beginPath(); ctx.moveTo(px - TW, py); ctx.lineTo(px, py - TH); ctx.lineTo(px + TW, py); ctx.stroke();
}

// marks: マスの上面に重ねる印 Map<"x,y", 色>
function drawWorld(ctx, marks = new Map()) {
  const map = game.map, TW = CONFIG.TILE_W / 2, TH = CONFIG.TILE_H / 2;
  terrain.draw(ctx);
  // 印（マウスの下・道・行き先）
  for (const [key, c] of marks) {
    const [x, y] = key.split(",").map(Number), t = tileAt(map, x, y);
    if (!t) continue;
    ctx.globalAlpha = 0.55; ctx.fillStyle = col(c);
    diamondPath(ctx, isoX(x, y), isoY(x, y, t.h), TW, TH); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawTraps(ctx);
  drawSpinsGround(ctx);
  drawCastZones(ctx);
  // 木・岩・ユニットを奥から順に
  const tl = screenToWorld(0, 0), br = screenToWorld(CONFIG.WIDTH, CONFIG.HEIGHT), m = 24;
  const onScreen = (px, py) => px > tl.x - m && px < br.x + m && py > tl.y - m && py < br.y + m * 2;
  const list = [];
  for (const t of map.decos) {
    const px = isoX(t.x, t.y), py = isoY(t.x, t.y, t.h);
    if (onScreen(px, py)) list.push({ d: t.x + t.y, deco: t, px, py });
  }
  for (const c of game.chests || []) {
    const px = isoX(c.x, c.y), py = isoY(c.x, c.y, tileAt(map, c.x, c.y).h);
    if (onScreen(px, py)) list.push({ d: c.x + c.y - 0.01, chest: c, px, py });
  }
  for (const u of game.units) {
    if (u.dead && u.deadT > CONFIG.DEATH_FADE_SEC) continue;
    const px = isoX(u.x, u.y), py = isoY(u.x, u.y) - unitHeightPx(u);
    if (onScreen(px, py)) list.push({ d: u.x + u.y + 0.01, unit: u, px, py });
  }
  list.sort((a, b) => a.d - b.d);
  for (const it of list) {
    if (it.deco) {
      const img = propSheet();
      if (img) drawProp(ctx, img, it.deco.deco, it.deco.x, it.deco.y, it.px, it.py + 1);
      else {
        const { w, h } = spriteSize(it.deco.deco);
        drawSprite(ctx, it.deco.deco, it.px - w / 2, it.py - h + (it.deco.deco === "rock" ? 2 : 1));
      }
    } else if (it.chest) drawChest(ctx, it.chest, it.px, it.py);
    else {
      drawUnit(ctx, it.unit);
      drawOccluders(ctx, it.unit);
    }
  }
  drawShots(ctx);
  drawSpinsAir(ctx);
  juice.draw(ctx);
}

// ユニットより手前で、ユニットの足もとより高いマスを描き直す（崖や壁の陰に隠れるように）
function drawOccluders(ctx, u) {
  const map = game.map, ux = Math.round(u.x), uy = Math.round(u.y), uh = unitHeightPx(u) / CONFIG.STEP_H;
  const R = 6;
  for (let dy = 0; dy <= R; dy++) for (let dx = 0; dx <= R; dx++) {
    if (dx + dy === 0 || Math.abs(dx - dy) > 3) continue;   // 真下の方向（画面で手前）だけ
    const t = tileAt(map, ux + dx, uy + dy);
    if (t && t.h > uh + 0.5 && (t.h - uh) * CONFIG.STEP_H > (dx + dy) * CONFIG.TILE_H / 2) drawTileFaces(ctx, t, map);
  }
}

// 画面の位置 (sx, sy) にある、いちばん手前のマス（段の上面で判定する）
function pickTile(sx, sy) {
  const map = game.map, w = screenToWorld(sx, sy);
  let best = null;
  for (let h = map.maxH; h >= 0; h--) {
    const p = isoToTile(w.x, w.y + h * CONFIG.STEP_H), t = tileAt(map, Math.round(p.x), Math.round(p.y));
    if (t && t.h === h && (!best || t.x + t.y > best.x + best.y)) best = t;
  }
  return best;
}

// 画面の位置にいるユニット（いちばん手前）。filter で絞る
function pickUnit(sx, sy, filter = () => true) {
  const w = screenToWorld(sx, sy);
  let best = null;
  for (const u of game.units) {
    if (u.dead || !filter(u)) continue;
    const px = isoX(u.x, u.y), py = isoY(u.x, u.y) - unitHeightPx(u), s = u.scale;
    if (w.x >= px - 7 * s && w.x <= px + 7 * s && w.y >= py - 16 * s && w.y <= py + 4 && (!best || u.x + u.y > best.x + best.y)) best = u;
  }
  return best;
}

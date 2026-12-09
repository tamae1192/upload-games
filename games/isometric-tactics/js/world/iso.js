"use strict";

// ===== クォータービューの座標とカメラ。Godot では TileMapLayer（isometric）と Camera2D =====
// 使うもの: CONFIG・cam と game（state.js）・input・clamp（core/util.js）
// マス (x, y) の真ん中・高さ h の段の上が、マップの上の画面座標 (isoX, isoY) になる

function isoX(x, y) { return (x - y) * CONFIG.TILE_W / 2; }
function isoY(x, y, h = 0) { return (x + y) * CONFIG.TILE_H / 2 - h * CONFIG.STEP_H; }

// マップの上の座標 ⇄ 画面の座標
function worldToScreen(px, py) {
  return { x: (px - cam.x) * cam.zoom + CONFIG.WIDTH / 2, y: (py - cam.y) * cam.zoom + CONFIG.HEIGHT / 2 };
}
function screenToWorld(sx, sy) {
  return { x: (sx - CONFIG.WIDTH / 2) / cam.zoom + cam.x, y: (sy - CONFIG.HEIGHT / 2) / cam.zoom + cam.y };
}
// 高さのない平らな面の上で、画面座標 → マス（小数）
function isoToTile(px, py) {
  const a = px / (CONFIG.TILE_W / 2), b = py / (CONFIG.TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

function applyCamera(ctx) {
  ctx.translate(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

// マスの上にカメラを向ける。smooth なら少しずつ寄る
function lookAt(x, y, h = 0, smooth = false) {
  const gx = isoX(x, y), gy = isoY(x, y, h);
  if (smooth) cam.goal = { x: gx, y: gy };
  else { cam.x = gx; cam.y = gy; cam.goal = null; }
}

// realDt: 実際に過ぎた秒（一時停止の間もカメラは動かす）。blocked(x, y): その位置が HUD の上なら true
function updateCamera(realDt, blocked) {
  // 拡大・縮小（マウスの下の地点がずれないように）
  if (input.wheel) {
    const m = input.mouse.inside && !input.touch ? input.mouse : { x: CONFIG.WIDTH / 2, y: CONFIG.HEIGHT / 2 };
    const before = screenToWorld(m.x, m.y);
    cam.zoom = clamp(cam.zoom * Math.exp(-input.wheel * CONFIG.ZOOM_WHEEL), CONFIG.ZOOM_MIN, CONFIG.ZOOM_MAX);
    const after = screenToWorld(m.x, m.y);
    cam.x += before.x - after.x; cam.y += before.y - after.y;
  }
  // WASD・矢印キーで動く
  const kx = (input.isDown("right") ? 1 : 0) - (input.isDown("left") ? 1 : 0);
  const ky = (input.isDown("down") ? 1 : 0) - (input.isDown("up") ? 1 : 0);
  if (kx || ky) {
    cam.goal = null;
    cam.x += kx * CONFIG.KEY_PAN_SPEED / cam.zoom * realDt;
    cam.y += ky * CONFIG.KEY_PAN_SPEED / cam.zoom * realDt;
  }
  // 画面の端に寄せると動く（マウスのときだけ）
  const m = input.mouse, E = CONFIG.EDGE_PX;
  if (m.inside && !input.touch && !blocked(m.x, m.y)) {
    const dx = (m.x >= CONFIG.WIDTH - E ? 1 : 0) - (m.x < E ? 1 : 0);
    const dy = (m.y >= CONFIG.HEIGHT - E ? 1 : 0) - (m.y < E ? 1 : 0);
    if (dx || dy) {
      cam.goal = null;
      cam.x += dx * CONFIG.EDGE_SPEED / cam.zoom * realDt;
      cam.y += dy * CONFIG.EDGE_SPEED / cam.zoom * realDt;
    }
  }
  if (cam.goal) {
    const k = 1 - Math.exp(-CONFIG.CAM_FOLLOW * realDt);
    cam.x += (cam.goal.x - cam.x) * k; cam.y += (cam.goal.y - cam.y) * k;
    if (Math.abs(cam.goal.x - cam.x) + Math.abs(cam.goal.y - cam.y) < 0.5) cam.goal = null;
  }
  // マップの外へ行きすぎない
  const map = game.map;
  if (map) {
    cam.x = clamp(cam.x, isoX(0, map.h - 1), isoX(map.w - 1, 0));
    cam.y = clamp(cam.y, isoY(0, 0, map.maxH), isoY(map.w - 1, map.h - 1));
  }
}

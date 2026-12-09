"use strict";

// ===== 道・空・景色を描き、物を遠い順に並べて描く（Godot では world.tscn） =====
// 使うもの: CONFIG・game と scene（state.js）・cam と project など（world/projection.js）・player・boss・敵・トゲ（hazards/）・攻撃・effects/

function drawGround(ctx) {
  const c = game.stage.colors, W = CONFIG.WIDTH;
  const g = ctx.createLinearGradient(0, CONFIG.HUD_HEIGHT, 0, CONFIG.HORIZON_Y);
  g.addColorStop(0, col(c.sky[0])); g.addColorStop(1, col(c.sky[1]));
  ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, CONFIG.HORIZON_Y + 11);
  for (let y = Math.floor(CONFIG.HORIZON_Y) + 1; y < CONFIG.FIELD_BOTTOM + 10; y++) {
    const dz = CONFIG.CAM_HEIGHT * CONFIG.FOCAL / (y + 0.5 - CONFIG.HORIZON_Y);
    const s = CONFIG.FOCAL / dz;
    const alt = dz > CONFIG.DRAW_DIST ? 0 : Math.floor((cam.z + dz) / CONFIG.STRIPE_LEN) & 1;   // 遠くは縞をやめてちらつきを防ぐ
    ctx.fillStyle = col(c.ground[alt]); ctx.fillRect(-10, y, W + 20, 1);
    const half = CONFIG.ROAD_HALF_WIDTH * s, cx = W / 2, ew = Math.max(0.6, 0.07 * s);
    ctx.fillStyle = col(c.road[alt]); ctx.fillRect(cx - half, y, half * 2, 1);
    ctx.fillStyle = col(c.edge); ctx.fillRect(cx - half - ew, y, ew, 1); ctx.fillRect(cx + half, y, ew, 1);
  }
}
function drawWorld(ctx) {
  drawGround(ctx);
  boss.drawWarnings(ctx);
  const list = [];
  const gap = CONFIG.DECOR_GAP;
  for (let k = Math.ceil((cam.z + 2) / gap); k * gap < cam.z + CONFIG.DRAW_DIST; k++) {
    for (const side of [-1, 1]) {
      const x = side * (CONFIG.ROAD_HALF_WIDTH + CONFIG.DECOR_OFFSET + hash(k * 2 + side) * 0.8), z = k * gap;
      list.push({ z, draw: () => drawWorldSprite(ctx, game.stage.decor, x, z) });
    }
  }
  if (scene !== "title") {
    for (const o of [...game.hazards, ...game.gems, ...game.enemies, ...game.shots, ...game.enemyShots]) list.push({ z: o.z, draw: () => o.draw(ctx) });
    if (boss.active) list.push({ z: boss.z, draw: () => boss.draw(ctx) });
  }
  list.push({ z: game.z, draw: () => player.draw(ctx) });
  list.sort((a, b) => b.z - a.z);   // 遠いものから描く（Godot では y_sort か z_index）
  for (const o of list) o.draw();
  for (const ef of game.effects) ef.draw(ctx);
}

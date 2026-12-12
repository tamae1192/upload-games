"use strict";

// ===== 戦場の宝箱。ステージの chests に [x, y, 物の id] で置く。味方が近づくと開き、中の物はクリアしたら持ち帰る。Godot では chest.tscn =====
// 使うもの: CONFIG・STAGES・game（state.js）・save（core/save.js）・tileAt（world/map.js）・isoX と isoY（world/iso.js）・juice・ITEMS（items/items.js）
//           ・drawSprite（sprites.js）・text（core/util.js）
// 開けた宝箱は save.chests に「面の番号-何個目」で残る（クリアしたときだけ）。開けてある宝箱は、もう置かない

function chestKey(i, k) { return `${i}-${k}`; }
function placeChests(i) {
  game.chests = [];
  game.loot = [];   // このステージで開けた宝箱の中身（クリアで持ち帰る）
  (STAGES[i].chests || []).forEach(([x, y, item], k) => {
    if (save.chests.includes(chestKey(i, k))) return;
    const t = tileAt(game.map, x, y);
    if (t.block) { t.block = false; t.deco = null; game.map.decos = game.map.decos.filter(d => d !== t); }
    game.chests.push({ x, y, item, key: chestKey(i, k), open: false, openT: 0 });
  });
}
function updateChests(dt) {
  for (const c of game.chests) {
    if (c.open) { c.openT += dt; continue; }
    const by = game.units.find(u => !u.dead && u.team !== "enemy" && Math.hypot(u.x - c.x, u.y - c.y) <= CONFIG.CHEST_OPEN_R);
    if (!by) continue;
    c.open = true; c.openT = 0;
    game.loot.push({ item: c.item, key: c.key });
    const h = tileAt(game.map, c.x, c.y).h, px = isoX(c.x, c.y), py = isoY(c.x, c.y, h);
    juice.burst(px, py - 6, "2", 16);
    juice.sfx({ type: "square", freq: 660, dur: 0.08, vol: 0.08 });
    juice.sfx({ type: "square", freq: 880, dur: 0.08, vol: 0.08, delay: 0.08 });
    juice.sfx({ type: "square", freq: 1320, dur: 0.25, vol: 0.08, delay: 0.16 });
  }
}
// 宝箱を 1 つ描く（px, py は足もと）。閉じている間はときどき光り、開けたら中の物の絵と名前が浮かんで消える
function drawChest(ctx, c, px, py) {
  drawSprite(ctx, c.open ? "chest_open" : "chest", Math.round(px - 6), Math.round(py - 9));
  if (!c.open) {
    const t = (performance.now() / 1000 + c.x * 0.37) % CONFIG.CHEST_SHINE_SEC;
    if (t < 0.3) { ctx.globalAlpha = 1 - t / 0.3; ctx.fillStyle = "#fff"; ctx.fillRect(px + 3, py - 8, 1, 3); ctx.fillRect(px + 2, py - 7, 3, 1); ctx.globalAlpha = 1; }
    return;
  }
  if (c.openT > CONFIG.CHEST_FLOAT_SEC) return;
  const k = c.openT / CONFIG.CHEST_FLOAT_SEC, y = py - 14 - k * 14;
  ctx.globalAlpha = Math.min(1, (1 - k) * 2);
  drawSprite(ctx, ITEMS[c.item].icon, Math.round(px - 4), Math.round(y - 8));
  text(ctx, L("{0}を見つけた！", L(ITEMS[c.item].name)), px, y - 11, { size: 7, bold: true, align: "center", outline: 2, color: "2" });
  ctx.globalAlpha = 1;
}

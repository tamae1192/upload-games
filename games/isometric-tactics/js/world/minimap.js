"use strict";

// ===== 右下の小さな全体地図。押した所へカメラが飛ぶ。Godot では SubViewport か TextureRect + _draw() =====
// 使うもの: CONFIG・game と cam（state.js）・isoX と isoY と screenToWorld（world/iso.js）・tileAt（world/map.js）・col と roundRect（core/util.js）

const minimap = {
  image: null, rect: null, scale: 1, minX: 0, minY: 0, ox: 0, oy: 0,
  // ステージを始めるときに 1 回だけ、地形を小さな絵にしておく
  build(map) {
    const TW = CONFIG.TILE_W / 2, TH = CONFIG.TILE_H / 2, RS = CONFIG.RENDER_SCALE;
    this.minX = isoX(0, map.h - 1) - TW; const maxX = isoX(map.w - 1, 0) + TW;
    this.minY = isoY(0, 0, map.maxH) - TH; const maxY = isoY(map.w - 1, map.h - 1) + TH;
    this.scale = Math.min(CONFIG.MINI_W / (maxX - this.minX), CONFIG.MINI_H / (maxY - this.minY));
    this.rect = { x: CONFIG.WIDTH - CONFIG.MINI_MARGIN - CONFIG.MINI_W, y: CONFIG.HEIGHT - CONFIG.MINI_MARGIN - CONFIG.MINI_H, w: CONFIG.MINI_W, h: CONFIG.MINI_H };
    this.ox = (CONFIG.MINI_W - (maxX - this.minX) * this.scale) / 2;
    this.oy = (CONFIG.MINI_H - (maxY - this.minY) * this.scale) / 2;
    const c = document.createElement("canvas");
    c.width = CONFIG.MINI_W * RS; c.height = CONFIG.MINI_H * RS;
    const g = c.getContext("2d");
    g.setTransform(RS * this.scale, 0, 0, RS * this.scale, RS * this.ox - this.minX * RS * this.scale, RS * this.oy - this.minY * RS * this.scale);
    for (let d = 0; d <= map.w + map.h - 2; d++) {
      for (let x = Math.max(0, d - map.h + 1); x <= Math.min(map.w - 1, d); x++) {
        const t = tileAt(map, x, d - x), px = isoX(t.x, t.y), py = isoY(t.x, t.y, t.h);
        g.fillStyle = t.deco === "tree" ? col("j") : t.deco === "rock" ? col("l") : t.colTop;
        g.beginPath(); g.moveTo(px, py - TH - 0.5); g.lineTo(px + TW + 0.5, py); g.lineTo(px, py + TH + 0.5); g.lineTo(px - TW - 0.5, py); g.fill();
        if (t.h) { g.fillStyle = t.colRight; g.fillRect(px - TW, py, TW * 2, t.h * CONFIG.STEP_H); }
      }
    }
    this.image = c;
  },
  toMini(px, py) { return { x: this.rect.x + this.ox + (px - this.minX) * this.scale, y: this.rect.y + this.oy + (py - this.minY) * this.scale }; },
  draw(ctx) {
    const r = this.rect;
    ctx.fillStyle = "rgba(0,0,0,0.55)"; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 3); ctx.fill();
    ctx.strokeStyle = col("e"); ctx.lineWidth = 1; ctx.stroke();
    ctx.drawImage(this.image, r.x, r.y, r.w, r.h);
    for (const u of game.units) {
      if (u.dead) continue;
      const p = this.toMini(isoX(u.x, u.y), isoY(u.x, u.y, heightAt(game.map, u.x, u.y)));
      ctx.fillStyle = col(isSelected(u) ? "2" : TEAM_COLOR[u.team]);
      const s = u.boss ? 3 : 2;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    // 今見えている範囲
    const a = screenToWorld(0, 0), b = screenToWorld(CONFIG.WIDTH, CONFIG.HEIGHT);
    const p0 = this.toMini(a.x, a.y), p1 = this.toMini(b.x, b.y);
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.strokeStyle = col("1"); ctx.lineWidth = 0.75; ctx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    ctx.restore();
  },
  // 押した位置が地図の上なら、そこへカメラを動かして true
  tap(x, y) {
    const r = this.rect;
    if (!r || x < r.x - 3 || x > r.x + r.w + 3 || y < r.y - 3 || y > r.y + r.h + 3) return false;
    cam.x = this.minX + (x - r.x - this.ox) / this.scale;
    cam.y = this.minY + (y - r.y - this.oy) / this.scale;
    cam.goal = null;
    return true;
  },
};

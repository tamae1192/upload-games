"use strict";

// ===== 場面: タイトル（後ろで 1 ステージ目の戦場をゆっくり流す）。Godot では title.tscn =====
// 使うもの: CONFIG・cam（state.js）・input・drawBattleBase（scenes/battle.js）・goSelect（scenes/select.js）・text と col（core/util.js）

// タイトルの文字（ロゴ）。小さいキャンバスに 1 回だけ描き、拡大して出す（ドット絵と同じ粗さになる）
// 小さく字間を空けた ISOMETRIC の下に、大きく TACTICS。セリフ体に金のグラデーション・黒い縁・影。左右に飾りの線
let titleLogoCanvas = null;
function titleLogo() {
  if (titleLogoCanvas) return titleLogoCanvas;
  const c = document.createElement("canvas"); c.width = 260; c.height = 72;
  const g = c.getContext("2d"), cx = c.width / 2, serif = 'Georgia, "Times New Roman", serif';
  const gold = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, "#fff6c8"); gr.addColorStop(0.45, "#f6c453"); gr.addColorStop(1, "#b0601c"); return gr; };
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
  // TACTICS
  g.font = `bold 40px ${serif}`; if ("letterSpacing" in g) g.letterSpacing = "3px";
  const by = 64;
  g.fillStyle = "rgba(0,0,0,0.55)"; g.fillText("TACTICS", cx + 2, by + 3);   // 影
  g.strokeStyle = col("0"); g.lineWidth = 5; g.strokeText("TACTICS", cx, by);
  g.fillStyle = gold(by - 30, by); g.fillText("TACTICS", cx, by);
  // ISOMETRIC
  g.font = `bold 11px ${serif}`; if ("letterSpacing" in g) g.letterSpacing = "6px";
  const sy = 20;
  g.strokeStyle = col("0"); g.lineWidth = 3; g.strokeText("ISOMETRIC", cx + 3, sy);
  g.fillStyle = gold(sy - 9, sy); g.fillText("ISOMETRIC", cx + 3, sy);
  // 飾りの線（ISOMETRIC の左右）と、ひし形
  const w = g.measureText("ISOMETRIC").width / 2 + 10;
  for (const s of [-1, 1]) {
    const x0 = cx + s * w, x1 = cx + s * (w + 42), y = sy - 4;
    g.fillStyle = col("0"); g.fillRect(Math.min(x0, x1) - 1, y - 1, Math.abs(x1 - x0) + 2, 3);
    g.fillStyle = "#f6c453"; g.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), 1);
    g.save(); g.translate(x1, y + 0.5); g.rotate(Math.PI / 4);
    g.fillStyle = col("0"); g.fillRect(-3, -3, 6, 6); g.fillStyle = "#f6c453"; g.fillRect(-2, -2, 4, 4);
    g.restore();
  }
  return (titleLogoCanvas = c);
}

const titleScene = {
  update(dt) {
    cam.x += 10 * dt; cam.y += 4 * dt;
    if (input.justPressed("action") || input.justPressed("menu") || input.justPressed("cancel")) goSelect();
  },
  draw(ctx) {
    drawBattleBase(ctx, false);
    ctx.fillStyle = "rgba(10,10,20,0.55)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    const logo = titleLogo();
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(logo, Math.round((CONFIG.WIDTH - logo.width) / 2), 58);
    ctx.restore();
    if (Math.floor(performance.now() / 500) % 2 === 0) {
      keyText(ctx, "クリック / [Enter] でスタート", CONFIG.WIDTH / 2, 200, { size: 9, align: "center", outline: 3 });
    }
  },
  tap() { goSelect(); },
};

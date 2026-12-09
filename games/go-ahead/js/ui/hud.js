"use strict";

// ===== 上の HUD と、プレイ中に重ねて出す文字（ステージ名・操作のヒント）。Godot では hud.tscn =====
// 使うもの: CONFIG・input・game・player・boss・progress（world/stage.js）・scoreNow（progression/score.js）・ui/widgets.js・ui/layout.js

// 時間で動く HUD の見た目（減った分が遅れて縮む・経験値がなめらかに伸びる・ボタンが沈む）
const hud = {
  hpTrail: 1, hpWait: 0, lastHp: 1, bossTrail: 1, bossWait: 0, lastBoss: 1, expShown: 0, slotPress: [0, 0, 0], scoreShown: 0, scoreBump: 0, lastPoints: 0,
  reset() { Object.assign(this, { hpTrail: 1, hpWait: 0, lastHp: 1, bossTrail: 1, bossWait: 0, lastBoss: 1, expShown: 0, slotPress: [0, 0, 0], scoreShown: 0, scoreBump: 0, lastPoints: 0 }); },
  // 減った瞬間から BAR_TRAIL_DELAY 待って、BAR_TRAIL_SPEED で本当の値まで縮む
  trail(cur, last, trail, wait, dt) {
    if (cur < last) wait = CONFIG.BAR_TRAIL_DELAY;
    if (trail < cur) return [cur, 0];
    wait -= dt;
    return [wait <= 0 ? approach(trail, cur, CONFIG.BAR_TRAIL_SPEED * dt) : trail, wait];
  },
  update(dt) {
    const hp = player.hp / player.maxHp;
    [this.hpTrail, this.hpWait] = this.trail(hp, this.lastHp, this.hpTrail, this.hpWait, dt);
    this.lastHp = hp;
    if (boss.active) {
      const b = boss.hp / boss.maxHp;
      [this.bossTrail, this.bossWait] = this.trail(b, this.lastBoss, this.bossTrail, this.bossWait, dt);
      this.lastBoss = b;
    }
    const exp = game.exp / game.expNext;
    this.expShown = exp < this.expShown ? exp : approach(this.expShown, exp, CONFIG.BAR_FILL_SPEED * dt);
    this.slotPress = this.slotPress.map(t => Math.max(0, t - dt));
    // スコアは数字が数え上がるように追いつく（距離の分は 1 ずつ増えるので、そのまま追う）
    const s = scoreNow();
    this.scoreShown = Math.min(s, this.scoreShown + Math.max(1, (s - this.scoreShown) * CONFIG.SCORE_COUNT_SPEED) * dt);
    this.scoreBump = Math.max(0, this.scoreBump - dt);
    if (game.points > this.lastPoints) this.scoreBump = CONFIG.SCORE_BUMP_SEC;   // 点が入った瞬間に弾む（距離の分では弾まない）
    this.lastPoints = game.points;
  },
  pressSlot(i) { this.slotPress[i] = CONFIG.SLOT_PRESS_SEC; },
};

function drawHud(ctx) {
  const H = CONFIG.HUD_HEIGHT, W = CONFIG.WIDTH;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade("9", 0.1)); g.addColorStop(1, shade("0", -0.2));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(115,239,247,0.25)"; ctx.fillRect(0, H - 1, W, 1);           // 下の縁の光
  const sg = ctx.createLinearGradient(0, H, 0, H + 5);                             // ゲーム画面へ落ちる影
  sg.addColorStop(0, "rgba(0,0,0,0.45)"); sg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sg; ctx.fillRect(0, H, W, 5);

  drawSprite(ctx, "heart", 3, 3);
  bar(ctx, 13, 3, 62, 6, player.hp / player.maxHp, "4", { trail: hud.hpTrail });
  text(ctx, `${Math.ceil(player.hp)}`, 79, 9, { size: 7, bold: true, outline: 2 });
  // レベルは金のバッジ
  const bg = ctx.createRadialGradient(7, 14, 0.5, 8, 16, 6);
  bg.addColorStop(0, shade("2", 0.6)); bg.addColorStop(1, shade("3", -0.1));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(8, 16, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade("3", -0.4); ctx.lineWidth = 0.75; ctx.stroke();
  text(ctx, `${game.level}`, 8, 18.5, { size: game.level >= 10 ? 5 : 6, bold: true, align: "center", color: "0" });
  bar(ctx, 16, 14.5, 59, 3.5, hud.expShown, "b", { sheen: true });
  if (game.phase === "boss") {
    text(ctx, loc(boss.def, "name"), 156, 9, { size: 7, bold: true, align: "right", color: "3", outline: 2 });
    bar(ctx, 94, 12.5, 62, 6, boss.hp / boss.maxHp, "4", { trail: hud.bossTrail, ticks: 10 });
  } else {
    text(ctx, loc(game.stage, "name"), 156, 9, { size: 7, align: "right", color: "d", outline: 2 });
    bar(ctx, 94, 14, 54, 4, progress(), "2", { sheen: true });
    text(ctx, "👑", 157, 20, { size: 7, align: "right" });
  }
  drawMenuButton(ctx);
  drawScore(ctx);
}

// HUD のすぐ下の右に、スコア（増えると弾む）
function drawScore(ctx) {
  const k = hud.scoreBump / CONFIG.SCORE_BUMP_SEC;
  text(ctx, "SCORE", CONFIG.WIDTH - 46, 31, { size: 5, align: "right", color: "d", outline: 2 });
  text(ctx, String(Math.floor(hud.scoreShown)).padStart(6, "0"), CONFIG.WIDTH - 4, 31 - k * 2,
    { size: 7 + k * 2, bold: true, align: "right", color: k > 0 ? "1" : "2", outline: 2 });
}

// 右上の「II」（押すとポーズ）
function drawMenuButton(ctx) {
  const r = menuButtonRect();
  drawPanel(ctx, r, "e", { radius: 3 });
  ctx.fillStyle = col("1");
  ctx.fillRect(r.x + 5, r.y + 5, 2, r.h - 10); ctx.fillRect(r.x + r.w - 7, r.y + 5, 2, r.h - 10);
}

function drawBanner(ctx) {
  const b = game.banner; if (!b) return;
  ctx.globalAlpha = Math.min(1, b.t * 2);
  text(ctx, b.sub, CONFIG.WIDTH / 2, 92, { size: 8, align: "center", color: "d", outline: 2 });
  text(ctx, b.text, CONFIG.WIDTH / 2, 112, { size: 16, bold: true, align: "center", color: b.text === "BOSS" ? "4" : "1", outline: 3 });
  if (b.note) text(ctx, b.note, CONFIG.WIDTH / 2, 130, { size: 7, align: "center", color: "2", outline: 2 });
  ctx.globalAlpha = 1;
}

// ステージの始めの、動き方の目印
// スマホ（TOUCH_AREA_SEC 秒）: ゲームの画面（左半分・右半分を押すとそちらへ動く）をうっすら白く塗り、真ん中に点線、それぞれに ◀ ▶ と「左に移動」「右に移動」。終わりの TOUCH_AREA_FADE_SEC で消えていく
// PC（HINT_SEC 秒）: 左右の端に ◀ ▶（キーの説明は下の帯にずっと出す。ui/slots_view.js）
function drawMoveHints(ctx) {
  if (input.touchMode) { if (game.t < CONFIG.TOUCH_AREA_SEC) drawTouchAreas(ctx); return; }
  if (game.t > CONFIG.HINT_SEC) return;
  ctx.globalAlpha = 0.5;
  text(ctx, "◀", 8, 200, { size: 12, align: "center" });
  text(ctx, "▶", CONFIG.WIDTH - 8, 200, { size: 12, align: "center" });
  ctx.globalAlpha = 1;
}

function drawTouchAreas(ctx) {
  const k = clamp((CONFIG.TOUCH_AREA_SEC - game.t) / CONFIG.TOUCH_AREA_FADE_SEC, 0, 1);   // 終わりに向けて薄くなる
  const top = CONFIG.HUD_HEIGHT, h = CONFIG.FIELD_BOTTOM - top, half = CONFIG.WIDTH / 2, cy = top + h * 0.62;
  ctx.save();
  ctx.globalAlpha = CONFIG.TOUCH_AREA_ALPHA * k;
  ctx.fillStyle = col("1"); ctx.fillRect(0, top, CONFIG.WIDTH, h);   // 左右とも同じ白でうっすら（境目は真ん中の点線）
  ctx.globalAlpha = Math.min(1, CONFIG.TOUCH_AREA_ALPHA * 4) * k;
  ctx.strokeStyle = col("1"); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(half, top); ctx.lineTo(half, CONFIG.FIELD_BOTTOM); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, "◀", half / 2, cy, { size: 16, align: "center", outline: 2 });
  text(ctx, "▶", half * 1.5, cy, { size: 16, align: "center", outline: 2 });
  text(ctx, t("hint.touchLeft"), half / 2, cy + 13, { size: 8, bold: true, align: "center", outline: 2 });
  text(ctx, t("hint.touchRight"), half * 1.5, cy + 13, { size: 8, bold: true, align: "center", outline: 2 });
  ctx.restore();
}

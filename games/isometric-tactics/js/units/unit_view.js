"use strict";

// ===== ユニット・矢・魔法の見た目。Godot では unit.tscn の Sprite2D と体力のバー、shot.tscn・blast.tscn =====
// 使うもの: CONFIG・game（state.js）・drawSprite と spriteSize と unitSheet と drawUnitFrame（sprites.js）・isoX と isoY（world/iso.js）
//           ・tileAt（world/map.js）・unitHeightPx と kindOf（units/unit.js）・col と shade と hash（core/util.js）

const TEAM_COLOR = { ally: "6", guest: "5", enemy: "4" };
const WHITE_SLOTS = { T: "1", H: "1", S: "1", K: "1", E: "1", W: "1", B: "1", G: "1", F: "1", L: "1", C: "1", M: "1", P: "1" };

// マスの上面の菱形の道（足もとの印・範囲の表示に使う）
function diamondPath(ctx, px, py, rx = CONFIG.TILE_W / 2, ry = CONFIG.TILE_H / 2) {
  ctx.beginPath();
  ctx.moveTo(px, py - ry); ctx.lineTo(px + rx, py); ctx.lineTo(px, py + ry); ctx.lineTo(px - rx, py); ctx.closePath();
}

function drawUnit(ctx, u) {
  const px = isoX(u.x, u.y), ground = isoY(u.x, u.y) - unitHeightPx(u);
  const fade = u.dead ? 1 - u.deadT / CONFIG.DEATH_FADE_SEC : 1;
  if (fade <= 0) return;
  ctx.globalAlpha = fade;
  // 足もとに落ちる影
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(px + 1, ground + 0.5, 6 * u.scale, 2.8 * u.scale, 0, 0, Math.PI * 2); ctx.fill();
  // 足もと: 陣営の色の輪。選んでいれば光る
  const sel = isSelected(u);
  ctx.strokeStyle = col(sel ? "2" : TEAM_COLOR[u.team]);
  ctx.lineWidth = sel ? 1.5 : 1;
  ctx.beginPath(); ctx.ellipse(px, ground, 8, 4, 0, 0, Math.PI * 2); ctx.stroke();
  if (sel) { ctx.globalAlpha = fade * (0.25 + 0.15 * Math.sin(performance.now() / 150)); ctx.fillStyle = col("2"); ctx.fill(); ctx.globalAlpha = fade; }
  // 向き: 足もとの小さな三角
  if (!u.dead) {
    const fx = isoX(u.facing.x, u.facing.y), fy = isoY(u.facing.x, u.facing.y), len = Math.hypot(fx, fy) || 1;
    const ax = fx / len, ay = fy / len * 0.5;
    ctx.fillStyle = col(TEAM_COLOR[u.team]);
    ctx.beginPath();
    ctx.moveTo(px + ax * 12, ground + ay * 12);
    ctx.lineTo(px + ax * 8 - ay * 4, ground + ay * 8 + ax * 2);
    ctx.lineTo(px + ax * 8 + ay * 4, ground + ay * 8 - ax * 2);
    ctx.closePath(); ctx.fill();
  }
  // 体
  // 4 方向: 手前向き（右下・左下）と背中側（右上・左上）。左向きは左右の反転
  const name = u.kind + (u.back ? "_back" : ""), { w, h: hDots } = spriteSize(name), D = CONFIG.SPRITE_DOT, h = hDots * D;
  const lunge = u.attackAnim > 0 ? Math.sin(u.attackAnim / 0.15 * Math.PI) * 2 : 0;
  const sink = u.dead ? u.deadT * 10 : 0;
  const bob = u.float ? -4 + Math.sin(performance.now() / 300 + u.x) * 1.5 : 0;   // 宙に浮く者は揺れる
  const sheet = u.art && unitSheet(u.art);   // Gemini の絵があれば、動きに合わせてコマを切り替える
  ctx.save();
  ctx.translate(px + (u.flip ? -lunge : lunge), ground + (sheet ? 0 : sink) + bob + (u.back ? -lunge * 0.5 : lunge * 0.5));
  const dot = sheet ? CONFIG.UNIT_ART_DOT : D;
  ctx.scale(u.scale * dot, u.scale * dot);
  if (u.invT > 0 && Math.floor(u.invT * 10) % 2 === 0) ctx.globalAlpha *= 0.35;   // 無敵の間はちらつく
  const spin = spinPose(u);   // 回転剣で回っている間は、向きをくるくる変える
  if (sheet) drawUnitFrame(ctx, sheet, spin ? spin.frame : unitFrame(u), 0, 2, spin ? spin.flip : u.flip, u.hurtT > 0);
  else drawSprite(ctx, name, -w / 2, -hDots + 2, u.hurtT > 0 ? WHITE_SLOTS : u.colors, u.flip, true);
  ctx.restore();
  // 敵は頭の上に攻撃の仕方の印（剣・盾・弓・魔法・短剣・牙）
  if (!u.dead && u.team === "enemy" && CONFIG.ICON_ENEMY) {
    const iy = ground + bob - h * u.scale - 12;
    ctx.fillStyle = col("0"); ctx.fillRect(px - 3.5, iy - 1, 7, 7);
    drawSprite(ctx, "icon_" + u.kind, px - 2.5, iy);
  }
  // 体力と詠唱のバー
  if (!u.dead && (u.hp < u.maxHp || sel || u.boss || u.cast)) {
    const top = ground + bob - h * u.scale - 4, bw = u.boss ? 22 : 14;
    ctx.fillStyle = col("0"); ctx.fillRect(px - bw / 2 - 0.5, top - 0.5, bw + 1, 3);
    ctx.fillStyle = col(u.team === "enemy" ? "4" : "5"); ctx.fillRect(px - bw / 2, top, bw * u.hp / u.maxHp, 2);
    if (u.cast) {
      ctx.fillStyle = col("0"); ctx.fillRect(px - bw / 2 - 0.5, top - 3.5, bw + 1, 2.5);
      ctx.fillStyle = col("b"); ctx.fillRect(px - bw / 2, top - 3, bw * (1 - u.cast.t / u.cast.max), 1.5);
    }
  }
  ctx.globalAlpha = 1;
}

// Gemini の絵のコマ（tools/cut_units.py の並び）。上の 8 コマ = 右斜め下向き、下の 8 コマ = 右斜め上向き（背中）
//   0 立ち・1 歩き（左足）・2 歩き（右足）・3 構え・4 攻撃・5 攻撃の余韻・6 ダメージ・7 倒れる（背中側は勝ちポーズ）
const POSE = { stand: 0, walkL: 1, walkR: 2, windup: 3, strike: 4, follow: 5, hurt: 6, down: 7 };
const WALK_CYCLE = [POSE.walkL, POSE.stand, POSE.walkR, POSE.stand];
function unitFrame(u) {
  if (u.dead) return POSE.down;                                              // 倒れる姿は手前向きだけ
  if (game.result === "clear" && u.team !== "enemy") return 8 + POSE.down;   // 勝ちポーズ（こちらを向く）
  const base = u.back ? 8 : 0;
  if (u.hurtPoseT > 0) return base + POSE.hurt;
  if (u.swingT > 0) return base + (u.swingT > CONFIG.ANIM_FOLLOW_SEC ? POSE.strike : POSE.follow);
  if (u.cast || u.windup) return base + POSE.windup;
  if (u.step) return base + WALK_CYCLE[Math.floor(u.walkT / CONFIG.ANIM_WALK_SEC) % 4];
  return base + POSE.stand;
}

// 詠唱中の魔法が落ちる所（地面に重ねる。マスの描画のあと、ユニットの前に描く）
function drawCastZones(ctx) {
  for (const u of game.units) {
    if (u.dead || !u.cast) continue;
    const t = tileAt(game.map, u.cast.x, u.cast.y), r = u.radius;
    const px = isoX(u.cast.x, u.cast.y), py = isoY(u.cast.x, u.cast.y, t.h), k = 1 - u.cast.t / u.cast.max;
    ctx.globalAlpha = 0.25 + 0.25 * k;
    ctx.fillStyle = col(u.team === "enemy" ? "4" : "b");
    diamondPath(ctx, px, py, r * CONFIG.TILE_W * 0.75, r * CONFIG.TILE_H * 0.75); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = col(u.team === "enemy" ? "3" : "1"); ctx.lineWidth = 1;
    diamondPath(ctx, px, py, r * CONFIG.TILE_W * 0.75 * k, r * CONFIG.TILE_H * 0.75 * k); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawShots(ctx) {
  ctx.strokeStyle = col("2"); ctx.lineWidth = 1;
  for (const s of game.shots) {
    const px = isoX(s.x, s.y), py = isoY(s.x, s.y, s.h);
    const t = s.target, dx = isoX(t.x, t.y) - px, dy = isoY(t.x, t.y, s.h) - py, len = Math.hypot(dx, dy) || 1;
    ctx.beginPath(); ctx.moveTo(px - dx / len * 5, py - dy / len * 5); ctx.lineTo(px, py); ctx.stroke();
  }
  for (const b of game.blasts) drawBlast(ctx, b);
}

// 魔法の爆発: 空から光の柱が落ち → 白く光り → 地面に魔法陣が回り、光の輪が 2 重に広がり、光の柱がのぼって消える
function drawBlast(ctx, b) {
  const h = tileAt(game.map, b.x, b.y).h, k = b.t / CONFIG.MAGIC_BLAST_SEC;
  const px = isoX(b.x, b.y), py = isoY(b.x, b.y, h);
  const RX = b.r * CONFIG.TILE_W / 2, RY = b.r * CONFIG.TILE_H / 2;
  const enemy = b.team === "enemy", c1 = col(enemy ? "3" : "b"), c2 = col(enemy ? "4" : "6"), c3 = col(enemy ? "2" : "1");
  const ease = 1 - Math.pow(1 - k, 3);
  ctx.save();
  // 地面の光（真ん中ほど明るい）
  ctx.globalAlpha = (1 - k) * 0.6;
  const g = ctx.createRadialGradient(px, py, 0, px, py, RX);
  g.addColorStop(0, c1); g.addColorStop(0.5, c2); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(px, py, RX * (0.6 + 0.5 * ease), RY * (0.6 + 0.5 * ease), 0, 0, Math.PI * 2); ctx.fill();
  // 魔法陣: 2 重の円と、回る星形
  ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
  ctx.strokeStyle = c1; ctx.lineWidth = 1;
  for (const m of [1, 0.75]) { ctx.beginPath(); ctx.ellipse(px, py, RX * m, RY * m, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = c1; ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const a = b.t * 3 + i * Math.PI * 4 / 5;
    const x = px + Math.cos(a) * RX * 0.75, y = py + Math.sin(a) * RY * 0.75;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // 光の輪が 2 重に広がる
  for (const [d, w] of [[0, 2.5], [0.15, 1.5]]) {
    const q = Math.max(0, (k - d) / (1 - d)); if (q <= 0 || q >= 1) continue;
    const e = 1 - Math.pow(1 - q, 2);
    ctx.globalAlpha = 1 - q; ctx.strokeStyle = d ? c1 : c3; ctx.lineWidth = w * (1 - q) + 0.5;
    ctx.beginPath(); ctx.ellipse(px, py, RX * (0.2 + 1.2 * e), RY * (0.2 + 1.2 * e), 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 空から落ちる光の柱（はじめの一瞬）と、のぼる光
  const beam = Math.max(0, 1 - k * 3), W = 4 + 18 * beam;
  if (beam > 0) {
    ctx.globalAlpha = beam;
    const bg = ctx.createLinearGradient(0, py - 160, 0, py);
    bg.addColorStop(0, "rgba(0,0,0,0)"); bg.addColorStop(0.5, c1); bg.addColorStop(1, c3);
    ctx.fillStyle = bg; ctx.fillRect(px - W / 2, py - 160, W, 160);
    ctx.fillStyle = c3; ctx.fillRect(px - W / 6, py - 160, W / 3, 160);
  }
  ctx.globalAlpha = 1 - k;
  const ph = 50 * (1 - k * 0.5), pw = 6 * (1 - k);
  const pg = ctx.createLinearGradient(0, py - ph, 0, py);
  pg.addColorStop(0, "rgba(0,0,0,0)"); pg.addColorStop(1, c2);
  ctx.fillStyle = pg; ctx.fillRect(px - pw, py - ph, pw * 2, ph);
  // のぼる光の粒
  for (let i = 0; i < 10; i++) {
    const a = hash(b.x * 7 + b.y * 13 + i) * Math.PI * 2, r = Math.sqrt(hash(i * 3.3 + b.x)) * 0.9;
    const sx = px + Math.cos(a) * RX * r, sy = py + Math.sin(a) * RY * r - k * (20 + 25 * hash(i + b.y));
    ctx.globalAlpha = (1 - k) * (0.5 + 0.5 * Math.sin(b.t * 30 + i));
    ctx.fillStyle = i % 2 ? c3 : c1; ctx.fillRect(sx - 1, sy - 1, 2, 2);
  }
  // 落ちた瞬間の白い光
  if (k < 0.12) {
    ctx.globalAlpha = 1 - k / 0.12; ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(px, py - 2, RX * 0.8, RY * 0.8 + 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

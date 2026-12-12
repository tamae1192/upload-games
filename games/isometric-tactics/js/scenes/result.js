"use strict";

// ===== 場面: 結果（ステージクリア・ゲームオーバー）。戦場の上に重ねる。Godot では result.tscn =====
// 使うもの: CONFIG・STAGES・game と scene（state.js）・input・juice・drawBattleBase（scenes/battle.js）・unitSheet と drawUnitFrame（sprites.js）
//           ・drawPanel と drawButton と drawFace（ui/widgets.js）・startStage（stages/stage.js）・goSelect（scenes/select.js）・platform（core/platform.js）
//           ・addExp と expToNext（progression/level.js）・drawSprite と spriteSize（sprites.js）
// クリアのときは、味方ごとに倒した数（ヒーラーは治した回数）と経験値を並べ、経験値の帯を伸ばしていく。
// 帯がいっぱいになるたびに「LEVEL UP!」を跳ねさせ、上がった体力・攻撃力を出す。押すと帯の伸びを飛ばす

function showResult(kind) {
  game.result = kind;
  scene = "result";
  menuCursor = 0;
  game.reportT = 0;
  for (const row of game.report || []) { row.shownLv = row.before.lv; row.lvT = -1; }
}
// ボタンの並び: [文字, 押したときの動き]
function resultButtons() {
  const i = game.stageIndex;
  if (game.result === "clear") {
    const list = [];
    if (i + 1 < STAGES.length) list.push(["次のステージへ", () => startStage(i + 1)]);
    list.push(["マップステージへ", goSelect]);
    return list;
  }
  const list = [["もう一度", () => startStage(i)], ["マップステージへ", goSelect]];
  if (!game.revived) list.unshift([platform.busy ? "…" : "📺 広告を見て全員復活", reviveByAd]);   // 1 ステージに 1 回（docs/detail/ads.md）
  return list;
}
// 広告を見て、倒れた味方を全員起こし、全員の体力を満たして戦闘に戻る
function reviveByAd() {
  if (platform.busy) return;
  platform.rewarded(ok => {
    if (!ok) { game.reviveMsg = "広告を出せませんでした。少し待ってもう一度"; juice.sfx({ type: "square", freq: 160, dur: 0.12, vol: 0.06 }); return; }
    game.revived = true; game.reviveMsg = "";
    for (const u of game.units) {
      if (u.team === "enemy") continue;
      if (u.dead) { u.dead = false; u.deadT = 0; u.mode = "idle"; u.order = null; }
      u.hp = u.maxHp;
      u.invT = CONFIG.REVIVE_INVINCIBLE_SEC;   // 囲まれた所からすぐ倒れないように
    }
    game.result = null; game.resultT = 0; game.music = game.stage.music;
    scene = "battle"; menuCursor = 0;
    juice.flash("2");
    juice.sfx({ type: "square", freq: 523, dur: 0.1, vol: 0.1 });
    juice.sfx({ type: "square", freq: 784, dur: 0.1, vol: 0.1, delay: 0.1 });
    juice.sfx({ type: "square", freq: 1047, dur: 0.3, vol: 0.1, delay: 0.2 });
  });
}
function hasReport() { return game.result === "clear" && game.report && game.report.length > 0; }
function resultRect(j) {
  if (hasReport()) return { x: CONFIG.WIDTH / 2 - 126 + j * 130, y: CONFIG.HEIGHT - 26, w: 122, h: 17 };
  return { x: CONFIG.WIDTH / 2 - 70, y: 136 + j * 24, w: 140, h: 18 };
}
function reportDone() { return game.reportT >= CONFIG.REPORT_FILL_SEC; }

// 帯の伸び（0〜1）に合わせた、今のレベルと経験値
function reportNow(row) {
  const k = Math.min(1, game.reportT / CONFIG.REPORT_FILL_SEC);
  return addExp(row.before.lv, row.before.exp, Math.round(row.gain * k));
}

const ROW_H = 26;
function rowRect(j, n) {
  const top = 42 + Math.max(0, (7 - n) * ROW_H / 2);
  return { x: 10, y: top + j * ROW_H, w: CONFIG.WIDTH - 20, h: ROW_H - 3 };
}

function updateReport(dt) {
  if (!hasReport()) return;
  game.reportT += dt;
  for (const row of game.report) {
    const now = reportNow(row);
    if (now.lv > row.shownLv) {   // レベルが上がった瞬間
      row.shownLv = now.lv; row.lvT = 0;
      juice.sfx({ type: "square", freq: 784, dur: 0.08, vol: 0.07 });
      juice.sfx({ type: "square", freq: 988, dur: 0.08, vol: 0.07, delay: 0.08 });
      juice.sfx({ type: "square", freq: 1319, dur: 0.2, vol: 0.07, delay: 0.16 });
    }
    if (row.lvT >= 0) row.lvT += dt;
  }
}

function drawReport(ctx) {
  const rows = game.report;
  rows.forEach((row, j) => {
    const r = rowRect(j, rows.length), now = reportNow(row), up = row.lvT >= 0;
    // レベルが上がった行は、金色に光ってから落ち着く
    const glow = up ? Math.max(0, 1 - row.lvT / CONFIG.LVUP_ANIM_SEC) : 0;
    drawPanel(ctx, r, up, "9");
    if (glow > 0) { ctx.globalAlpha = glow * 0.5; ctx.fillStyle = col("2"); ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); ctx.globalAlpha = 1; }
    drawFace(ctx, row.id, r.x + 3, r.y + 2, r.h - 4, row.dead);
    const x = r.x + r.h + 4;
    text(ctx, row.name, x, r.y + 10, { size: 8, bold: true, color: row.dead ? "e" : "1" });
    text(ctx, `Lv ${now.lv}`, x, r.y + 20, { size: 7, bold: true, color: up ? "2" : "d" });
    // 倒した数（ヒーラーは治した回数）
    text(ctx, row.heal ? L("治した {0}", row.heals) : L("倒した {0}", row.kills), x + 58, r.y + 10, { size: 8, color: "1" });
    text(ctx, `+${row.gain} EXP`, x + 58, r.y + 20, { size: 7, color: "c" });
    // 倒した敵の姿を、倒した数だけ並べる（帯の伸びに合わせて 1 体ずつ出てくる）
    const bx = x + 112, bw = 200, slain = row.slain || [];
    const shown = Math.ceil(slain.length * Math.min(1, game.reportT / CONFIG.REPORT_FILL_SEC));
    const gap = slain.length > 1 ? Math.min(10, (bw - 8) / (slain.length - 1)) : 0;
    for (let i = 0; i < shown; i++) {
      const f = slain[i], D = CONFIG.REPORT_FOE_DOT * (f.boss ? 1.3 : 1), { w, h } = spriteSize(f.kind);
      const pop = Math.max(0, 1 - (game.reportT - i / slain.length * CONFIG.REPORT_FILL_SEC) * 8);   // 出た瞬間に少し跳ねる
      const sheet = f.art && unitSheet(f.art);   // Gemini の絵があればその立ち姿
      ctx.save(); ctx.translate(bx + 4 + i * gap, r.y + 15 - pop * 3);
      if (sheet) { const s = D * CONFIG.UNIT_ART_DOT / CONFIG.SPRITE_DOT; ctx.scale(s, s); drawUnitFrame(ctx, sheet, 0, 0, 0, true); }
      else { ctx.scale(D, D); drawSprite(ctx, f.kind, -w / 2, -h, f.colors, true, true); }
      ctx.restore();
    }
    // 経験値の帯
    const by = r.y + 17, full = now.lv >= CONFIG.LV_MAX;
    ctx.fillStyle = col("0"); ctx.fillRect(bx - 0.5, by - 0.5, bw + 1, 4);
    ctx.fillStyle = col(glow > 0 && Math.floor(row.lvT * 12) % 2 === 0 ? "1" : "b");
    ctx.fillRect(bx, by, full ? bw : bw * now.exp / expToNext(now.lv), 3);
    text(ctx, full ? "MAX" : `${now.exp}/${expToNext(now.lv)}`, bx + bw + 4, by + 3, { size: 6, color: "d" });
    // LEVEL UP!: 跳ねて大きくなってから落ち着き、上がった値を出す
    if (up) {
      const k = Math.min(1, row.lvT / 0.25), s = 1 + 0.6 * Math.sin(k * Math.PI) ;
      const lx = r.x + r.w - 26, ly = r.y + 10 - 4 * Math.sin(k * Math.PI);
      ctx.save(); ctx.translate(lx, ly); ctx.scale(s, s);
      text(ctx, "LEVEL UP!", 0, 0, { size: 8, bold: true, align: "center", outline: 2, color: Math.floor(row.lvT * 10) % 2 === 0 ? "2" : "1" });
      ctx.restore();
      // 星が散る
      if (row.lvT < CONFIG.LVUP_ANIM_SEC) for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + j, d = 6 + row.lvT * 40;
        ctx.globalAlpha = 1 - row.lvT / CONFIG.LVUP_ANIM_SEC; ctx.fillStyle = col(i % 2 ? "2" : "1");
        ctx.fillRect(lx + Math.cos(a) * d - 1, ly - 3 + Math.sin(a) * d * 0.6 - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
      if (row.lvT > 0.3) text(ctx, `HP+${row.hpUp}` + (row.heal ? "" : "  " + L("攻+{0}", row.atkUp)), r.x + r.w - 26, r.y + 20, { size: 6, align: "center", color: "c" });
    }
  });
}

// 手に入れた物（宝箱の中身と、初めてのクリアの報酬）を左上に並べる（右上の角は全画面のボタン）
function drawGotItems(ctx) {
  const got = game.gotItems || [];
  if (!got.length) return;
  const x = 10;
  text(ctx, "手に入れた", x, 12, { size: 7, bold: true, color: "2", outline: 2 });
  got.slice(0, 3).forEach((id, j) => {
    const y = 22 + j * 10;
    drawSprite(ctx, ITEMS[id].icon, x, y - 8);
    text(ctx, ITEMS[id].name, x + 11, y, { size: 7, bold: true, outline: 2 });
  });
}

const resultScene = {
  update(dt, realDt) {
    updateCamera(realDt, () => true);
    updateReport(realDt);
    const n = resultButtons().length;
    const prev = hasReport() ? "left" : "up", next = hasReport() ? "right" : "down";
    if (input.justPressed(prev)) menuCursor = (menuCursor + n - 1) % n;
    if (input.justPressed(next)) menuCursor = (menuCursor + 1) % n;
    if (input.justPressed("action")) {
      if (hasReport() && !reportDone()) game.reportT = CONFIG.REPORT_FILL_SEC;
      else resultButtons()[menuCursor][1]();
    }
  },
  draw(ctx) {
    drawBattleBase(ctx, false);
    ctx.fillStyle = "rgba(10,10,20,0.6)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    const clear = game.result === "clear";
    if (hasReport()) {
      text(ctx, "ステージクリア", CONFIG.WIDTH / 2, 24, { size: 16, bold: true, align: "center", outline: 4, color: "2" });
      text(ctx, game.stage.name, CONFIG.WIDTH / 2, 36, { size: 8, align: "center", outline: 2 });
      drawGotItems(ctx);
      drawReport(ctx);
    } else {
      text(ctx, clear ? "ステージクリア" : "ゲームオーバー", CONFIG.WIDTH / 2, 100, { size: 22, bold: true, align: "center", outline: 4, color: clear ? "2" : "3" });
      text(ctx, game.stage.name, CONFIG.WIDTH / 2, 118, { size: 9, align: "center", outline: 2 });
      if (game.reviveMsg) text(ctx, game.reviveMsg, CONFIG.WIDTH / 2, 216, { size: 7, align: "center", color: "c", outline: 2 });
    }
    resultButtons().forEach(([label], j) => {
      const r = resultRect(j);
      if (input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r)) menuCursor = j;
      drawButton(ctx, r, label, { on: menuCursor === j });
    });
  },
  tap(x, y) {
    let hit = false;
    resultButtons().forEach(([, fn], j) => { if (inRect(x, y, resultRect(j))) { hit = true; fn(); } });
    if (!hit && hasReport() && !reportDone()) game.reportT = CONFIG.REPORT_FILL_SEC;   // 押すと帯の伸びを飛ばす
  },
};

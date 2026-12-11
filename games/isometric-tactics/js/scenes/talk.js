"use strict";

// ===== 場面: 会話（戦場の上に重ねる。会話の間、戦闘は止まる）と、仲間の加入の紹介。Godot では talk.tscn（CanvasLayer） =====
// 使うもの: CONFIG・game と scene（state.js）・input・juice・lookAt（world/iso.js）・tileAt（world/map.js）・ROSTER・unitSheet と drawUnitFrame（sprites.js）
//           ・drawBattleBase（scenes/battle.js）・drawPanel と drawButton と drawFace と wrapText（ui/widgets.js）・drawSprite と spriteSize（sprites.js）・text（core/util.js）

// lines を順に出し、終わったら then() を呼ぶ。join にロスターの id を渡すと、そのキャラの紹介のカードで出す
function startTalk(lines, then, join = null) {
  if (!lines || !lines.length) { then(); return; }
  lines = lines.map(l => ({ ...l, text: L(l.text), name: l.name && L(l.name) }));   // 言葉はここで訳す（1 文字ずつ出すため）
  game.talk = { lines, i: 0, shown: 0, then, join };
  scene = "talk";
  focusSpeaker();
}
// 仲間の加入: 本人が自分の特性を話す（ROSTER の joinLines）
function startJoin(id, then) {
  startTalk(ROSTER[id].joinLines.map(text => ({ who: id, text })), then, id);
}
function focusSpeaker() {
  const line = game.talk.lines[game.talk.i];
  const u = game.units.find(o => o.id === line.who && !o.dead);
  if (u) lookAt(u.x, u.y, tileAt(game.map, u.tx, u.ty).h, true);
}
function advanceTalk() {
  const tk = game.talk; if (!tk) return;
  const line = tk.lines[tk.i];
  if (tk.shown < [...line.text].length) { tk.shown = Infinity; return; }
  tk.i++; tk.shown = 0;
  juice.sfx({ type: "square", freq: 700, dur: 0.03, vol: 0.05 });
  if (tk.i >= tk.lines.length) { endTalk(); return; }
  focusSpeaker();
}
// 残りを飛ばして、会話のあとに進む
function skipTalk() {
  if (!game.talk) return;
  juice.sfx({ type: "square", freq: 880, freqEnd: 1320, dur: 0.06, vol: 0.05 });
  endTalk();
}
function endTalk() { const tk = game.talk; game.talk = null; tk.then(); }

function skipRect() { return { x: CONFIG.WIDTH - 80, y: 6, w: 58, h: 14 }; }

// 加入の紹介のカード: 大きな体の絵・名前・職業・特性・本人の言葉
function drawJoinCard(ctx, tk) {
  const id = tk.join, r = ROSTER[id], k = CONFIG.KINDS[r.kind];
  const box = { x: 40, y: 34, w: CONFIG.WIDTH - 80, h: CONFIG.HEIGHT - 60 };
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  drawPanel(ctx, box, true, "9");
  text(ctx, r.hero ? "主人公" : id === "bald" ? "ゲストが加わった！" : "仲間になった！", box.x + box.w / 2, box.y - 6, { size: 9, bold: true, align: "center", color: "2", outline: 3 });
  // 左: 体の絵（ゆっくり左右を向き直す）
  const S = CONFIG.JOIN_SPRITE_SCALE, back = Math.floor(performance.now() / 1500) % 2 === 1;
  const name = r.kind + (back ? "_back" : ""), { w, h } = spriteSize(name);
  const cx = box.x + 56, footY = box.y + box.h - 24;
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(cx, footY, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
  const sheet = r.art && unitSheet(r.art);   // Gemini の絵があればその立ち姿（背中側も）
  ctx.save(); ctx.translate(cx, footY);
  if (sheet) { const s = S * CONFIG.UNIT_ART_DOT / CONFIG.SPRITE_DOT; ctx.scale(s, s); drawUnitFrame(ctx, sheet, back ? 8 : 0, 0, 2 / s * S); }
  else { ctx.scale(S, S); drawSprite(ctx, name, -w / 2, -h + 2, r.colors, false, true); }
  ctx.restore();
  // 右: 名前・職業・特性
  const tx = box.x + 112, fs = 48;
  drawFace(ctx, id, tx, box.y + 12, fs);
  ctx.strokeStyle = col("2"); ctx.lineWidth = 1; ctx.strokeRect(tx - 0.5, box.y + 11.5, fs + 1, fs + 1);
  text(ctx, r.name, tx + fs + 8, box.y + 30, { size: 14, bold: true, color: "1", outline: 2 });
  text(ctx, L(k.name) + L(r.hero ? " ★主人公" : "") + L(id === "bald" ? " ・ ゲスト（自動）" : ""), tx + fs + 8, box.y + 46, { size: 8, color: "2" });
  drawSprite(ctx, "icon_" + r.kind, tx, box.y + 66);
  text(ctx, r.role, tx + 9, box.y + 71, { size: 8, bold: true, color: "c" });
  // 本人の言葉（今の行まで。前の行は暗く）
  let y = box.y + 90;
  for (let j = 0; j <= tk.i; j++) {
    const str = j < tk.i ? tk.lines[j].text : [...tk.lines[j].text].slice(0, Math.floor(tk.shown)).join("");
    for (const l of wrapText(ctx, str, box.x + box.w - tx - 12, 8)) {
      text(ctx, l, tx, y, { size: 8, color: j < tk.i ? "d" : "1" }); y += 11;
    }
    y += 3;
  }
  if (tk.shown >= [...tk.lines[tk.i].text].length && Math.floor(performance.now() / 400) % 2 === 0) {
    text(ctx, "▼", box.x + box.w - 10, box.y + box.h - 6, { size: 8, align: "center", color: "2" });
  }
}

const talkScene = {
  update(dt, realDt) {
    updateCamera(realDt, () => true);
    const tk = game.talk;
    const before = Math.floor(tk.shown);
    tk.shown += CONFIG.TEXT_SPEED * realDt;
    if (Math.floor(tk.shown) > before && Math.floor(tk.shown) % 3 === 0 && tk.shown < [...tk.lines[tk.i].text].length) {
      juice.sfx({ type: "square", freq: 520, dur: 0.015, vol: 0.025 });
    }
    if (input.justPressed("action") || input.justPressed("menu") || input.justPressed("cancel")) advanceTalk();
  },
  draw(ctx) {
    drawBattleBase(ctx, false);
    const tk = game.talk; if (!tk) return;
    if (tk.join) drawJoinCard(ctx, tk);
    else {
      const line = tk.lines[tk.i], H = CONFIG.TALK_BOX_H, r = { x: 10, y: CONFIG.HEIGHT - H - 8, w: CONFIG.WIDTH - 20, h: H };
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      drawPanel(ctx, r, false, "9");
      const fs = H - 12;
      drawFace(ctx, line.who, r.x + 6, r.y + 6, fs);
      ctx.strokeStyle = col("2"); ctx.lineWidth = 1; ctx.strokeRect(r.x + 5.5, r.y + 5.5, fs + 1, fs + 1);
      const tx = r.x + fs + 16;
      text(ctx, line.name || ROSTER[line.who].name, tx, r.y + 14, { size: 9, bold: true, color: "2" });
      const shown = [...line.text].slice(0, Math.floor(tk.shown)).join("");
      wrapText(ctx, shown, r.w - fs - 30, 9).forEach((l, j) => text(ctx, l, tx, r.y + 28 + j * 12, { size: 9 }));
      if (tk.shown >= [...line.text].length && Math.floor(performance.now() / 400) % 2 === 0) {
        text(ctx, "▼", r.x + r.w - 10, r.y + r.h - 6, { size: 8, align: "center", color: "2" });
      }
    }
    drawButton(ctx, skipRect(), "スキップ ▶▶", { size: 7 });
  },
  tap(x, y) {
    if (inRect(x, y, skipRect())) skipTalk();
    else advanceTalk();
  },
};

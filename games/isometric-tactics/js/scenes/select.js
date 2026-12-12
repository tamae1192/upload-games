"use strict";

// ===== 場面: 世界地図（ステージを選ぶ）。Godot では world_map.tscn =====
// Gemini で描いた地図（assets/worldmap.jpg）の上に、ステージの場所（STAGES の mapPos。480×270 の座標）と道を描き、
// リオが道を歩いて面から面へ移る。着いた面で Enter（か「出撃」）を押すと、その面が始まる
// 使うもの: CONFIG・STAGES・scene と menuCursor（state.js）・input・juice・stageUnlocked と stageReached と stageNeedsAd と adGroup と save と writeSave（core/save.js）
//           ・platform（core/platform.js）・drawPanel と drawButton と drawFace（ui/widgets.js）・ROSTER・startStage（stages/stage.js）
//           ・inRect と text と keyText と col と dist（core/util.js）・LANGS と lang と setLang（core/lang.js）・drawSprite と unitSheet と drawUnitFrame と assetUrl（sprites.js）
//           ・POSE と WALK_CYCLE（units/unit_view.js）・goEquip（scenes/equip.js）

// 歩く人の位置: mapAt は道の上の位置（面の番号。3.4 は 4 面と 5 面のあいだの 4 割）。menuCursor が目指す面
let mapAt = 0, mapWalkT = 0, mapFlip = false, mapBack = false;

function goSelect() {
  grantStarters();
  const fromStage = scene === "battle" || scene === "result" || scene === "talk";
  const next = Math.min(save.cleared, STAGES.length - 1);
  scene = "select";
  if (fromStage) {   // 戦いから戻ったら、その面に立つ。クリアしていれば次の面へ歩いていく
    mapAt = game.stageIndex;
    menuCursor = save.cleared > game.stageIndex ? Math.min(game.stageIndex + 1, STAGES.length - 1) : game.stageIndex;
  } else { mapAt = menuCursor = next; }
  juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 });
}

// 地図の絵（はじめて使うときに読む。読めるまでは null）
let worldImg = null, worldOk = false;
function worldMapImage() {
  if (!worldImg) { worldImg = new Image(); worldImg.onload = () => { worldOk = true; }; worldImg.src = assetUrl("assets/worldmap.jpg"); }
  return worldOk ? worldImg : null;
}

function nodePos(i) { const p = STAGES[i].mapPos; return { x: p[0], y: p[1] }; }
// 道の上の位置 s（小数）の座標
function routePoint(s) {
  const i = Math.min(Math.floor(s), STAGES.length - 1), f = s - i, a = nodePos(i), b = nodePos(Math.min(i + 1, STAGES.length - 1));
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}
const mapArrived = () => mapAt === menuCursor;
// 道を歩いて menuCursor へ近づく（MAP_WALK_SPEED px/秒。面と面のあいだの長さに合わせて進む）
function walkRoute(dt) {
  if (mapArrived()) return;
  const dir = Math.sign(menuCursor - mapAt);
  let left = CONFIG.MAP_WALK_SPEED * (1 + Math.max(0, Math.abs(menuCursor - mapAt) - 1) * CONFIG.MAP_WALK_RUSH) * dt;   // 遠い面へは速く
  while (left > 0 && !mapArrived()) {
    const k = dir > 0 ? Math.floor(mapAt) : Math.ceil(mapAt) - 1;   // いま歩いている区間（k 面 → k+1 面）
    const a = nodePos(k), b = nodePos(k + 1), len = Math.max(1, dist(a.x, a.y, b.x, b.y));
    mapFlip = (b.x - a.x) * dir < 0; mapBack = (b.y - a.y) * dir < 0;
    const goal = dir > 0 ? Math.min(k + 1, menuCursor) : Math.max(k, menuCursor);
    const need = Math.abs(goal - mapAt) * len;
    if (need <= left) { left -= need; mapAt = goal; } else { mapAt += dir * left / len; left = 0; }
  }
  mapWalkT += dt;
  if (mapArrived()) juice.sfx({ type: "square", freq: 990, dur: 0.04, vol: 0.05 });
}
// 歩いて行ける面か（前の面をクリアしてあれば、広告で開く面にも立てる）
const canWalkTo = i => i >= 0 && i < STAGES.length && stageReached(i);
function walkTo(i) {
  if (!canWalkTo(i)) { juice.sfx({ type: "square", freq: 160, dur: 0.12, vol: 0.06 }); return; }
  if (i !== menuCursor) juice.sfx({ type: "square", freq: 660, dur: 0.04, vol: 0.05 });
  menuCursor = i;
}
function nodeAt(x, y) {
  for (let i = 0; i < STAGES.length; i++) { const p = nodePos(i); if (dist(x, y, p.x, p.y) <= CONFIG.MAP_NODE_R + 3) return i; }
  return -1;
}

// 面の説明の窓: 右下（地図の森。面の印が無い所）に出す
function infoBox() { const w = 250, h = 54; return { x: CONFIG.WIDTH - w - 6, y: CONFIG.HEIGHT - h - 6, w, h }; }
function sortieRect() { const b = infoBox(); return { x: b.x + b.w - 66, y: b.y + 20, w: 60, h: 17 }; }

// 左上の「Language」ボタンと、押すと開く言葉を選ぶ窓（どちらの言葉でも「Language」と出す）
function langButtonRect() { return { x: 8, y: 8, w: 66, h: 16 }; }   // 左上（右上は城の面と全画面のボタン）
function equipButtonRect() { const r = sortieRect(); return { x: r.x - 58, y: r.y, w: 52, h: r.h }; }   // 「装備」のボタン（右下の窓の「出撃」の左。scenes/equip.js を開く）
function langRect(j) { return { x: CONFIG.WIDTH / 2 - 60, y: 112 + j * 24, w: 120, h: 19 }; }
// 窓（言葉・広告）は menuCursor をボタンの選びに使うので、開く前の面を mapKeep に取っておき、閉じたら戻す
let langOpen = false, mapKeep = 0;
function openLang() { mapKeep = menuCursor; langOpen = true; menuCursor = LANGS.findIndex(([id]) => id === lang()); juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 }); }
function closeLang() { langOpen = false; menuCursor = mapKeep; }
function chooseLang(j) {
  setLang(LANGS[j][0]); langOpen = false; menuCursor = mapKeep;
  juice.sfx({ type: "square", freq: 880, freqEnd: 1320, dur: 0.1, vol: 0.07 });
}
function drawLangWindow(ctx) {
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  const box = { x: CONFIG.WIDTH / 2 - 80, y: 82, w: 160, h: 106 };
  drawPanel(ctx, box, true, "9");
  ctx.fillStyle = col("1"); ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("Language / 言語", CONFIG.WIDTH / 2, box.y + 18);   // 訳さずに両方の言葉で出す
  LANGS.forEach(([id, name], j) => {
    const r = langRect(j);
    if (input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r)) menuCursor = j;
    drawButton(ctx, r, (id === lang() ? "✓ " : "") + name, { on: menuCursor === j });
  });
  ctx.fillStyle = col("d"); ctx.font = "7px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("Esc", CONFIG.WIDTH / 2, box.y + box.h - 8);
}

// 広告でステージを開く窓（docs/detail/ads.md）。adWin: 開くまとまり { first, last } か null。adMsg: 結果の一言
let adWin = null, adMsg = "";
function adRect(j) { return { x: CONFIG.WIDTH / 2 - 70 + j * 74, y: 166, w: 66, h: 19 }; }
function openAdWin(i) { mapKeep = menuCursor; adWin = adGroup(i); adMsg = ""; menuCursor = 0; juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 }); }
function closeAdWin() { if (platform.busy) return; menuCursor = mapKeep; adWin = null; }
function chooseAd(j) {
  if (platform.busy) return;
  if (j === 1) { closeAdWin(); return; }
  platform.rewarded(ok => {
    if (!ok) { adMsg = "広告を出せませんでした。少し待ってもう一度"; juice.sfx({ type: "square", freq: 160, dur: 0.12, vol: 0.06 }); return; }
    save.adOpened = Math.max(save.adOpened, adWin.last + 1 - CONFIG.FREE_STAGES);
    writeSave();
    juice.sfx({ type: "square", freq: 880, freqEnd: 1320, dur: 0.12, vol: 0.08 });
    juice.sfx({ type: "square", freq: 1320, dur: 0.2, vol: 0.08, delay: 0.12 });
    closeAdWin();
  });
}
function adWinText() { return adWin.first === adWin.last ? L("広告を 1 回見ると {0} 面が開く", adWin.first + 1) : L("広告を 1 回見ると {0}・{1} 面が開く", adWin.first + 1, adWin.last + 1); }
function drawAdWindow(ctx) {
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  const box = { x: CONFIG.WIDTH / 2 - 120, y: 70, w: 240, h: 130 };
  drawPanel(ctx, box, true, "9");
  text(ctx, "続きのステージ", CONFIG.WIDTH / 2, box.y + 20, { size: 11, bold: true, align: "center", color: "2", outline: 2 });
  text(ctx, adWinText(), CONFIG.WIDTH / 2, box.y + 36, { size: 8, align: "center" });
  for (let i = adWin.first; i <= adWin.last; i++) text(ctx, `${i + 1}. ${L(STAGES[i].name)}`, CONFIG.WIDTH / 2, box.y + 54 + (i - adWin.first) * 12, { size: 8, align: "center", color: "d" });
  [platform.busy ? "…" : L("📺 広告を見る"), L("もどる")].forEach((label, j) => {
    const r = adRect(j);
    if (input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r)) menuCursor = j;
    drawButton(ctx, r, label, { on: menuCursor === j });
  });
  if (adMsg) text(ctx, adMsg, CONFIG.WIDTH / 2, box.y + box.h - 6, { size: 7, align: "center", color: "c" });
}

function pickStage(i) {
  if (stageReached(i) && stageNeedsAd(i)) { openAdWin(i); return; }   // 前をクリアしてあり、広告で開くステージ
  if (!stageUnlocked(i)) { juice.sfx({ type: "square", freq: 160, dur: 0.12, vol: 0.06 }); return; }
  juice.sfx({ type: "square", freq: 880, freqEnd: 1320, dur: 0.12, vol: 0.08 });
  startStage(i);
}

// 地図を描く: 絵・道・面の印・歩く人
function drawWorldMap(ctx) {
  const img = worldMapImage();
  if (img) ctx.drawImage(img, 0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  else { ctx.fillStyle = col("8"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT); }
  // 道: 面と面を点線で結ぶ。行ける所までは金の点、その先は薄い灰の点。点は黒い縁で地図に埋もれないようにする
  for (let i = 0; i + 1 < STAGES.length; i++) {
    const a = nodePos(i), b = nodePos(i + 1), open = canWalkTo(i + 1);
    const len = dist(a.x, a.y, b.x, b.y), gap = CONFIG.MAP_DOT_GAP, n = Math.max(1, Math.floor((len - CONFIG.MAP_NODE_R * 2) / gap));
    for (let k = 1; k < n; k++) {   // 両端の印の下は打たない
      const f = (CONFIG.MAP_NODE_R + k * (len - CONFIG.MAP_NODE_R * 2) / n) / len, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      ctx.fillStyle = "rgba(20,16,24,0.85)"; ctx.beginPath(); ctx.arc(x, y, open ? 2 : 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = open ? col("2") : "rgba(220,220,230,0.6)"; ctx.beginPath(); ctx.arc(x, y, open ? 1.2 : 0.9, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 面の印: クリア済みは金・次に遊ぶ面は白く光る・広告で開く面は橙・まだ行けない面は灰
  const R = CONFIG.MAP_NODE_R, m = input.mouse, hover = !adWin && !langOpen && m.inside ? nodeAt(m.x, m.y) : -1;
  STAGES.forEach((st, i) => {
    const p = nodePos(i), cleared = i < save.cleared, reach = canWalkTo(i), ad = reach && stageNeedsAd(i);
    const fill = cleared ? col("2") : ad ? col("3") : reach ? col("1") : "#6b6f80";
    if (reach && !cleared && !ad) {   // 次に遊ぶ面は輪が広がる
      const t = (performance.now() / 900) % 1;
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = col("1"); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, R + 2 + t * 6, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = col("0"); ctx.beginPath(); ctx.arc(p.x, p.y, R + 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.fill();
    if (i === menuCursor || i === hover) { ctx.strokeStyle = col(i === menuCursor ? "2" : "1"); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, R + 3, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = col(reach ? "0" : "f"); ctx.font = "bold 7px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), p.x, p.y + 0.5); ctx.textBaseline = "alphabetic";
  });
  // マウスを重ねた面の名前（選んでいる面は下の窓に出るので出さない）
  if (hover >= 0 && hover !== menuCursor) {
    const p = nodePos(hover), name = canWalkTo(hover) ? `${hover + 1}. ${L(STAGES[hover].name)}` : `${hover + 1}. ${L("？？？")}`;
    text(ctx, name, p.x, p.y - R - 5, { size: 7, bold: true, align: "center", outline: 2 });
  }
  // 歩く人（リオ）。Gemini の絵があれば歩くコマ、無ければドット絵
  const w = routePoint(mapAt), sheet = unitSheet("rio");
  ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(w.x, w.y - 1, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  if (sheet) {
    const frame = (mapBack ? 8 : 0) + (mapArrived() ? POSE.stand : WALK_CYCLE[Math.floor(mapWalkT / CONFIG.ANIM_WALK_SEC) % 4]);
    ctx.save(); ctx.translate(w.x, w.y - 1); ctx.scale(CONFIG.UNIT_ART_DOT, CONFIG.UNIT_ART_DOT);
    drawUnitFrame(ctx, sheet, frame, 0, 2, mapFlip); ctx.restore();
  } else drawSprite(ctx, "fighter", w.x - 6, w.y - 18);
}

// 選んだ面の説明の窓（番号と名前・中身・加わる仲間・出撃のボタン・操作の案内）
function drawInfo(ctx) {
  const i = menuCursor, st = STAGES[i], b = infoBox(), open = stageUnlocked(i), ad = stageReached(i) && stageNeedsAd(i);
  drawPanel(ctx, b, true, "9");
  let x = b.x + 6;
  if (st.join && open) { drawFace(ctx, st.join, b.x + 5, b.y + 5, 30); x = b.x + 40; }
  text(ctx, `${i + 1}. ${L(open || ad ? st.name : "？？？")}`, x, b.y + 14, { size: 9, bold: true, color: "2", maxWidth: b.w - (x - b.x) - 72 });
  const right = ad ? (L("📺 広告で開く")) : i < save.cleared ? "クリア済み" : st.join && open ? (ROSTER[st.join].hero ? "" : "＋") + L(ROSTER[st.join].name) : "";
  if (right) text(ctx, right, b.x + b.w - 6, b.y + 13, { size: 6, align: "right", color: ad ? "3" : i < save.cleared ? "5" : "c" });
  text(ctx, open ? st.text : ad ? "広告を見ると開く" : "前のステージをクリアすると開く", x, b.y + 28, { size: 7, color: "1", maxWidth: b.w - (x - b.x) - 72 });
  if (open || ad) {
    const r = sortieRect(), on = mapArrived() && input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r);
    ctx.globalAlpha = mapArrived() ? 1 : 0.5;
    drawButton(ctx, r, ad ? "📺 開く" : "⚔ 出撃", { size: 8, on });
    ctx.globalAlpha = 1;
  }
  keyText(ctx, "[←][→] 進む・戻る ・ [Enter] 出撃 ・ [Space] 装備 ・ [Esc] タイトル", b.x + 6, b.y + b.h - 6, { size: 6, color: "d" });
}

const selectScene = {
  update(dt) {
    if (adWin) {   // 広告の窓が開いている間は、窓だけを動かす
      if (input.justPressed("left") || input.justPressed("right")) menuCursor = 1 - menuCursor;
      if (input.justPressed("action")) chooseAd(menuCursor);
      if (input.justPressed("menu") || input.justPressed("cancel")) closeAdWin();
      return;
    }
    if (langOpen) {   // 言葉を選ぶ窓が開いている間は、窓だけを動かす
      const n = LANGS.length;
      if (input.justPressed("up")) menuCursor = (menuCursor + n - 1) % n;
      if (input.justPressed("down")) menuCursor = (menuCursor + 1) % n;
      if (input.justPressed("action")) chooseLang(menuCursor);
      if (input.justPressed("menu") || input.justPressed("cancel")) closeLang();
      return;
    }
    // → ↑: 次の面へ ・ ← ↓: 前の面へ（道は左下の村から右上の城へ続く）
    if (input.justPressed("right") || input.justPressed("up")) walkTo(menuCursor + 1);
    if (input.justPressed("left") || input.justPressed("down")) walkTo(menuCursor - 1);
    if (input.justPressed("action")) { if (mapArrived()) pickStage(menuCursor); else mapAt = menuCursor; }   // 歩いている途中なら、すぐ着く
    if (input.justPressed("menu")) { goEquip(); return; }
    if (input.justPressed("cancel")) scene = "title";
    walkRoute(dt);
  },
  draw(ctx) {
    drawWorldMap(ctx);
    if (!adWin && !langOpen) drawInfo(ctx);
    // 左上の Language（どちらの言葉でも英語で出す。日本語が読めない人も見つけられるように）
    const lr = langButtonRect();
    drawPanel(ctx, lr, input.mouse.inside && inRect(input.mouse.x, input.mouse.y, lr), "f");
    drawSprite(ctx, "icon_lang", lr.x + 4, lr.y + 4);
    ctx.fillStyle = col("1"); ctx.font = "bold 7px sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText("Language", lr.x + 15, lr.y + lr.h / 2 + 0.5); ctx.textBaseline = "alphabetic";
    const er = equipButtonRect();
    drawButton(ctx, er, "🛡 装備", { size: 7, on: !adWin && !langOpen && input.mouse.inside && inRect(input.mouse.x, input.mouse.y, er) });
    if (langOpen) drawLangWindow(ctx);
    if (adWin) drawAdWindow(ctx);
  },
  tap(x, y) {
    if (adWin) { [0, 1].forEach(j => { if (inRect(x, y, adRect(j))) { menuCursor = j; chooseAd(j); } }); return; }
    if (langOpen) {
      LANGS.forEach((l, j) => { if (inRect(x, y, langRect(j))) chooseLang(j); });
      if (!LANGS.some((l, j) => inRect(x, y, langRect(j)))) closeLang();   // 窓の外を押すと閉じる
      return;
    }
    if (inRect(x, y, langButtonRect())) { openLang(); return; }
    if (inRect(x, y, equipButtonRect())) { goEquip(); return; }
    if (inRect(x, y, sortieRect())) { if (mapArrived()) pickStage(menuCursor); return; }
    const i = nodeAt(x, y);
    if (i < 0) return;
    if (i === menuCursor && mapArrived()) pickStage(i);   // 立っている面をもう一度押すと出撃
    else walkTo(i);
  },
};

"use strict";

// ===== 場面: ステージ選択。Godot では select.tscn =====
// 使うもの: CONFIG・STAGES・scene と menuCursor（state.js）・input・juice・stageUnlocked と stageReached と stageNeedsAd と adGroup と save と writeSave（core/save.js）・platform（core/platform.js）
//           ・drawBattleBase（scenes/battle.js）・drawPanel と drawFace（ui/widgets.js）・ROSTER・startStage（stages/stage.js）・inRect と text と col（core/util.js）・LANGS と lang と setLang（core/lang.js）・drawButton（ui/widgets.js）・drawSprite（sprites.js）

function goSelect() {
  scene = "select";
  menuCursor = Math.min(save.cleared, STAGES.length - 1);
  juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 });
}
// 1 ページに 10 面（2 列 × 5 行。左の列が 1〜5、右の列が 6〜10）。ページは選んでいる面（menuCursor）で決まる
const SELECT_ROWS = 5, SELECT_PAGE = SELECT_ROWS * 2;
function selectPage() { return Math.floor(menuCursor / SELECT_PAGE); }
function pageCount() { return Math.ceil(STAGES.length / SELECT_PAGE); }
function pageStages() { const p0 = selectPage() * SELECT_PAGE; return STAGES.map((st, i) => i).slice(p0, p0 + SELECT_PAGE); }
function stageRect(i) {
  const k = i % SELECT_PAGE, c = Math.floor(k / SELECT_ROWS), r = k % SELECT_ROWS;
  return { x: CONFIG.WIDTH / 2 - 222 + c * 226, y: 38 + r * 36, w: 218, h: 32 };
}
// ページを切り替えるボタン（0: 前・1: 次）。前・次のページが無ければ出さない
function pageRect(j) { return { x: CONFIG.WIDTH / 2 + (j ? 40 : -116), y: 220, w: 76, h: 16 }; }
function pageLabel(j) { const p = selectPage() + (j ? 1 : -1), a = p * SELECT_PAGE + 1, b = Math.min(STAGES.length, a + SELECT_PAGE - 1); return j ? L("{0}〜{1} 面 ▶", a, b) : L("◀ {0}〜{1} 面", a, b); }
function hasPage(j) { const p = selectPage() + (j ? 1 : -1); return p >= 0 && p < pageCount(); }
// ページを変える（同じ列・行の面を選んだままにする）
function turnPage(j) {
  if (!hasPage(j)) return;
  menuCursor = Math.min(STAGES.length - 1, menuCursor + (j ? 1 : -1) * SELECT_PAGE);
  juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 });
}
// 上の「Language」ボタンと、押すと開く言葉を選ぶ窓（どちらの言葉でも「Language」と出す）
function langButtonRect() { return { x: CONFIG.WIDTH - 88, y: 8, w: 66, h: 16 }; }
function langRect(j) { return { x: CONFIG.WIDTH / 2 - 60, y: 112 + j * 24, w: 120, h: 19 }; }
let langOpen = false;
function openLang() { langOpen = true; menuCursor = LANGS.findIndex(([id]) => id === lang()); juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 }); }
function closeLang() { langOpen = false; menuCursor = 0; }
function chooseLang(j) {
  setLang(LANGS[j][0]); langOpen = false; menuCursor = 0;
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
function openAdWin(i) { adWin = adGroup(i); adMsg = ""; menuCursor = 0; juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 }); }
function closeAdWin() { if (platform.busy) return; menuCursor = adWin.first; adWin = null; }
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

const selectScene = {
  update(dt) {
    cam.x += 10 * dt; cam.y += 4 * dt;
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
    // ↑↓: ページの中で上下（端で回る）。←→: 列を移る。左の列で ← なら前のページ、右の列で → なら次のページ
    const p0 = selectPage() * SELECT_PAGE, n = Math.min(SELECT_PAGE, STAGES.length - p0), k = menuCursor - p0;
    if (input.justPressed("up")) menuCursor = p0 + (k + n - 1) % n;
    if (input.justPressed("down")) menuCursor = p0 + (k + 1) % n;
    const col2 = k >= SELECT_ROWS;
    if (input.justPressed("left")) { if (col2) menuCursor -= SELECT_ROWS; else if (hasPage(0)) { turnPage(0); menuCursor += SELECT_ROWS; } }
    if (input.justPressed("right")) { if (!col2 && k + SELECT_ROWS < n) menuCursor += SELECT_ROWS; else if (col2 && hasPage(1)) { turnPage(1); menuCursor = Math.min(STAGES.length - 1, menuCursor - SELECT_ROWS); } }
    if (input.justPressed("action")) pickStage(menuCursor);
    if (input.justPressed("menu") || input.justPressed("cancel")) scene = "title";
  },
  draw(ctx) {
    drawBattleBase(ctx, false);
    ctx.fillStyle = "rgba(10,10,20,0.6)"; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    text(ctx, "ステージ選択", CONFIG.WIDTH / 2, 26, { size: 12, bold: true, align: "center", color: "2", outline: 3 });
    for (const i of pageStages()) {
      const st = STAGES[i], r = stageRect(i), open = stageUnlocked(i);
      const hover = !adWin && !langOpen && input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r);
      const ad = stageReached(i) && stageNeedsAd(i), g = ad ? adGroup(i) : null;
      if (hover) menuCursor = i;
      drawPanel(ctx, r, menuCursor === i, open ? "9" : "f");
      // 上の行: 番号と名前・右に（仲間が加わるなら顔と名前・クリア済み・広告）。下の行: 中身のひとこと（開いている面だけ）
      const fx = 32;
      if (st.join && open) drawFace(ctx, st.join, r.x + 4, r.y + 3, 26);
      text(ctx, `${i + 1}. ${L(open || ad ? st.name : "？？？")}`, r.x + fx, r.y + 13, { size: 9, bold: true, color: open ? "1" : "e", maxWidth: 112 });
      const right = ad ? (g.first === g.last ? L("📺 広告で {0} 面を開く", g.first + 1) : L("📺 広告で {0}〜{1} 面を開く", g.first + 1, g.last + 1))
        : i < save.cleared ? "クリア済み" : st.join && open ? (ROSTER[st.join].hero ? "" : "＋") + L(ROSTER[st.join].name) : "";
      if (right) text(ctx, right, r.x + r.w - 5, r.y + 12, { size: 6, align: "right", color: ad ? "3" : i < save.cleared ? "5" : "c" });
      if (open) text(ctx, st.text, r.x + fx, r.y + 25, { size: 6, color: "d", maxWidth: r.w - fx - 6 });
    }
    // ページの切り替え（前・次のボタンと、真ん中に「1 / 2」）
    for (const j of [0, 1]) {
      if (!hasPage(j)) continue;
      const r = pageRect(j), on = !adWin && !langOpen && input.mouse.inside && inRect(input.mouse.x, input.mouse.y, r);
      drawButton(ctx, r, pageLabel(j), { size: 7, on });
    }
    text(ctx, `${selectPage() + 1} / ${pageCount()}`, CONFIG.WIDTH / 2, 231, { size: 8, bold: true, align: "center", color: "2", outline: 2 });
    // 選んでいる面が開いていなければ、開き方
    const cur = STAGES[menuCursor];
    if (cur && !adWin && !langOpen && !stageUnlocked(menuCursor)) text(ctx, stageReached(menuCursor) ? "広告を見ると開く" : "前のステージをクリアすると開く", CONFIG.WIDTH / 2, 251, { size: 7, align: "center", color: "2", outline: 2 });
    keyText(ctx, "クリック / [↑↓←→] と [Enter] で選ぶ（[←][→] で端からページを変える） ・ [Esc] でタイトルへ", CONFIG.WIDTH / 2, 264, { size: 6, align: "center", color: "d", outline: 2 });
    // 右上の Language（どちらの言葉でも英語で出す。日本語が読めない人も見つけられるように）
    const lr = langButtonRect();
    drawPanel(ctx, lr, input.mouse.inside && inRect(input.mouse.x, input.mouse.y, lr), "f");
    drawSprite(ctx, "icon_lang", lr.x + 4, lr.y + 4);
    ctx.fillStyle = col("1"); ctx.font = "bold 7px sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText("Language", lr.x + 15, lr.y + lr.h / 2 + 0.5); ctx.textBaseline = "alphabetic";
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
    for (const j of [0, 1]) if (hasPage(j) && inRect(x, y, pageRect(j))) { turnPage(j); return; }
    for (const i of pageStages()) if (inRect(x, y, stageRect(i))) pickStage(i);
  },
};

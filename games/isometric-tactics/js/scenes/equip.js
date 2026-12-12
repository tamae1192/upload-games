"use strict";

// ===== 場面: 装備（世界地図から開く）。左に仲間・真ん中に 3 つの枠と値・右に持ち物。Godot では equip.tscn =====
// 使うもの: CONFIG・ROSTER・scene（state.js）・input・juice・save（core/save.js）・levelData（progression/level.js）
//           ・ITEMS と SLOTS と SLOT_NAME と itemText と canEquip と equipOf と setEquip と ownedCount と usedCount と holdersOf と partyIds と unitStats（items/items.js）
//           ・drawPanel と drawButton と drawFace（ui/widgets.js）・drawSprite（sprites.js）・inRect と text と keyText と col（core/util.js）
// 操作: ↑↓ でその列の中を選ぶ。→・Enter で右の列へ（持ち物の列の Enter は付ける）。←・Esc で左の列へ（仲間の列の Esc は地図へ）
// マウス: 押して選ぶ（重ねただけでは選ばない）。持ち物は押すと選んで値を比べ、右下の「装備する」か、同じ物をもう一度押すと付ける

// col: 0 仲間・1 枠・2 持ち物。who・slot・pick は各列で選んでいる番号
const eq = { col: 0, who: 0, slot: 0, pick: 0 };
function goEquip() {
  grantStarters();
  scene = "equip";
  Object.assign(eq, { col: 0, who: 0, slot: 0, pick: 0 });
  juice.sfx({ type: "square", freq: 660, dur: 0.05, vol: 0.06 });
}
function leaveEquip() { scene = "select"; juice.sfx({ type: "square", freq: 440, dur: 0.05, vol: 0.06 }); }
const eqRid = () => partyIds()[eq.who];
// 今の枠に付けられる持ち物（先頭の null は「はずす」）
function pickList() {
  const rid = eqRid(), slot = SLOTS[eq.slot];
  return [null, ...Object.keys(save.items).filter(id => ITEMS[id] && ITEMS[id].slot === slot && ownedCount(id) > 0 && canEquip(rid, id))];
}
const EQ_ROWS = 9;   // 持ち物の列に一度に出す数（多ければ選んでいる所までずらす）
function pickTop() { return Math.max(0, Math.min(eq.pick - EQ_ROWS + 1, pickList().length - EQ_ROWS)); }
function whoRect(i) { return { x: 8, y: 32 + i * 29, w: 128, h: 27 }; }
function slotRect(j) { return { x: 144, y: 72 + j * 28, w: 162, h: 25 }; }
function pickRect(k) { return { x: 314, y: 32 + k * 21, w: 158, h: 19 }; }
function eqBackRect() { return { x: 8, y: CONFIG.HEIGHT - 22, w: 64, h: 16 }; }
function eqApplyRect() { return { x: 404, y: CONFIG.HEIGHT - 22, w: 72, h: 16 }; }
// 持ち物の列で選んでいる物が、今付けている物と違うか（「装備する」を出す）
function eqCanApply() { return eq.col === 2 && (pickList()[eq.pick] || null) !== (equipOf(eqRid())[SLOTS[eq.slot]] || null); }

function choosePick(k) {
  const id = pickList()[k];
  setEquip(eqRid(), SLOTS[eq.slot], id === undefined ? null : id);
  juice.sfx({ type: "square", freq: id ? 880 : 440, freqEnd: id ? 1320 : 330, dur: 0.1, vol: 0.07 });
  eq.col = 1;
}
function eqMove(d) {
  if (eq.col === 0) { const n = partyIds().length; eq.who = (eq.who + d + n) % n; }
  else if (eq.col === 1) eq.slot = (eq.slot + d + SLOTS.length) % SLOTS.length;
  else { const n = pickList().length; eq.pick = (eq.pick + d + n) % n; }
}
function eqForward() {
  if (eq.col === 0) { eq.col = 1; eq.slot = 0; }
  else if (eq.col === 1) { eq.col = 2; const cur = equipOf(eqRid())[SLOTS[eq.slot]]; eq.pick = Math.max(0, pickList().indexOf(cur || null)); }
  else { choosePick(eq.pick); return; }
  juice.sfx({ type: "square", freq: 660, dur: 0.04, vol: 0.05 });
}
function eqBack() { if (eq.col === 0) leaveEquip(); else eq.col--; }

// 選んでいる持ち物に付け替えたときの値（持ち物の列にいるときだけ）
function previewEquip() {
  if (eq.col !== 2) return null;
  const e = { ...equipOf(eqRid()) }, id = pickList()[eq.pick];
  if (id) e[SLOTS[eq.slot]] = id; else delete e[SLOTS[eq.slot]];
  return e;
}

function drawItemLine(ctx, id, x, y, color = "1") {
  if (!id) { text(ctx, "― なし", x, y + 4, { size: 8, color: "e" }); return; }
  drawItem(ctx, id, x + 5, y + 1);
  text(ctx, ITEMS[id].name, x + 14, y + 4, { size: 8, bold: true, color });
}

const equipScene = {
  update() {
    if (input.justPressed("up")) eqMove(-1);
    if (input.justPressed("down")) eqMove(1);
    if (input.justPressed("right") || input.justPressed("action")) eqForward();
    if (input.justPressed("left") || input.justPressed("cancel") || input.justPressed("menu")) eqBack();
  },
  draw(ctx) {
    ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    const img = worldMapImage();   // 後ろに世界地図を暗く敷く
    if (img) { ctx.globalAlpha = 0.25; ctx.drawImage(img, 0, 0, CONFIG.WIDTH, CONFIG.HEIGHT); ctx.globalAlpha = 1; }
    text(ctx, "装備", CONFIG.WIDTH / 2, 20, { size: 12, bold: true, align: "center", color: "2", outline: 3 });
    const m = input.mouse, hov = r => m.inside && inRect(m.x, m.y, r);
    // 左: 仲間
    partyIds().forEach((id, i) => {
      const r = whoRect(i), r0 = ROSTER[id];
      drawPanel(ctx, r, eq.who === i, eq.col === 0 && eq.who === i ? "a" : "9");
      drawFace(ctx, id, r.x + 3, r.y + 2, 23);
      text(ctx, r0.name, r.x + 30, r.y + 12, { size: 8, bold: true });
      text(ctx, `Lv ${levelData(id).lv}  ${L(CONFIG.KINDS[r0.kind].name)}`, r.x + 30, r.y + 22, { size: 6, color: "d" });
    });
    // 真ん中: 選んでいる仲間の 3 つの枠と値
    const rid = eqRid(), r0 = ROSTER[rid], cur = equipOf(rid);
    drawFace(ctx, rid, 146, 32, 34);
    text(ctx, r0.name, 186, 44, { size: 10, bold: true, color: "2", outline: 2 });
    text(ctx, `Lv ${levelData(rid).lv}  ${L(CONFIG.KINDS[r0.kind].name)}`, 186, 58, { size: 7, color: "d" });
    SLOTS.forEach((s, j) => {
      const r = slotRect(j), on = eq.col >= 1 && eq.slot === j;
      drawPanel(ctx, r, on, eq.col === 1 && on ? "a" : "9");
      text(ctx, SLOT_NAME[s], r.x + 5, r.y + 9, { size: 6, color: "d" });
      drawItemLine(ctx, cur[s], r.x + 6, r.y + 15);
    });
    const now = unitStats(rid), pv = previewEquip(), next = pv ? unitStats(rid, pv) : null;
    const rows = [["体力", "hp", 0, 1], ["攻撃", "atk", 0, 1], ["速さ", "speed", 1, 1], ["攻撃の間隔", "cd", 2, -1], ["射程", "range", 1, 1]];
    rows.forEach(([name, k, digits, better], j) => {
      const y = 166 + j * 11, a = now[k], b = next ? next[k] : a;
      text(ctx, name, 148, y, { size: 7, color: "d" });
      text(ctx, a.toFixed(digits), 240, y, { size: 7, bold: true, align: "right" });
      if (next && Math.abs(b - a) > 1e-6) text(ctx, `→ ${b.toFixed(digits)}`, 246, y, { size: 7, bold: true, color: (b - a) * better > 0 ? "c" : "3" });
    });
    // 右: 持ち物（枠を選んでいる間は、その枠に付けられる物）
    drawPanel(ctx, { x: 310, y: 28, w: 166, h: 216 }, false, "f");
    if (eq.col === 0) text(ctx, "枠を押すか → で装備を選ぶ", 393, 120, { size: 8, align: "center", color: "d" });
    else {
      const list = pickList(), top = pickTop();
      list.slice(top, top + EQ_ROWS).forEach((id, n) => {
        const k = top + n, r = pickRect(n), on = eq.col === 2 && eq.pick === k;
        drawPanel(ctx, r, on, on ? "a" : "9");
        if (!id) { text(ctx, "はずす", r.x + 6, r.y + 13, { size: 8, color: "d" }); return; }
        drawItemLine(ctx, id, r.x + 4, r.y + 6, cur[SLOTS[eq.slot]] === id ? "2" : "1");
        const free = ownedCount(id) - usedCount(id), who = holdersOf(id, rid);
        text(ctx, who.length && free <= 0 ? L("{0}が装備中", L(ROSTER[who[0]].name)) : `×${ownedCount(id)}`, r.x + r.w - 4, r.y + 13, { size: 6, align: "right", color: "d" });
      });
      if (list.length === 1) text(ctx, "付けられる物がまだない", 393, 70, { size: 7, align: "center", color: "e" });
      const id = eq.col === 2 ? list[eq.pick] : cur[SLOTS[eq.slot]];
      if (id) text(ctx, itemText(id), 393, 236, { size: 7, align: "center", color: "c" });
    }
    const br = eqBackRect();
    drawButton(ctx, br, "もどる", { size: 7, on: hov(br) });
    if (eqCanApply()) { const ar = eqApplyRect(); drawButton(ctx, ar, pickList()[eq.pick] ? "装備する" : "はずす", { size: 7, on: true }); }
    keyText(ctx, "[↑][↓] 選ぶ ・ [→][Enter] 決める ・ [←][Esc] もどる", 80, CONFIG.HEIGHT - 10, { size: 6, color: "d" });
  },
  tap(x, y) {
    if (inRect(x, y, eqBackRect())) { leaveEquip(); return; }
    const n = partyIds().length;
    const click = () => juice.sfx({ type: "square", freq: 660, dur: 0.04, vol: 0.05 });
    if (eqCanApply() && inRect(x, y, eqApplyRect())) { choosePick(eq.pick); return; }
    for (let i = 0; i < n; i++) if (inRect(x, y, whoRect(i))) { eq.who = i; eq.col = 0; click(); return; }   // 仲間を選ぶだけ
    for (let j = 0; j < SLOTS.length; j++) if (inRect(x, y, slotRect(j))) { eq.slot = j; eq.col = 1; eqForward(); return; }   // 枠を押すと持ち物の列を開く
    if (eq.col === 2) {   // 持ち物は、押すと選ぶ（値を比べる）。選んでいる物をもう一度押すと付ける
      const top = pickTop(), len = pickList().length;
      for (let k = top; k < Math.min(len, top + EQ_ROWS); k++) if (inRect(x, y, pickRect(k - top))) {
        if (eq.pick === k) choosePick(k); else { eq.pick = k; click(); }
        return;
      }
    }
  },
};

"use strict";

// ===== 入力（行動名で見る。Godot の Input Map と同じ名前） =====
// 使うもの: CONFIG・canvas と toLogical（screen.js）・juice（音の解禁）・inRect（util.js）・scene（state.js）と jumpButtonRect（ui/layout.js）は実行時だけ

// 攻撃の 3 つのボタンはキーに割り当てない（画面のボタンをマウスかタップで押す）
const KEYMAP = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",   // up はメニューとジャンプ、down はメニューだけで使う
  Space: "action", Enter: "action",
  Escape: "menu",   // ポーズ・ひとつ前の画面へ
  KeyL: "lang",     // タイトルでことばを切り替える
};
const input = {
  held: new Set(), pressed: new Set(), touchHeld: new Set(),
  pointers: new Map(), taps: [],
  // 指で触っているか（スマホ）。指で触ると true、マウスかキーを使うと false。最初は端末で決める
  touchMode: matchMedia("(pointer: coarse)").matches,
  isDown(a) { return this.held.has(a) || this.touchHeld.has(a); },
  justPressed(a) { return this.pressed.has(a); },
  // ゲームの画面の左半分・右半分を押している間は left・right（指でもマウスでも）
  updateTouch() {
    this.touchHeld.clear();
    if (scene !== "play") return;
    for (const p of this.pointers.values()) {
      if (p.y < CONFIG.HUD_HEIGHT || p.y >= CONFIG.FIELD_BOTTOM) continue;
      this.touchHeld.add(p.x < CONFIG.WIDTH / 2 ? "left" : "right");
    }
  },
  endFrame() { this.pressed.clear(); this.taps.length = 0; },
};
addEventListener("keydown", e => {
  const a = KEYMAP[e.code]; if (!a) return;
  e.preventDefault();
  if (!input.held.has(a)) input.pressed.add(a);
  input.held.add(a);
  input.touchMode = false;
  juice.unlockAudio();
});
addEventListener("keyup", e => { const a = KEYMAP[e.code]; if (a) input.held.delete(a); });

// マウス・タップ（押した位置は taps に積み、押している間の位置は pointers に持つ）
canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  juice.unlockAudio();
  input.touchMode = e.pointerType === "touch";
  const p = toLogical(e);
  input.pointers.set(e.pointerId, { ...p, startY: p.y, swiped: false });
  input.taps.push(p);
  if (input.touchMode && scene === "play" && inRect(p.x, p.y, jumpButtonRect())) input.pressed.add("up");   // ジャンプのボタン
  if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
});
// マウス: ゲームの画面を上へ JUMP_SWIPE_PX なぞると、プレイ中は up（ジャンプ）を押したことにする（1 回なぞって 1 回）
canvas.addEventListener("pointermove", e => {
  const p = input.pointers.get(e.pointerId); if (!p) return;
  Object.assign(p, toLogical(e));
  if (!p.swiped && !input.touchMode && scene === "play" && p.startY - p.y >= CONFIG.JUMP_SWIPE_PX) { p.swiped = true; input.pressed.add("up"); }
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, e => input.pointers.delete(e.pointerId));

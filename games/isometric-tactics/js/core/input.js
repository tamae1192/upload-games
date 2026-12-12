"use strict";

// ===== 入力（キーは行動名で見る。Godot の Input Map と同じ名前）。マウスは押した位置・今の位置・ホイール =====
// 使うもの: CONFIG・canvas と toLogical（core/screen.js）・juice（音の解禁）

const KEYMAP = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  Enter: "action",                     // 決定・会話を進める
  KeyQ: "skill",                       // 技（シーフのマキビシ・リオの回転剣）
  KeyE: "magic",                       // 魔法（メイジが指した場所に落とす）
  KeyR: "heal",                        // 回復（ヒーラーが指した味方に寄って治す）
  Space: "menu",                       // 一時停止・再開（戦闘）。ほかの場面では「もどる・閉じる」
  Escape: "cancel",                    // やめる（戦闘: 狙いをやめる → 選択を外す）。ほかの場面では「もどる・閉じる」
};
// 1〜9: 顔の列の n 番目のキャラと、その配下（同じ職業の名無しの仲間）を選ぶ（squad_1〜squad_9）
for (let n = 1; n <= 9; n++) KEYMAP["Digit" + n] = KEYMAP["Numpad" + n] = "squad_" + n;
const input = {
  held: new Set(), pressed: new Set(),
  taps: [],                  // このフレームにクリックした位置（論理ピクセル。離したときに積む）
  drags: [],                 // このフレームに終わったドラッグ { x0, y0, x1, y1 }
  drag: null,                // 押している間の { x0, y0, x1, y1, moved }
  mouse: { x: 0, y: 0, inside: false },   // 今のマウスの位置（押していなくても）
  wheel: 0,                  // このフレームのホイール（拡大縮小。+ で縮小）
  virtual: new Set(),        // 画面のボタンで押している行動（スマホのカメラのボタン。hud が毎フレーム決める）
  touch: matchMedia("(pointer: coarse)").matches,   // 指で遊んでいるか（最後に押したのが指か）。スマホのボタンを出す
  isDown(a) { return this.held.has(a) || this.virtual.has(a); },
  justPressed(a) { return this.pressed.has(a); },
  endFrame() { this.pressed.clear(); this.taps.length = 0; this.drags.length = 0; this.wheel = 0; },
};
addEventListener("keydown", e => {
  const a = KEYMAP[e.code]; if (!a) return;
  e.preventDefault();
  if (!input.held.has(a)) input.pressed.add(a);
  input.held.add(a);
  juice.unlockAudio();
});
addEventListener("keyup", e => { const a = KEYMAP[e.code]; if (a) input.held.delete(a); });

// 押して、ほとんど動かさずに離したらクリック。DRAG_MIN より動かしたらドラッグ
canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  juice.unlockAudio();
  if (e.button !== 0) return;
  input.touch = e.pointerType !== "mouse";
  const p = toLogical(e);
  input.drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, moved: false };
  Object.assign(input.mouse, p, { inside: true });
  if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", e => {
  const p = toLogical(e);
  Object.assign(input.mouse, p, { inside: true });
  const d = input.drag;
  if (d) {
    d.x1 = p.x; d.y1 = p.y;
    if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) >= CONFIG.DRAG_MIN) d.moved = true;
  }
});
canvas.addEventListener("pointerup", e => {
  const d = input.drag; if (!d) return;
  input.drag = null;
  if (e.pointerType !== "mouse") input.mouse.inside = false;   // 指を離したら、そこにマウスがあることにしない（端でカメラが動き続けないように）
  if (d.moved) input.drags.push(d);
  else input.taps.push({ x: d.x0, y: d.y0 });
});
canvas.addEventListener("pointercancel", () => { input.drag = null; });
canvas.addEventListener("pointerleave", () => { input.mouse.inside = false; });
canvas.addEventListener("contextmenu", e => e.preventDefault());
// ホイールとトラックパッドのピンチ（ピンチは ctrlKey 付きのホイールとして届く）
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  input.wheel += e.deltaY * (e.ctrlKey ? 4 : 1) * (e.deltaMode === 1 ? 16 : 1);
}, { passive: false });

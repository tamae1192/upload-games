"use strict";

// ===== 画面（canvas）。論理の大きさ WIDTH×HEIGHT を RENDER_SCALE 倍の細かさで描く =====
// 使うもの: CONFIG

const canvas = document.getElementById("game");
canvas.width = CONFIG.WIDTH * CONFIG.RENDER_SCALE;
canvas.height = CONFIG.HEIGHT * CONFIG.RENDER_SCALE;
const ctx = canvas.getContext("2d");
function fitCanvas() {
  const s = Math.min(innerWidth / CONFIG.WIDTH, innerHeight / CONFIG.HEIGHT);
  canvas.style.width = CONFIG.WIDTH * s + "px";
  canvas.style.height = CONFIG.HEIGHT * s + "px";
  fullscreen.place(s);
}

// ===== 全画面（ブラウザのアドレスバーやタブを消す）。右上の角のボタンと F キーで切り替える =====
// 押した瞬間（ブラウザのイベントの中）でないと全画面にできないので、ゲームのループを通さずここで受ける。
// 全画面にできないとき（iPhone の Safari・全画面を許していない iframe。CrazyGames は自前のボタンがある）はボタンを出さない
// Godot では DisplayServer.window_set_mode（Web に書き出すと同じ API を使う）
const fullscreen = {
  button: document.getElementById("fullscreen"),
  can() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); },
  on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggle() {
    if (!this.can()) return;
    const d = document, el = d.documentElement;
    if (this.on()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else {
      const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (p && p.catch) p.catch(() => {});
    }
  },
  // canvas の右上の角（論理で CONFIG.FULLSCREEN_BTN の四角）に置く。s は論理 1px が画面の何 px か
  place(s) {
    const b = this.button; if (!b) return;
    b.style.display = this.can() ? "block" : "none";
    const r = canvas.getBoundingClientRect(), B = CONFIG.FULLSCREEN_BTN;
    b.style.left = r.right - (B.x + B.w) * s + "px"; b.style.top = r.top + B.y * s + "px";
    b.style.width = B.w * s + "px"; b.style.height = B.w * s + "px"; b.style.fontSize = B.w * s * 0.7 + "px";
    b.textContent = this.on() ? "✕" : "⛶";
    b.title = this.on() ? "全画面をやめる (F)" : "全画面 (F)";
  },
};
fullscreen.button.addEventListener("click", e => { e.preventDefault(); fullscreen.toggle(); fullscreen.button.blur(); });
addEventListener("keydown", e => { if (e.code === "KeyF" && !e.repeat) fullscreen.toggle(); });
addEventListener("resize", fitCanvas);
document.addEventListener("fullscreenchange", fitCanvas);
document.addEventListener("webkitfullscreenchange", fitCanvas);
fitCanvas();

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * CONFIG.WIDTH, y: (e.clientY - r.top) / r.height * CONFIG.HEIGHT };
}

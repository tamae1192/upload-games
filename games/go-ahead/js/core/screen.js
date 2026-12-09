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
}
addEventListener("resize", fitCanvas);
fitCanvas();

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * CONFIG.WIDTH, y: (e.clientY - r.top) / r.height * CONFIG.HEIGHT };
}

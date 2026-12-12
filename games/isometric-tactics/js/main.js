"use strict";

// ===== 場面の切り替えとループ（Godot ではメインのシーンと SceneTree） =====
// 使うもの: すべて（最後に読む）

const SCENES = { title: titleScene, select: selectScene, equip: equipScene, battle: battleScene, talk: talkScene, result: resultScene };

// 場面ごとに鳴らす曲（null は止める）
function wantedMusic() {
  if (scene === "title" || scene === "select" || scene === "equip") return "title";
  if (scene === "result") return null;
  return stageMusic();
}

function update(realDt) {
  platform.setPlaying(scene === "battle" && !game.paused && !game.quitAsk && !game.result);
  if (platform.busy) { input.taps.length = 0; input.drags.length = 0; return; }   // 広告の間はゲームを止める（音は platform が止める）
  bgm.update(wantedMusic(), (scene === "battle" && game.paused) || scene === "talk");
  if (juice.hitstopLeft > 0) { juice.hitstopLeft -= realDt; return; }  // ヒットストップ中はゲームを止める
  for (const t of input.taps) SCENES[scene].tap(t.x, t.y);
  for (const d of input.drags) if (SCENES[scene].drag) SCENES[scene].drag(d);
  SCENES[scene].update(realDt, realDt);
}

function draw() {
  const RS = CONFIG.RENDER_SCALE;
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  SCENES[scene].draw(ctx);
  juice.drawFlash(ctx);
}

resetStage(0);   // タイトルの背景用
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);  // タブ復帰時の大ジャンプを防ぐ
  last = now;
  update(dt); draw(); input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

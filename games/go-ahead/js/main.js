"use strict";

// ===== 場面の切り替えとループ（Godot ではメインのシーンと SceneTree） =====
// 使うもの: すべて（最後に読む）

const SCENES = {
  title: titleScene, select: selectScene, play: playScene,
  levelup: levelupScene, replace: replaceScene, pause: pauseScene, clear: clearScene, gameover: gameoverScene, unlock: unlockScene,
};

// 場面ごとに鳴らす曲（null は止める。クリア・ゲームオーバーは効果音だけ）
function wantedMusic() {
  if (scene === "title" || scene === "select" || scene === "unlock") return "title";
  if (scene === "clear" || scene === "gameover") return null;
  if (game.phase === "boss") return boss.dead ? null : "boss";
  return "stage";
}

function update(dt) {
  input.updateTouch();
  platform.setPlaying(scene === "play");
  if (platform.busy) { input.taps.length = 0; return; }   // 広告の間はゲームを止める（音は platform が止める）
  bgm.update(wantedMusic(), scene === "pause");   // ヒットストップでも曲は止めない
  juice.update(dt);
  if (juice.hitstopLeft > 0) { juice.hitstopLeft -= dt; return; }  // ヒットストップ中はゲームを止める
  for (const t of input.taps) SCENES[scene].tap(t.x, t.y);
  SCENES[scene].update(dt);
  cam.z = game.z - CONFIG.CAM_BACK;
}

function draw() {
  const RS = CONFIG.RENDER_SCALE;
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  SCENES[scene].draw(ctx);
  juice.drawFlash(ctx);
}

applyLang();
resetStage(0);   // タイトルの背景用
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);  // タブ復帰時の大ジャンプを防ぐ
  last = now;
  update(dt); draw(); input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

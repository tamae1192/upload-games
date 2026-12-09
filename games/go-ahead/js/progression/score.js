"use strict";

// ===== スコア（進んだ距離・倒した敵・まとめ倒し・トゲ越え・ボス・クリア時の残りの体力）と、ステージごとのベスト。Godot では autoload の Progression =====
// 使うもの: CONFIG・game（state.js）・player・save と writeSave（core/save.js）
// 画面には触らない（HUD は game.points が増えたのを自分で見て弾ませる）

// 距離の分はいつでも game.z から出し、それ以外を game.points にためる
function scoreNow() { return game.points + Math.floor(game.z * CONFIG.SCORE_PER_M); }

function addScore(n) { game.points += n; }

// ステージの終わり（クリアかゲームオーバー）に 1 回。クリアなら残りの体力を足し、ベストを更新して保存する
function finishScore(cleared) {
  game.hpBonus = cleared ? Math.ceil(player.hp) * CONFIG.SCORE_HP_BONUS : 0;
  game.points += game.hpBonus;
  const s = scoreNow(), i = game.stageIndex;
  game.newRecord = s > (save.best[i] || 0);
  if (game.newRecord) {
    while (save.best.length < i) save.best.push(0);   // 飛ばしたステージは 0（null の穴を作らない）
    save.best[i] = s;
  }
  writeSave();
}

function bestScore(i) { return save.best[i] || 0; }

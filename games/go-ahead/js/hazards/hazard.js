"use strict";

// ===== トゲの床（道の幅いっぱい。ジャンプでしか越えられない）と、その出し方。Godot では hazard.tscn・spawner.gd =====
// 使うもの: CONFIG・game・player・progress（world/stage.js）・fillGroundQuad など（world/projection.js）・juice・addScore（progression/score.js）

function spawnHazard(z) {
  const hz = {
    z, dead: false, hit: false, cleared: false,
    update(dt) {
      const half = CONFIG.HAZARD_DEPTH / 2, dz = this.z - game.z;
      if (!this.hit && !this.cleared && Math.abs(dz) < half && !player.airborne()) {
        this.hit = true;   // 1 枚で当たるのは 1 回だけ
        player.hurt(CONFIG.HAZARD_DMG);
        juice.play("hazard_hit");
      }
      if (!this.hit && !this.cleared && dz < -half) {   // 踏まずに越えた
        this.cleared = true;
        addScore(CONFIG.SCORE_HAZARD);
        const p = project(player.x, game.z, 0.9);
        if (p) juice.popup(p.x, p.y, "+" + CONFIG.SCORE_HAZARD, "2", 8);
        juice.play("hazard_clear");
      }
      if (dz < -2) this.dead = true;   // 後ろへ流れていった
    },
    draw(ctx) {
      const half = CONFIG.HAZARD_DEPTH / 2, w = CONFIG.ROAD_HALF_WIDTH;
      fillGroundQuad(ctx, -w, w, this.z - half, this.z + half, "4", 0.55);
      const gap = CONFIG.HAZARD_SPIKE_GAP, n = Math.floor((w * 2) / gap), x0 = -(n - 1) * gap / 2;
      for (const [rz, shift] of [[this.z + half * 0.5, gap / 4], [this.z - half * 0.5, -gap / 4]]) {   // 奥の列から、互い違いに
        for (let i = 0; i < n; i++) drawWorldSprite(ctx, "spike", x0 + i * gap + shift, rz, 0, { scale: CONFIG.HAZARD_SPIKE_SCALE });
      }
    },
  };
  game.hazards.push(hz);
  return hz;
}

// 走っている間、ステージの hazardSec ごとに前に出す（進むほど短い間隔）。ボスの手前 HAZARD_END_MARGIN からは出さない
const hazardSpawner = {
  t: 0,
  reset() { this.t = game.stage.hazardSec[0]; },
  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    const st = game.stage;
    this.t = lerp(st.hazardSec[0], st.hazardSec[1], progress()) * rand(0.8, 1.2);
    const z = game.z + CONFIG.ENEMY_SPAWN_DZ;
    const nearWave = (st.waves || []).some(w => Math.abs(w.at - game.z) < CONFIG.WAVE_HAZARD_GAP);   // 見せ場とは重ねない
    if (z < st.length - CONFIG.HAZARD_END_MARGIN && !nearWave) spawnHazard(z);
  },
};

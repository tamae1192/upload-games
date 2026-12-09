"use strict";

// ===== 敵の出し方。Godot では spawner.gd =====
// - ランダム: 何体かのまとまりで出す（まとめて倒す気持ちよさのため）
// - 見せ場: ステージの waves に書いた距離で、決まった並びの群れを出す。前後はランダムを止めて目立たせる
// 使うもの: CONFIG・game・progress と runSpeed（world/stage.js）・spawnEnemy（enemies/enemy.js）・juice
const spawner = {
  t: 0, next: 0,
  reset() { this.t = 1; this.next = 0; },
  update(dt) {
    this.updateWaves();
    this.t -= dt;
    if (this.t > 0) return;
    const st = game.stage;
    this.t = lerp(st.spawnSec[0], st.spawnSec[1], progress()) * rand(0.7, 1.3);
    if (this.waveAhead() < CONFIG.WAVE_QUIET_SEC * runSpeed()) return;   // 見せ場の直前は出さない
    this.spawnGroup(pickWeighted(st.enemies));
  },
  spawnGroup(kind) {
    const st = game.stage;
    const n = DATA.enemies[kind].solo ? 1 : randInt(st.groupSize[0], st.groupSize[1]);   // solo の敵（固い敵）は 1 体で出る
    const cx = rand(-CONFIG.ENEMY_X_SPREAD, CONFIG.ENEMY_X_SPREAD);
    const row = Math.random() < 0.5;   // 横に並ぶか、縦に並ぶか
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * CONFIG.GROUP_SPACING;
      const x = clamp(row ? cx + off : cx, -CONFIG.ROAD_HALF_WIDTH + 0.2, CONFIG.ROAD_HALF_WIDTH - 0.2);
      spawnEnemy(kind, x, game.z + CONFIG.ENEMY_SPAWN_DZ + (row ? 0 : i * CONFIG.GROUP_SPACING * 1.5));
    }
  },

  // ---- 見せ場 ----
  waves() { return game.stage.waves || []; },
  // 次の見せ場まであと何 m か（無ければ Infinity）
  waveAhead() { const w = this.waves()[this.next]; return w ? w.at - game.z : Infinity; },
  updateWaves() {
    const list = this.waves();
    let fired = false;
    while (this.next < list.length && game.z >= list[this.next].at) { this.spawnWave(list[this.next]); this.next++; fired = true; }
    if (!fired) return;
    this.t = Math.max(this.t, CONFIG.WAVE_REST_SEC);
    game.banner = { text: t("banner.wave"), sub: "!!", t: CONFIG.WAVE_WARN_SEC };
    juice.play("wave_warn");
  },
  // 並び: row = 横 1 列 / column = 縦 1 列 / wedge = V 字（先頭が手前）/ grid = cols 列の四角
  spawnWave(w) {
    const half = CONFIG.ROAD_HALF_WIDTH - 0.2, sp = w.spacing ?? CONFIG.WAVE_SPACING;
    const cx = w.x ?? 0, z0 = game.z + CONFIG.ENEMY_SPAWN_DZ + (w.dz ?? 0);
    for (let i = 0; i < w.count; i++) {
      let x = cx, dz = 0;
      if (w.shape === "row") x = cx + (i - (w.count - 1) / 2) * Math.min(sp, w.count > 1 ? (half * 2) / (w.count - 1) : sp);
      else if (w.shape === "column") dz = i * sp * 1.5;
      else if (w.shape === "wedge") { const k = Math.ceil(i / 2); x = cx + (i % 2 ? -k : k) * sp; dz = k * sp * 1.5; }
      else if (w.shape === "grid") { const c = w.cols ?? 4, r = Math.floor(i / c); x = cx + (i % c - (c - 1) / 2) * sp; dz = r * sp * 1.5; }
      spawnEnemy(w.kind, clamp(x, -half, half), z0 + dz);
    }
  },
};

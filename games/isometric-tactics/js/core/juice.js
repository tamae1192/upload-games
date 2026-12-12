"use strict";

// ===== 手触りの演出（ヒットストップ・揺れ・粒・浮く文字・画面の光・音）。Godot では autoload の Juice =====
// 使うもの: CONFIG・platform（音を鳴らしてよいか）・DATA.sounds（data.js）・PALETTE・col と text（core/util.js）・SPRITES と drawSprite（sprites.js。popupIcon）
// 粒と浮く文字の位置はマップの上の画面座標（カメラの変換の中で描く）
const juice = {
  hitstopLeft: 0, shakePower: 0, particles: [], popups: [], flashLeft: 0, flashColor: "4",
  audio: null, sfxLast: {},
  hitstop(sec = CONFIG.HITSTOP_SEC) { this.hitstopLeft = Math.max(this.hitstopLeft, sec); },
  shake(power = CONFIG.SHAKE_POWER) { this.shakePower = Math.max(this.shakePower, power); },
  burst(x, y, color = "2", n = CONFIG.PARTICLE_COUNT, speed = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.4, life: 0.3 + Math.random() * 0.3, color: col(color) });
    }
  },
  // 浮き上がって消える文字（ダメージの数字など）
  // 文字の代わりに小さなドット絵（SPRITES の名前）を浮かべる
  popupIcon(x, y, sprite) {
    this.popups.push({ x, y, sprite, life: CONFIG.POPUP_SEC });
  },
  popup(x, y, str, color = "1", size = 8) {
    this.popups.push({ x, y, str, color, size, life: CONFIG.POPUP_SEC });
  },
  // 画面全体を一瞬その色にする（味方がやられたときなど）
  flash(color = "4") { this.flashLeft = CONFIG.FLASH_SEC; this.flashColor = color; },
  unlockAudio() {
    if (!this.audio) this.audio = new (window.AudioContext || window.webkitAudioContext)();
    platform.sound();   // 広告の間・ゲームサイトのミュートの間は止めたまま
  },
  // data/sounds.json の名前で鳴らす（効果音の中身はここに書かず、data/ にまとめる）。1 つの名前に音をいくつか並べられる（delay でずらす）
  play(name) {
    const notes = DATA.sounds[name];
    if (!notes) { console.warn("data/sounds.json に無い音: " + name); return; }
    for (const n of notes) this.sfx(n);
  },
  // ファミコン風の音: type は square / triangle / sawtooth / noise
  // key を付けると、同じ key の音は SFX_MIN_GAP 秒に 1 回までにする（大勢が同時に当てたときのうるささを防ぐ）
  sfx({ type = "square", freq = 440, freqEnd = freq, dur = 0.1, vol = 0.12, delay = 0, key = null } = {}) {
    const ac = this.audio; if (!ac) return;
    if (key) {
      if (ac.currentTime - (this.sfxLast[key] || -1) < CONFIG.SFX_MIN_GAP) return;
      this.sfxLast[key] = ac.currentTime;
    }
    const t = ac.currentTime + delay, g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(ac.destination);
    let src;
    if (type === "noise") {
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      src = ac.createBufferSource(); src.buffer = buf;
    } else {
      src = ac.createOscillator(); src.type = type;
      src.frequency.setValueAtTime(freq, t);
      src.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    }
    src.connect(g); src.start(t); src.stop(t + dur);
  },
  // 粒・文字・揺れは、一時停止や会話の間は止める（呼ぶ側が dt を渡さない）
  update(dt) {
    this.shakePower = Math.max(0, this.shakePower - CONFIG.SHAKE_DECAY * dt);
    this.flashLeft = Math.max(0, this.flashLeft - dt);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.vx *= 0.92; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.popups) { p.y -= CONFIG.POPUP_RISE * dt; p.life -= dt; }
    this.popups = this.popups.filter(p => p.life > 0);
  },
  clear() { this.particles.length = 0; this.popups.length = 0; this.shakePower = 0; this.flashLeft = 0; this.hitstopLeft = 0; },
  shakeOffset() {
    const s = this.shakePower;
    return [(Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s];
  },
  draw(ctx) {
    for (const p of this.particles) { ctx.fillStyle = p.color; ctx.fillRect(p.x - 0.5, p.y - 0.5, 1.5, 1.5); }
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life / CONFIG.POPUP_SEC * 2);
      if (p.sprite) { const s = SPRITES[p.sprite]; drawSprite(ctx, p.sprite, Math.round(p.x - s[0].length / 2), Math.round(p.y - s.length)); }
      else text(ctx, p.str, p.x, p.y, { size: p.size, bold: true, color: p.color, align: "center", outline: 2 });
    }
    ctx.globalAlpha = 1;
  },
  drawFlash(ctx) {
    if (this.flashLeft <= 0) return;
    ctx.globalAlpha = this.flashLeft / CONFIG.FLASH_SEC * 0.3;
    ctx.fillStyle = col(this.flashColor);
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.globalAlpha = 1;
  },
};

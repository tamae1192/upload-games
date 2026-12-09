"use strict";

// ===== 手触りの演出（ヒットストップ・揺れ・粒・浮く文字・画面の光・音）。Godot では autoload の Juice =====
// 使うもの: CONFIG・platform（音を鳴らしてよいか）・DATA.sounds（data.js）・PALETTE・col と text（core/util.js）
const juice = {
  hitstopLeft: 0, shakePower: 0, particles: [], popups: [], flashLeft: 0, flashColor: "4",
  audio: null, sfxLast: {},
  hitstop(sec = CONFIG.HITSTOP_SEC) { this.hitstopLeft = Math.max(this.hitstopLeft, sec); },
  shake(power = CONFIG.SHAKE_POWER) { this.shakePower = Math.max(this.shakePower, power); },
  burst(x, y, color = PALETTE["2"], n = CONFIG.PARTICLE_COUNT) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.3, color });
    }
  },
  // 浮き上がって消える文字（ダメージの数字など）
  popup(x, y, str, color = "1", size = 8) {
    this.popups.push({ x, y, str, color, size, life: CONFIG.POPUP_SEC });
  },
  // ぴょこっと出る文字: 小さく出て大きく弾み、元の大きさに戻りながら跳ねて落ちる（経験値の数字など）
  pop(x, y, str, color = "1", size = 9) {
    const p = { x, y, str, color, size, life: CONFIG.POP_SEC, max: CONFIG.POP_SEC, pop: true, vy: -CONFIG.POP_JUMP };
    this.popups.push(p);
    return p;
  },
  // 出ている pop の文字を書き換えて、もう一度弾ませる
  repop(p, str, color = p.color) {
    Object.assign(p, { str, color, life: p.max, vy: -CONFIG.POP_JUMP * 0.6 });
  },
  // 画面全体を一瞬その色にする（被弾など）
  flash(color = "4") { this.flashLeft = CONFIG.FLASH_SEC; this.flashColor = color; },
  unlockAudio() {
    if (!this.audio) this.audio = new (window.AudioContext || window.webkitAudioContext)();
    platform.sound();   // 広告の間・ゲームサイトのミュートの間は止めたまま
  },
  // ファミコン風の音: type は square / triangle / sawtooth / noise
  // key を付けると、同じ key の音は SFX_MIN_GAP 秒に 1 回までにする（大量に当たったときのうるささを防ぐ）
  // data/sounds.json の名前で鳴らす（効果音の中身はここに書かず、data/ にまとめる）。pitch は高さの倍率（続けて拾うと上がる音など）
  play(name, pitch = 1) {
    const notes = DATA.sounds[name];
    if (!notes) { console.warn("data/sounds.json に無い音: " + name); return; }
    for (const n of notes) {
      const freq = (n.freq || 440) * pitch;
      this.sfx({ ...n, freq, freqEnd: (n.freqEnd || n.freq || 440) * pitch });
    }
  },
  sfx({ type = "square", freq = 440, freqEnd = freq, dur = 0.1, vol = 0.15, delay = 0, key = null } = {}) {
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
  update(dt) {
    this.shakePower = Math.max(0, this.shakePower - CONFIG.SHAKE_DECAY * dt);
    this.flashLeft = Math.max(0, this.flashLeft - dt);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.popups) {
      if (p.pop) { p.vy += CONFIG.POP_GRAVITY * dt; p.y += p.vy * dt; } else p.y -= CONFIG.POPUP_RISE * dt;
      p.life -= dt;
    }
    this.popups = this.popups.filter(p => p.life > 0);
  },
  shakeOffset() {
    const s = this.shakePower;
    return [(Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s];
  },
  draw(ctx) {
    for (const p of this.particles) { ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life / (p.max || CONFIG.POPUP_SEC) * 2);
      let size = p.size;
      if (p.pop) {
        const age = p.max - p.life, k = CONFIG.POP_OVERSHOOT;
        size *= age < CONFIG.POP_GROW_SEC ? lerp(0.3, k, age / CONFIG.POP_GROW_SEC)
          : lerp(k, 1, Math.min(1, (age - CONFIG.POP_GROW_SEC) / CONFIG.POP_SETTLE_SEC));
      }
      text(ctx, p.str, p.x, p.y, { size, bold: true, color: p.color, align: "center", outline: 2 });
    }
    ctx.globalAlpha = 1;
  },
  drawFlash(ctx) {
    if (this.flashLeft <= 0) return;
    ctx.globalAlpha = this.flashLeft / CONFIG.FLASH_SEC * 0.35;
    ctx.fillStyle = col(this.flashColor);
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.globalAlpha = 1;
  },
};

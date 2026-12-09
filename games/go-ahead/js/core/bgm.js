"use strict";

// ===== BGM を鳴らす（MUSIC の曲を Web Audio で演奏する）。Godot では autoload の AudioStreamPlayer =====
// 使うもの: CONFIG・MUSIC（music.js）・juice.audio（core/juice.js。音はキーかタップで解禁される）
// 少し先（BGM_LOOKAHEAD 秒）までの音を、音の時計で予約していく。ゲームの dt ではなく音の時計で数えるので、ヒットストップでも曲は止まらない

const BGM_PARTS = {   // パートごとの音色と大きさ
  lead:  { type: "square",   vol: 0.05, sustain: 0.6 },
  bass:  { type: "triangle", vol: 0.09, sustain: 0.9 },
};

function noteFreq(name) {
  const m = /^([A-G])(#?)(-?\d)$/.exec(name);
  if (!m) return 0;
  const semi = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
  return 440 * Math.pow(2, (semi + (Number(m[3]) + 1) * 12 - 69) / 12);
}
// "A4 - - C5" → [{ note, len }, null, null, { note, len }]（のばす分を len に足す）
function parsePart(bars) {
  const toks = bars.join(" ").trim().split(/\s+/);
  return toks.map((t, i) => {
    if (t === "-" || t === ".") return null;
    let len = 1;
    while (toks[i + len] === "-") len++;
    return { note: t, len };
  });
}
const bgmSongs = {};
for (const name in MUSIC) {
  const s = MUSIC[name];
  bgmSongs[name] = { bpm: s.bpm, lead: parsePart(s.lead), bass: parsePart(s.bass), drums: parsePart(s.drums) };
}

const bgm = {
  current: null, step: 0, nextTime: 0, out: null, volume: 1,
  play(name) {
    if (this.current === name) return;
    this.current = name; this.step = 0; this.nextTime = 0;
  },
  // 1 フレームに 1 回呼ぶ。want = 鳴らしたい曲（null で止める）、quiet = ポーズなどで小さくする
  update(want, quiet) {
    this.play(want);
    const ac = juice.audio; if (!ac) return;
    if (!this.out) { this.out = ac.createGain(); this.out.connect(ac.destination); }
    this.out.gain.setTargetAtTime(CONFIG.BGM_VOLUME * (quiet ? CONFIG.BGM_QUIET_MUL : 1), ac.currentTime, CONFIG.BGM_FADE_SEC);
    if (!this.current) return;
    const song = bgmSongs[this.current], stepSec = 60 / song.bpm / 4;
    if (this.nextTime < ac.currentTime) this.nextTime = ac.currentTime + 0.05;   // 始めたとき・タブから戻ったとき
    while (this.nextTime < ac.currentTime + CONFIG.BGM_LOOKAHEAD) {
      for (const part of ["lead", "bass"]) {
        const ev = song[part][this.step % song[part].length];
        if (ev) this.tone(BGM_PARTS[part], noteFreq(ev.note), this.nextTime, ev.len * stepSec);
      }
      const d = song.drums[this.step % song.drums.length];
      if (d) this.drum(d.note, this.nextTime);
      this.step++;
      this.nextTime += stepSec;
    }
  },
  tone(p, freq, t, dur) {
    if (!freq) return;
    const ac = juice.audio, o = ac.createOscillator(), g = ac.createGain();
    o.type = p.type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p.vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(p.vol * p.sustain, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur * 0.95);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur);
  },
  drum(kind, t) {
    const ac = juice.audio, g = ac.createGain();
    g.connect(this.out);
    if (kind === "k") {   // バスドラ: 低く落ちるサイン波
      const o = ac.createOscillator();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g); o.start(t); o.stop(t + 0.15);
      return;
    }
    const dur = kind === "s" ? 0.12 : 0.03, vol = kind === "s" ? 0.07 : 0.025;   // スネア・ハイハット: ノイズ
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(g); src.start(t);
  },
};

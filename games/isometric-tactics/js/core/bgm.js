"use strict";

// ===== BGM を鳴らす（MUSIC の曲を Web Audio で演奏する）。Godot では autoload の AudioStreamPlayer =====
// 使うもの: CONFIG・MUSIC（music.js）・juice.audio（core/juice.js。音はキーかクリックで解禁される）
// 少し先（BGM_LOOKAHEAD 秒）までの音を、音の時計で予約していく。ゲームの dt ではなく音の時計で数えるので、ヒットストップでも曲は止まらない
// 音色: オルガン（倍音を重ねたサイン波。ゆっくり立ち上がり、のばしている間は弱まらない）・鐘（ずれた倍音で長く響く）・ティンパニ
// 全部に、礼拝堂のような長い残響（ConvolverNode）をかける

const ORGAN_PARTS = { soprano: 1, alto: 0.8, tenor: 0.8, bass: 1 };   // パートごとの大きさ
const ORGAN_HARMONICS = [[1, 1], [2, 0.5], [3, 0.22], [4, 0.18], [8, 0.06]];   // [倍音, 大きさ]（パイプオルガンの音栓を重ねた感じ）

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
  const s = MUSIC[name], song = { bpm: s.bpm, parts: {} };
  for (const part of ["soprano", "alto", "tenor", "bass", "bell", "drums"]) if (s[part]) song.parts[part] = parsePart(s[part]);
  bgmSongs[name] = song;
}

const bgm = {
  current: null, step: 0, nextTime: 0, out: null, dry: null, wet: null,
  play(name) {
    if (this.current === name) return;
    this.current = name; this.step = 0; this.nextTime = 0;
  },
  // 出口: 音 → dry（そのまま）と wet（残響）→ out → スピーカー
  setup(ac) {
    this.out = ac.createGain(); this.out.connect(ac.destination);
    this.dry = ac.createGain(); this.dry.connect(this.out);
    const rev = ac.createConvolver(), len = Math.floor(ac.sampleRate * CONFIG.BGM_REVERB_SEC);
    const ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    rev.buffer = ir;
    const wetGain = ac.createGain(); wetGain.gain.value = CONFIG.BGM_REVERB_WET;
    rev.connect(wetGain); wetGain.connect(this.out);
    this.wet = rev;
  },
  // 1 フレームに 1 回呼ぶ。want = 鳴らしたい曲（null で止める）、quiet = 一時停止などで小さくする
  update(want, quiet) {
    this.play(want);
    const ac = juice.audio; if (!ac) return;
    if (!this.out) this.setup(ac);
    this.out.gain.setTargetAtTime(this.current ? CONFIG.BGM_VOLUME * (quiet ? CONFIG.BGM_QUIET_MUL : 1) : 0, ac.currentTime, CONFIG.BGM_FADE_SEC);
    if (!this.current) return;
    const song = bgmSongs[this.current], stepSec = 60 / song.bpm / 4;
    if (this.nextTime < ac.currentTime) this.nextTime = ac.currentTime + 0.05;   // 始めたとき・タブから戻ったとき
    while (this.nextTime < ac.currentTime + CONFIG.BGM_LOOKAHEAD) {
      for (const part in song.parts) {
        const seq = song.parts[part], ev = seq[this.step % seq.length];
        if (!ev) continue;
        const t = this.nextTime, dur = ev.len * stepSec;
        if (part === "drums") this.drum(ev.note, t);
        else if (part === "bell") this.bell(noteFreq(ev.note), t);
        else this.organ(noteFreq(ev.note), t, dur, ORGAN_PARTS[part], part === "bass");
      }
      this.step++;
      this.nextTime += stepSec;
    }
  },
  // 音を dry と残響の両方へ流す
  route(node) { node.connect(this.dry); node.connect(this.wet); },
  organ(freq, t, dur, vol, pedal) {
    if (!freq) return;
    const ac = juice.audio, g = ac.createGain(), v = CONFIG.BGM_ORGAN_VOL * vol;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.06);   // パイプに息が入るように、少しゆっくり鳴り始める
    g.gain.setValueAtTime(v, t + Math.max(0.07, dur - 0.1));
    g.gain.linearRampToValueAtTime(0, t + dur);
    this.route(g);
    const harmonics = pedal ? [[0.5, 0.7], ...ORGAN_HARMONICS] : ORGAN_HARMONICS;   // バスは 1 オクターブ下の足鍵盤を足す
    for (const [mul, amp] of harmonics) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(freq * mul, t);
      o.detune.setValueAtTime((Math.random() - 0.5) * 6, t);   // わずかにずらして、パイプが何本も鳴っている感じに
      og.gain.value = amp;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.02);
    }
  },
  bell(freq, t) {
    if (!freq) return;
    const ac = juice.audio;
    for (const [mul, amp, decay] of [[1, 1, 3], [2.76, 0.45, 1.6], [5.4, 0.25, 0.8], [0.5, 0.3, 3.5]]) {
      const o = ac.createOscillator(), g = ac.createGain(), v = CONFIG.BGM_BELL_VOL * amp;
      o.type = "sine"; o.frequency.setValueAtTime(freq * mul, t);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g); this.route(g); o.start(t); o.stop(t + decay);
    }
  },
  drum(kind, t) {
    const ac = juice.audio, g = ac.createGain();
    this.route(g);
    if (kind === "k") {   // ティンパニ: 低く少し下がる音が長めに残る
      const o = ac.createOscillator();
      o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.5);
      g.gain.setValueAtTime(CONFIG.BGM_TIMPANI_VOL, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g); o.start(t); o.stop(t + 0.9);
      return;
    }
    const dur = 0.12, vol = CONFIG.BGM_TIMPANI_VOL * 0.3;   // 小太鼓: ノイズ
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(g); src.start(t);
  },
};

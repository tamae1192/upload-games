"use strict";

// ===== ゲームサイトの窓口（CrazyGames の SDK。仕様は docs/detail/ads.md）。Godot では autoload の Platform（Android なら広告のプラグイン） =====
// 使うもの: CONFIG・juice（広告の間とミュートの間は音を止める）
// ほかのコードは platform.rewarded(done)・platform.busy・platform.setPlaying(on)・platform.sound()・platform.locale() だけを使う。SDK の名前はここの外に出さない
// SDK が無いとき（手元で開いた・ネットが無い・CrazyGames の外）は、少し待って「見た」ことにする仮の中身で動く
// 試し: URL に ?ad=fail を付けると、仮の広告が失敗する（広告が出なかったときの動きを見る）

const platform = {
  sdk: null,        // 使える CrazyGames.SDK。無ければ null（仮の中身で動く）
  busy: false,      // 広告を出している間 true。その間 main.js はゲームを止める
  playing: false,   // 今プレイ中と知らせているか
  muted: false,     // ゲームサイトでミュートにされているか（SDK の settings.muteAudio）。ゲームの中の音の設定より優先する
  async init() {
    const sdk = window.CrazyGames && window.CrazyGames.SDK;
    if (!sdk) return;
    try {
      await sdk.init();
      if (sdk.environment !== "disabled") this.sdk = sdk;   // CrazyGames の外（disabled）では仮の中身で動く
    } catch (e) { /* SDK が使えなければ仮の中身で動く */ }
    if (!this.sdk) return;
    const game = this.sdk.game;
    this.muted = !!(game.settings && game.settings.muteAudio);
    if (game.addSettingsChangeListener) game.addSettingsChangeListener(s => { this.muted = !!s.muteAudio; this.sound(); });
    this.sound();
    if (this.playing) game.gameplayStart();
  },
  // ごほうびの広告。done(ok): ok なら最後まで見た（ごほうびを渡す）。出なかった・途中で閉じたら ok は false
  rewarded(done) {
    if (this.busy) return;
    this.busy = true;
    const end = ok => { this.busy = false; this.sound(); done(ok); };
    if (!this.sdk) {
      const fail = new URLSearchParams(location.search).get("ad") === "fail";
      setTimeout(() => end(!fail), CONFIG.AD_MOCK_WAIT_SEC * 1000);
      return;
    }
    this.sdk.ad.requestAd("rewarded", {
      adStarted: () => this.sound(),
      adFinished: () => end(true),
      adError: () => end(false),
    });
  },
  // プレイ中かどうかをゲームサイトに知らせる（遊んでいる間だけ true。メニュー・ポーズ・結果の画面では false）
  setPlaying(on) {
    if (on === this.playing) return;
    this.playing = on;
    if (this.sdk) on ? this.sdk.game.gameplayStart() : this.sdk.game.gameplayStop();
  },
  // 遊ぶ人の言語（"en-US" など）。CrazyGames の上では SDK の systemInfo.locale（取れなければ ""）、
  // それ以外（手元・GitHub Pages。SDK の local も）では日本語（"ja"）として扱う（初めは日本語で遊ぶ）
  locale() {
    if (!this.sdk || this.sdk.environment !== "crazygames") return "ja";   // 手元で SDK を試す（local）ときも日本語
    try { return this.sdk.user.systemInfo.locale || ""; } catch (e) { return ""; }
  },
  // 音を今の状態に合わせる: 広告の間とミュートの間は止め、それ以外は鳴らす（音の解禁・広告の前後・ミュートの切り替えで呼ぶ）
  sound() {
    const ac = juice.audio; if (!ac) return;
    this.busy || this.muted ? ac.suspend() : ac.resume();
  },
};
platform.init();

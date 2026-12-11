"use strict";

// ===== 言葉（日本語・英語）。Godot では TranslationServer（tr()）と .po / .csv =====
// 使うもの: save（core/save.js）・DATA.text_en（data/text_en.json）・platform.locale()（core/platform.js）
// 書くときは日本語のまま書き、画面に出すときに L() を通す（text() は中で通す）。
// 英語は data/text_en.json に「日本語 → 英語」で書く。無いものは日本語のまま出る。
// 数を入れる文は "倒した {0}" のように {0}・{1} で書き、L("倒した {0}", n) と呼ぶ

const LANGS = [["ja", "日本語"], ["en", "English"]];
// 今の言葉: 選んだ言葉（save.lang）。まだ選んでいなければ autoLang()
function lang() { return save.lang || autoLang(); }
// 選ぶ前の言葉: 遊ぶ人の言語（CrazyGames の locale）が日本語なら日本語、それ以外・取れないときは英語（CrazyGames の決まり）。CrazyGames の外では日本語（platform.locale() が "ja"）
function autoLang() { return /^ja\b/i.test(platform.locale()) ? "ja" : "en"; }
function L(str, ...args) {
  str = String(str);
  const tr = lang() === "en" && DATA.text_en[str];
  const s = typeof tr === "string" ? tr : str;
  return args.length ? s.replace(/\{(\d)\}/g, (m, i) => args[+i]) : s;
}
function setLang(id) { save.lang = id; writeSave(); }

"use strict";

// ===== ことば（日本語・英語）。画面の文は data/text.json、名前は data/*.json の各項目の en に書く（仕様は docs/detail/ui.md）。Godot では autoload の Lang =====
// 使うもの: DATA・save と writeSave（core/save.js、実行時だけ。選んだことばは save.lang に持つ）・platform.locale()（core/platform.js）

const LANGS = ["ja", "en"];   // 並べた順に切り替わる。先頭が元のことば（データの名前は先頭のことばで書く）

// 今のことば: 選んだことば（save.lang）。まだ選んでいなければ autoLang()
function lang() { return save.lang || autoLang(); }

// 画面の文: t("select.best", { score: 120 }) → 「ベスト 120」。{名前} を vars の値で埋める（Godot の String.format と同じ書き方）
function t(key, vars) {
  const e = DATA.text[key];
  if (!e) { console.warn("data/text.json に無い文: " + key); return key; }
  const s = e[lang()] ?? e[LANGS[0]];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}
// データの名前・説明: loc(weapon, "name")。今のことばの訳が無ければ、元（日本語）の値
function loc(obj, field) {
  const l = lang();
  return (l !== LANGS[0] && obj[l] && obj[l][field]) || obj[field];
}
function nextLang() {
  save.lang = LANGS[(LANGS.indexOf(lang()) + 1) % LANGS.length];
  writeSave();
  applyLang();
}
// 選ぶ前のことば: CrazyGames の外（手元・GitHub Pages）では日本語。CrazyGames の上では遊ぶ人の言語（locale）が日本語なら日本語、それ以外・取れないときは英語（CrazyGames の決まり）
function autoLang() { return /^ja\b/i.test(platform.locale()) ? "ja" : "en"; }
function applyLang() { document.documentElement.lang = lang(); }   // 始めるとき（main.js）と切り替えたとき

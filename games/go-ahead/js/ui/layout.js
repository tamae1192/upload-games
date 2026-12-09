"use strict";

// ===== 画面のボタンの位置（Godot では .tscn の中の Control の配置） =====
// 使うもの: CONFIG

function slotRect(i) {
  const total = CONFIG.SLOT_W * 3 + CONFIG.SLOT_GAP * 2;
  return { x: (CONFIG.WIDTH - total) / 2 + i * (CONFIG.SLOT_W + CONFIG.SLOT_GAP), y: CONFIG.SLOT_Y, w: CONFIG.SLOT_W, h: CONFIG.SLOT_H };
}

// スマホの横長のジャンプのボタン（指で触っているプレイ中だけ。攻撃のボタンのすぐ上。Godot では TouchScreenButton）
// 高さ TOUCH_JUMP_H のうち、下の帯に入りきらない分はゲームの画面の下の端に重なる
function jumpButtonRect() {
  const m = CONFIG.TOUCH_JUMP_MARGIN, h = CONFIG.TOUCH_JUMP_H;
  return { x: m, y: CONFIG.SLOT_Y - m - h, w: CONFIG.WIDTH - m * 2, h };
}

function cardRect(i) { return { x: 12, y: 92 + i * 48, w: 156, h: 42 }; }

// ステージの数で間を詰める（3 つまでは 60 おき、5 つなら 42 おき）。一覧は y 64〜280 に収める
function stageRect(i) {
  const n = DATA.stages.length, step = Math.min(60, 216 / n);
  return { x: 15, y: 64 + i * step, w: 150, h: step - 8 };
}

function menuButtonRect() { return { x: CONFIG.WIDTH - 19, y: 2, w: 17, h: 18 }; }   // プレイ中の右上の「II」
function backButtonRect() { return { x: 4, y: 6, w: 40, h: 16 }; }                     // ステージ選択の左上の「もどる」
function pauseItemRect(i) { return { x: 35, y: 120 + i * 34, w: 110, h: 26 }; }
function langButtonRect() { return { x: CONFIG.WIDTH - 52, y: 4, w: 48, h: 14 }; }   // タイトルの右上の「🌐 日本語」
function unlockItemRect(i) { return { x: 30, y: 150 + i * 30, w: 120, h: 24 }; }   // 広告でステージを開く画面のボタン
function reviveItemRect(i) { return { x: 30, y: 206 + i * 28, w: 120, h: 22 }; }   // ゲームオーバーの「広告を見て復活」「ステージ選択へ」
function discardRect() { return { x: 60, y: 196, w: 60, h: 22 }; }
function skipRect() { return { x: 60, y: 236, w: 60, h: 22 }; }   // レベルアップの「スキップ」（カードの下）

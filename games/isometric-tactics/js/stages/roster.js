"use strict";

// ===== 登場するキャラ（名前・職業・顔・色・特性の説明）。正本は data/roster.json。Godot では GameData.roster =====
// 使うもの: DATA（js/data.js）
// kind は CONFIG.KINDS のどれか（職業かモンスター）。体の絵は kind と同じ名前のドット絵
// hpMul・atkMul・speedMul・cdMul・rangeMul・radiusMul で、職業の値にキャラごとの倍率をかける（cdMul は小さいほど速く攻撃する）
// colors はドット絵の差し替えの枠（sprites.js）。scale は体の絵の大きさ、float は宙に浮いて揺れる
// hunt: 索敵（AGGRO_RANGE）の外からでも、最初からこちらへ向かってくる（ステージの units の opts でも 1 体ずつ付けられる）
// role: 特性のひとこと（加入の紹介・敵に重ねたマウスの説明）。joinLines: 加入したときに本人が話す 3 行
const ROSTER = DATA.roster;

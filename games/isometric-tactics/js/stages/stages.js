"use strict";

// ===== ステージの中身（マップの作り方・ユニットの配置・会話・勝ち負け）。正本は data/stages.json。Godot では GameData.stages =====
// 使うもの: DATA（js/data.js）
// map: world/map.js の buildMap に渡す（座標はマス。1 マスは人の足もとくらい）。units: [ロスターの id, 陣営, x, y, { tag, hold, aggro, facing }]
// join: このステージで仲間になるキャラ（ロスターの id。ステージ選択に顔を出す）。そのキャラは units で late にしておき、events の join で現れて紹介（joinLines）を出す
// talk の行: { who: ロスターの id, name: 名前を変えるとき, text }
// events: when（kills: 倒した数 / near: そのタグのユニットに味方が近づいた / time: 秒）を満たしたら 1 回だけ
//         talk（会話。戦闘は止まる）・spawn（増援）・aggro（そのタグのユニットを動かす）・music（曲を変える）
// win: allEnemies（敵の全滅）/ boss（boss のタグのユニットを倒す）。lose: hero（主人公が倒れる）
const STAGES = DATA.stages;

"use strict";

// ===== 調整する数値はすべてここ（Godot では config.gd に同じ名前で移す） =====
// ゲームの中身（攻撃・アイテム・敵・ステージ・効果音の一覧）は data/*.json（js/data.js の DATA）。ここは手触りと見た目の数値だけ
// 使うもの: なし（ほかの全部がこれを使う）
// 長さの単位は m（奥行き z・横 x・高さ h）。画面の位置は論理ピクセル
const CONFIG = {
  // 画面（縦長。RENDER_SCALE 倍の細かさで描いて文字をくっきりさせる）
  WIDTH: 180, HEIGHT: 320, RENDER_SCALE: 3,
  HUD_HEIGHT: 22, FIELD_BOTTOM: 250,
  SLOT_Y: 272, SLOT_W: 54, SLOT_H: 44, SLOT_GAP: 6,
  // 見え方（主人公の後ろから見る疑似 3D）
  HORIZON_Y: 62, CAM_HEIGHT: 3, CAM_BACK: 6, FOCAL: 330,
  SPRITE_M_PER_PX: 0.027,        // ドット絵 1 ドットが何 m か
  ROAD_HALF_WIDTH: 1.6, STRIPE_LEN: 2, DRAW_DIST: 40,
  DECOR_GAP: 6, DECOR_OFFSET: 0.9,
  // プレイヤー
  RUN_SPEED: 8,                  // 前に進む速さ m/秒
  PLAYER_SPEED: 3.2, PLAYER_ACCEL: 20, PLAYER_FRICTION: 24, PLAYER_X_LIMIT: 1.35,
  PLAYER_HP: 100, PLAYER_RADIUS: 0.25, PLAYER_HIT_DZ: 0.5, INVINCIBLE_SEC: 0.8,
  RUN_BOB_FREQ: 14, RUN_BOB_HEIGHT: 0.04,
  // ジャンプ（地面の敵・敵の弾・ボスの振り下ろしと横なぎを飛び越える。飛んでいる敵とボスの突進は避けられない）
  JUMP_SPEED: 5.5,               // 跳ぶ初速 m/秒
  JUMP_GRAVITY: 18,              // 落ちる重さ m/秒^2
  JUMP_CLEAR_H: 0.3,             // この高さ以上にいる間は、地面の攻撃に当たらない
  JUMP_BUFFER_SEC: 0.12,         // 着地の少し前に押しても、着地した瞬間に跳ぶ
  JUMP_SWIPE_PX: 16,             // マウス: ゲームの画面を上へこれだけなぞるとジャンプ（指で触ったときは下のジャンプのボタン）
  // 攻撃（狙うのは「近すぎず遠すぎない」敵）
  TARGET_MIN_DZ: 2.5, TARGET_MAX_DZ: 24, TARGET_IDEAL_DZ: 10, TARGET_X_WEIGHT: 2,
  SHOT_HEIGHT: 0.35, SHOT_LIFE: 2, SHOT_HIT_X: 0.2,
  AXE_SHOT_RADIUS: 0.2,           // 斧が敵の弾を切れる、弾の大きさ m
  WEAK_MUL: 1.6, WEAPON_MAX_LV: 5, SWITCH_FIRE_DELAY: 0.1, START_WEAPONS: 2,
  // 成長
  EXP_BASE: 6, EXP_GROWTH: 1.22, OFFER_COUNT: 3,
  // 経験値の玉（倒した所に落ち、拾うと経験値が入る）
  EXP_GEM_POP_SPEED: 3, EXP_GEM_GRAVITY: 14, EXP_GEM_SCATTER: 0.6, EXP_GEM_HOVER: 0.12,
  EXP_MAGNET_RADIUS: 1.1, EXP_MAGNET_SPEED: 14, EXP_PICKUP_RADIUS: 0.35, EXP_BOSS_DRIFT: 2.5,
  EXP_GEM_TIERS: [                // value 以上で、その色と大きさ
    { min: 1, color: "b", scale: 0.8 },
    { min: 4, color: "c", scale: 1.0 },
    { min: 10, color: "2", scale: 1.3 },
  ],
  EXP_CHAIN_SEC: 0.5, EXP_CHAIN_MAX: 12,   // 続けて拾うと音が上がっていく
  EXP_MERGE_SEC: 0.35,            // この間に拾った分は 1 つの数字にまとめて、増えるたびに弾ませる
  LEVELUP_DELAY: 0.4,             // 拾った数字が見えてから、レベルアップの画面を出すまで
  // 敵（種類は data/enemies.json）
  ENEMY_SPAWN_DZ: 36, ENEMY_HP_GROWTH: 1.2, ENEMY_X_SPREAD: 1.3, GROUP_SPACING: 0.7,
  ENEMY_HPBAR_SEC: 0.8, ENEMY_HPBAR_FADE: 0.25, ENEMY_HPBAR_W: 0.5, ENEMY_HPBAR_H: 0.06,   // 攻撃が当たった敵の頭の上に出す HP バー（出す秒数・消えていく秒数・幅と高さ m）
  ENEMY_SHOT_SPEED: 3.5, ENEMY_SHOT_RANGE: [6, 20],
  ENEMY_SHOT_HIT_X: 0.36, ENEMY_SHOT_HIT_Z: 0.28,   // 飛んでくる敵の弾（壁でないもの）が主人公に当たる幅 m（左右・前後）
  MULTI_KILL_COUNT: 3, MULTI_KILL_WINDOW: 0.2,
  // 見せ場（ステージの waves に書いた、決まった並びの群れ）
  WAVE_SPACING: 0.5,             // 並びの間隔 m（横 1 列は道に収まるように詰める）
  WAVE_QUIET_SEC: 2,             // 見せ場の前、この秒数はランダムな敵を出さない
  WAVE_REST_SEC: 2.5,            // 見せ場のあと、ランダムな敵を出すまで
  WAVE_HAZARD_GAP: 20,           // 見せ場の前後この距離 m にはトゲの床を出さない
  WAVE_WARN_SEC: 1.2,            // 「群れが来る！」を出す秒数
  // トゲの床（道の幅いっぱい。ジャンプでしか越えられない。出る間隔はステージの hazardSec）
  HAZARD_DEPTH: 1.0,             // 奥行き m
  HAZARD_DMG: 15,                // 踏んだときのダメージ
  HAZARD_END_MARGIN: 40,         // ボスの手前この距離 m からは出さない
  HAZARD_SPIKE_GAP: 0.3,         // トゲの絵を横に並べる間隔 m
  HAZARD_SPIKE_SCALE: 1.8,       // トゲの絵の大きさの倍率
  // スコア
  SCORE_PER_M: 1,                // 進んだ 1 m あたり
  SCORE_PER_EXP: 10,             // 倒した敵の exp 1 あたり
  SCORE_MULTI_KILL: 100,         // まとめて倒したとき
  SCORE_HAZARD: 50,              // トゲを飛び越えたとき
  SCORE_BOSS: 1000,              // ボスを倒したとき
  SCORE_HP_BONUS: 10,            // クリアしたときの残りの体力 1 あたり
  SCORE_COUNT_SPEED: 12,         // HUD の数字が本当の値へ追いつく速さ（残りの差の何倍/秒）
  SCORE_BUMP_SEC: 0.15,          // 増えたときに数字が弾む長さ
  // ボス
  BOSS_DZ: 10, BOSS_ENTER_DIST: 25, BOSS_ENTER_SPEED: 20, BOSS_SCALE: 3.5, BOSS_RADIUS: 0.7,
  BOSS_IDLE_SEC: 1.4, BOSS_TELEGRAPH_SEC: 1.0, BOSS_ACT_SEC: 0.5, BOSS_MOVE_SPEED: 0.8,
  BOSS_SLAM_HALF: 0.4, BOSS_SWEEP_MARGIN: 0.15,
  BOSS_ORB_COUNT: 5, BOSS_ORB_SPREAD: 0.5, BOSS_ORB_SPEED: 7,
  BOSS_CHARGE_SPEED: 18, BOSS_CHARGE_AIM_SPEED: 3, BOSS_CHARGE_HALF: 0.45, BOSS_CHARGE_STOP_DZ: 1.5,
  // 虚ろの影の行動（色の粒）
  BOSS_PIXEL_SIZE: 0.14,         // 粒の大きさ m
  BOSS_SHARD_COUNT: 7, BOSS_SHARD_SPREAD: 0.9, BOSS_SHARD_SPEED: 4.2, BOSS_SHARD_WAVE: 0.45, BOSS_SHARD_WAVE_FREQ: 0.8,   // 揺れる粒
  BOSS_RAIN_HALF: 0.5, BOSS_RAIN_SAFE: 1.0, BOSS_RAIN_DROPS: 6, BOSS_RAIN_HEIGHT: 3, BOSS_RAIN_FALL_SPEED: 7, BOSS_RAIN_ACT_SEC: 1.0,         // 粒の雨（SAFE = 2 筋の間を最低これだけ空ける）
  BOSS_WALL_GAP: 1.3, BOSS_WALL_STEP: 0.18, BOSS_WALL_SPEED: 4.5, BOSS_WALL_HEIGHT: 4,                                  // 粒の壁
  BOSS_COMB_GAP: 1.3, BOSS_COMB_PERIOD: 2.2, BOSS_COMB_DELAY: 0.8,                                                    // すき間の壁（PERIOD = すき間の間隔、DELAY = 1 枚目から 2 枚目まで）
  BOSS_BLINK_X: 0.9, BOSS_HOMING_COUNT: 3, BOSS_HOMING_SPEED: 4, BOSS_HOMING_TURN: 1.1,                                 // 消えて現れる
  // 炎の魔王の行動
  BOSS_PILLAR_LANES: 5, BOSS_PILLAR_HALF: 0.3, BOSS_PILLAR_GAP: 1.9, BOSS_PILLAR_BURN: 0.45, BOSS_PILLAR_HEIGHT: 2.6,   // 火柱（GAP = 先の組から残りの組まで）
  BOSS_FIREWAVE_STEP: 0.16, BOSS_FIREWAVE_SPEED: 6,                                                                   // 炎の波
  BOSS_METEOR_COUNT: 3, BOSS_METEOR_INTERVAL: 0.7,  BOSS_METEOR_HEIGHT: 5, BOSS_METEOR_FALL_SPEED: 5.2, BOSS_METEOR_RADIUS: 0.35,   // 隕石（炎の魔王）
  BOSS_VOLLEY_COUNT: 5, BOSS_VOLLEY_SPREAD: 1.3, BOSS_VOLLEY_SPEED: 6, BOSS_VOLLEY_DELAY: 0.9,                        // 2 連の火の玉
  // 深海の大蛇の行動
  BOSS_BUBBLE_COUNT: 6, BOSS_BUBBLE_SPREAD: 1.1, BOSS_BUBBLE_SPEED: 3.2, BOSS_BUBBLE_WAVE: 0.7, BOSS_BUBBLE_WAVE_FREQ: 0.5, BOSS_BUBBLE_SIZE: 0.16,   // 泡
  BOSS_TIDE_GAP: 1.5, BOSS_TIDE_SWAY: 0.5, BOSS_TIDE_SWAY_FREQ: 0.3,                                                  // 大波（SWAY = すき間ごと揺れる幅 m）
  BOSS_DIVE_TRACK: 1.6, BOSS_DIVE_DELAY: 0.35, BOSS_DIVE_BURN: 0.4, BOSS_DIVE_HALF: 0.4,                               // 潜って噛みつく（TRACK = 筋が主人公を追う速さ m/秒）
  // 星喰らいの行動
  BOSS_STAR_COUNT: 6, BOSS_STAR_INTERVAL: 0.4, BOSS_STAR_RADIUS: 0.3, BOSS_STAR_FALL_SPEED: 6.5,                                                 // 流れ星（落ちる高さと速さは BOSS_METEOR_* と同じ）
  BOSS_RISE_COUNT: 220, BOSS_RISE_SPEED: 0.9,   // 立ちのぼる粒（炎の粉・泡）の数・速さ（下から上まで 1 / この値 秒）
  BOSS_AURA_COUNT: 650,          // 色の粒をまとうボスの、粒の数
  BOSS_AURA_REACH: 8,            // 粒が影の縁から外へ広がる幅（ドット）。外ほどまばら
  BOSS_AURA_FLICKER: 6,          // 1 粒が 1 秒に置き直される回数（ちらつき）
  BOSS_AURA_TELE_GROW: 1.35,     // 予兆の間、粒が広がる倍率
  BOSS_SUMMON_SEC: 7, BOSS_SUMMON_COUNT: 2, BOSS_MINION_SPEED: 3, CLEAR_DELAY: 2,
  // 演出
  HITSTOP_SEC: 0.05, PLAYER_HIT_HITSTOP: 0.12, MULTI_KILL_HITSTOP: 0.05, BOSS_DOWN_HITSTOP: 0.4,
  SHAKE_POWER: 3, SHAKE_BIG: 6, SHAKE_DECAY: 25, PARTICLE_COUNT: 12,
  POPUP_SEC: 0.6, POPUP_RISE: 22, POP_SEC: 0.7, POP_JUMP: 70, POP_GRAVITY: 260, POP_GROW_SEC: 0.08, POP_SETTLE_SEC: 0.12, POP_OVERSHOOT: 1.5, FLASH_SEC: 0.25, SFX_MIN_GAP: 0.04,
  BANNER_SEC: 2, HINT_SEC: 5, GAMEOVER_LOCK_SEC: 0.8,
  // 広告でステージを開く（docs/detail/ads.md）。FREE_STAGES 面までは広告なし。そのあとは広告 1 回で AD_UNLOCK_STAGES 面ずつ開く
  FREE_STAGES: 3, AD_UNLOCK_STAGES: 2, AD_MOCK_WAIT_SEC: 0.6,
  // 広告を見て復活（1 ステージに 1 回）: 体力を最大まで戻し、REVIVE_INVINCIBLE_SEC 秒は当たらない
  REVIVE_INVINCIBLE_SEC: 2,
  // BGM
  BGM_VOLUME: 0.6, BGM_QUIET_MUL: 0.35, BGM_FADE_SEC: 0.1, BGM_LOOKAHEAD: 0.15,
  // 見た目（ゲージ・ボタン）
  BAR_TRAIL_DELAY: 0.35, BAR_TRAIL_SPEED: 0.8, BAR_FILL_SPEED: 3, BAR_SHEEN_SEC: 1.6,
  SLOT_EDGE: 3, SLOT_PRESS_SEC: 0.12, GLOW_BLUR: 6,
  // スマホ（指で触ったら、攻撃のボタンのすぐ上の帯（PC でキーの説明を出す所）を横長のジャンプのボタンにする。左右はゲームの画面の左半分・右半分を押す）
  TOUCH_JUMP_MARGIN: 4,          // ジャンプのボタンと、画面の左右の端・攻撃のボタンの間
  TOUCH_JUMP_H: 36,              // ジャンプのボタンの高さ（帯より高い分は、ゲームの画面の下の端に重ねる。主人公の足元 y≈227 にかからないよう 40 まで）
  TOUCH_JUMP_MARK_SIZE: 11,      // ジャンプのボタンの中の ▲ の大きさ
  TOUCH_AREA_SEC: 3,             // ステージの始めに、押すと動く左半分・右半分を示す秒数（スマホだけ。PC の ◀ ▶ は HINT_SEC）
  TOUCH_AREA_ALPHA: 0.12,        // その間、ゲームの画面をうっすら塗る濃さ
  TOUCH_AREA_FADE_SEC: 0.6,      // その終わりの、消えていく秒数
};

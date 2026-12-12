"use strict";

// ===== 調整する数値はすべてここ（Godot では config.gd に同じ名前で移す） =====
// 使うもの: なし（ほかの全部がこれを使う）
// 長さの単位はマス（タイル 1 枚 = 1）。画面の位置は論理ピクセル
const CONFIG = {
  // 画面（横長。RENDER_SCALE 倍の細かさで描いて文字をくっきりさせる）
  WIDTH: 480, HEIGHT: 270, RENDER_SCALE: 3,
  FULLSCREEN_BTN: { x: 3, y: 3, w: 12 },   // 全画面のボタン（右の端・上の端からの間と大きさ。論理 px）
  // クォータービュー（マス 1 つの見た目の大きさと、段 1 つの高さ）。人の絵はマスより大きい（約 1.5 マス）
  TILE_W: 8, TILE_H: 4, STEP_H: 8,
  SPRITE_DOT: 0.36,              // マップ上のキャラの絵の 1 ドットを何 px で描くか（絵は 3 倍の細かさ。1/3 で前と同じ大きさ）
  TERRAIN_SCALE: 2,              // 地形を前もって描いておく細かさ（論理 1px を何 px で描くか）。大きいほど拡大してもくっきり、重くなる
  TERRAIN_CHUNK: 32,             // 地形を前もって描くときの、1 枚のまとまりのマス数（縦横）
  // カメラ
  ZOOM_START: 1, ZOOM_MIN: 0.45, ZOOM_MAX: 2.2,
  ZOOM_WHEEL: 0.0015,            // ホイール 1 目盛り（deltaY）あたりの拡大の強さ
  EDGE_PX: 14,                   // 画面の端から何 px でカメラが動き出すか
  EDGE_SPEED: 420,               // 端に寄せたときのカメラの速さ（画面 px/秒）
  KEY_PAN_SPEED: 420,            // WASD・矢印キーでカメラを動かす速さ（画面 px/秒）
  CAM_FOLLOW: 9,                 // 顔アイコンで飛ぶときの追いつく速さ（大きいほど速い）
  // 全体地図（右下）
  MINI_W: 120, MINI_H: 66, MINI_MARGIN: 18,
  // スマホ（指で触ったとき）だけ出すボタン（画面の四辺の細い帯: カメラの上下左右。全体地図の上: 拡大縮小。右上: 選択を外す）
  TOUCH_BTN: 22,                 // ＋・－ のボタン 1 つの大きさ（px）
  TOUCH_EDGE_W: 15,              // 画面の端の帯（カメラを動かす）の太さ（px）
  TOUCH_EDGE_LEN: 0.5,           // 端の帯の長さ（その辺の長さに対する割合。辺の真ん中に置く）
  TOUCH_ALPHA: 0.2,              // ふだんの濃さ（0.2 ＝ 透明度 8 割）
  TOUCH_ALPHA_DOWN: 0.7,         // 押している間の濃さ
  TOUCH_CANCEL_ALPHA: 0.6,       // 「✕ 選択を外す」だけの濃さ（選んでいる間しか出ないので、ほかより濃く）
  TOUCH_ZOOM_SPEED: 1.2,         // ＋・－を押している間の拡大の速さ（1 秒で e の何乗倍）
  // HUD
  FACE_SIZE: 22, FACE_GAP: 3, FACE_X: 18, FACE_Y: 24,   // FACE_X は EDGE_PX より内側に置く（顔を押しに行くとカメラが動かないように）
  TOPBAR_H: 18,
  GROUP_SPREAD: 12,              // まとめて動かすとき、並びのずれを何マスまで保つか
  DRAG_MIN: 5,                   // これより長く動かしたらクリックではなくドラッグ（矩形選択）とみなす（px）
  // 移動
  MOVE_SPEED_MUL: 1,             // 全員の歩く速さにかける倍率
  COMBAT_MOVE_MUL: 0.3,          // 戦いながら歩くときの速さの倍率（射程に相手がいる・詠唱中）
  CLIMB_SLOW: 2.2,               // 段を登る 1 歩は、平地の何倍の時間がかかるか
  CLIMB_MAX: 2,                  // 1 歩で登り降りできる段の数（これより高い段差は通れない）
  STEP_HOP: 3,                   // 段を登り降りするときの跳ねる高さ（px）
  UNIT_SPACING: 1.5,             // 止まっている者どうしが、これより近いマスには止まらない（マス）
  FREE_SEARCH_R: 8,              // 行き先がふさがっているとき、空いたマスを探す広さ（マス）
  // 攻撃
  MELEE_MAX_DH: 2,               // 近距離の攻撃が届く高さの差（段）
  BACK_BONUS: 1.6, SIDE_BONUS: 1.25,       // 背面・側面から当てたときのダメージの倍率
  HIT_FRONT: 0.85, HIT_SIDE: 0.95, HIT_BACK: 1,  // 正面・側面・背面からの命中率
  HEIGHT_RANGE: 2,               // 1 段高いと射程が何マス伸びるか（遠距離と魔法）
  HEIGHT_POWER: 0.12,            // 1 段高いと威力が何割上がるか（低いと下がる）
  HEIGHT_MAX_DIFF: 4,            // 高さの補正に数える段の差の上限
  DAMAGE_RAND: 0.15,             // ダメージのぶれ（±）
  // ユニットの種類（職業とモンスター）
  //   attack: melee（殴る）・shot（矢を撃つ）・magic（詠唱して範囲に落とす）・heal（味方を回復する）
  //   hp: 体力・atk: 攻撃力（heal は回復量）・range: 射程（マス）・cd: 攻撃の間隔（秒）・speed: 歩く速さ（マス/秒）
  //   guard: 正面から受けるダメージの倍率（盾。魔法は盾で防げない）・guardShot: 正面から受ける矢の倍率（盾は矢をほとんど防ぐ）
  //   turnOnHit: 側面・背面から近くで斬られたら、すぐ振り向く（背後の一撃は最初の 1 回だけ）・backMul: 背面から当てたときの倍率（BACK_BONUS の代わり）
  //   shotSpeed: 矢の速さ・cast: 詠唱の秒数・radius: 魔法の広さ（マス）・skill: プレイヤーが使わせる技（caltrops: マキビシ。味方のときだけ）
  KINDS: {
    // 職業
    fighter: { name: "剣士",       attack: "melee", hp: 120, atk: 22, range: 2.5, cd: 1.0, speed: 9.6, turnOnHit: true },
    knight:  { name: "ナイト",     attack: "melee", hp: 180, atk: 18, range: 3,   cd: 1.4, speed: 6.8, guard: 0.55, guardShot: 0.2 },
    thief:   { name: "シーフ",     attack: "melee", hp: 80,  atk: 13, range: 2,   cd: 0.55, speed: 13.5, backMul: 2.4, skill: "caltrops" },
    archer:  { name: "アーチャー", attack: "shot",  hp: 80,  atk: 15, range: 24,  cd: 1.5, speed: 8.8, shotSpeed: 48 },
    mage:    { name: "メイジ",     attack: "magic", hp: 70,  atk: 36, range: 18,  cd: 2.6, speed: 7.6, cast: 1.6, radius: 11.7 },
    healer:  { name: "ヒーラー",   attack: "heal",  hp: 75,  atk: 22, range: 16,  cd: 2.0, speed: 8.2 },
    // モンスター（敵だけ。1 種類）
    wolf:     { name: "狼",         attack: "melee", hp: 65,  atk: 12, range: 2,   cd: 0.7, speed: 14, backMul: 2 },
  },
  // 難しさ（敵の全員にかける倍率）
  ENEMY_HP_MUL: 0.7, ENEMY_ATK_MUL: 0.7,
  // プレイヤーの味方のモード（移動・攻撃・待機）
  HIT_BREAKS_MOVE: true,         // 移動中に攻撃を受けたら、攻撃モードに変わるか（false なら着くまで歩き続ける）
  // レベルと経験値（味方とゲスト。progression/level.js）
  EXP_KILL: 30, EXP_BOSS: 150,   // 敵を倒したとき（ボスはこちら）
  EXP_HEAL: 6,                   // 仲間を 1 回治すごと
  EXP_CLEAR: 20,                 // ステージをクリアしたとき、出た全員に
  LV_EXP_BASE: 100, LV_EXP_STEP: 30,   // 次のレベルまでの経験値: BASE + (レベル - 1) × STEP
  LV_MAX: 20,
  LV_HP: 0.08, LV_ATK: 0.06,     // 1 レベルごとに体力・攻撃力が何割上がるか
  // 結果の画面（レベルアップ）
  REPORT_FOE_DOT: 0.27,          // 結果の画面で、倒した敵を並べる絵の 1 ドットの大きさ（ボスは 1.3 倍）
  REPORT_FILL_SEC: 1.6,          // 経験値の帯が伸びきるまでの秒数
  LVUP_ANIM_SEC: 0.9,            // 「LEVEL UP!」が跳ねる長さ
  // マキビシ（シーフの技）
  TRAP_RADIUS: 2.5,              // まいた所からの広さ（マス）
  TRAP_SEC: 20,                  // 地面に残る秒数
  TRAP_CD: 5,                    // 1 人がまいてから、次にまけるまでの秒数
  TRAP_STOCK: 3,                 // 1 人が 1 ステージでまける数
  TRAP_STEPPED_SEC: 8,           // 敵が踏んでから消えるまでの秒数
  TRAP_DAMAGE: 3,                // 上にいる敵に、TRAP_TICK 秒ごとに与える傷
  TRAP_TICK: 0.5,
  TRAP_SLOW: 0.4,
  // 回転剣（リオの技。units/spin.js）
  SPIN_RADIUS: 8,                // 斬れる広さ（マス）
  SPIN_MUL: 1.3,                 // 1 人あたりのダメージの倍率（攻撃力に掛ける。必ず当たる）
  SPIN_CD: 30,                   // 次に回れるまでの秒数
  SPIN_SEC: 0.4, SPIN_TURNS: 1,  // 回る長さ（秒）と回る数
  SPIN_RING_SEC: 0.6,            // 斬った跡（地面の衝撃の輪・剣の軌跡）の長さ
  SPIN_TRAIL: 2.4,               // 剣の軌跡の長さ（ラジアン。一回りは 6.28）
  SPIN_SLASHES: 10,              // 衝撃の輪から外へ飛ぶ、斬撃の線の数
  SPIN_SHAKE: 7, SPIN_HITSTOP: 0.1, SPIN_SPARKS: 48,                // 上を歩く敵の速さの倍率
  // 敵の見分け（頭の上の印・マウスを重ねたときの説明）
  ICON_ENEMY: true,              // 敵の頭の上に攻撃の仕方の印を出すか
  // 自動で動くユニット（敵とゲスト）
  SIGHT_RANGE: 12,               // 味方の索敵範囲（マス）。待機中・攻撃中に、この中へ敵が来たら自分から向かう（射程 + 2 より狭くはしない）
  ORDER_HOLD_SEC: 5,             // 移動・狙いを指してからこの秒数は、索敵範囲の敵に寄り道しない（そのあとは歩いている途中でも向かう）
  AGGRO_RANGE: 32,               // この距離（マス）に相手が来たら動き出す
  AI_THINK_SEC: 0.5,             // 動き方を考え直す間隔
  GUEST_FOLLOW_DIST: 10,         // ゲストは相手がいないとき、主人公からこの距離（マス）までついて行く
  // 演出
  HITSTOP_SEC: 0.04, SHAKE_POWER: 2, SHAKE_DECAY: 20, PARTICLE_COUNT: 10,
  POPUP_SEC: 0.8, POPUP_RISE: 22, FLASH_SEC: 0.25, SFX_MIN_GAP: 0.05,
  HURT_BLINK_SEC: 0.15,          // 当たったときに白く光る長さ
  EXIT_BTN_GAP: 10,              // 戦闘中の「マップステージ」のボタンと「停止」のボタンのあいだ
  BATTLE_SPEED: 0.64,            // 戦いの時間の進みの倍率（1 で元の速さ。歩く・攻撃・矢・魔法・待ち時間・きっかけの秒数がまとめて遅くなる）
  MAP_WALK_SPEED: 72,            // 世界地図でリオが道を歩く速さ（px/秒。画面は 480×270）
  MAP_WALK_RUSH: 0.6,            // 目指す面が 2 つ以上先なら、1 つ先につきこの割合だけ速く歩く
  MAP_DOT_GAP: 6,                // 世界地図の道の点と点のあいだ（px）
  MAP_NODE_R: 6,                 // 世界地図の面の印（丸）の半径
  ITEM_CELL: 32,                 // items.png の 1 コマ（ドット。tools/cut_items.py の CELL と同じ）。PROP_ART_DOT 倍で描く
  CHEST_OPEN_R: 1.6,             // 味方（ゲストも）がこの距離（マス）まで来ると宝箱が開く
  CHEST_FLOAT_SEC: 1.6,          // 開けた宝箱から、中の物の絵と名前が浮かんで消えるまでの秒数
  CHEST_REVEAL_R: 3,             // 隠れた宝箱（hidden）が、味方がこのマスの数まで近づくと見えるようになる
  CHEST_SCALE: 0.8,              // 戦場の宝箱の大きさ（items.png のコマに掛ける。1 で装備の絵と同じ倍率）
  ASSET_VERSION: 5,              // 絵（html5/assets/）を描き直したら 1 上げる。URL に付けて、ブラウザに残った古い絵を読まないようにする
  // Gemini の絵（html5/assets/units/<art>.png。ROSTER の art があるキャラだけ）のコマの切り替え
  ANIM_WALK_SEC: 0.14,           // 歩きの 1 コマの長さ（立ち → 左足 → 立ち → 右足 と回す）
  ANIM_WINDUP_SEC: 0.3,          // 攻撃の何秒前から構えるか（射程に相手がいるとき）
  ANIM_STRIKE_SEC: 0.12,         // 攻撃のコマの長さ
  ANIM_FOLLOW_SEC: 0.2,          // 攻撃の余韻のコマの長さ
  ANIM_HURT_SEC: 0.25,           // ダメージのコマの長さ
  UNIT_ART_DOT: 0.36,            // マップ上のキャラの Gemini の絵の 1 ドットを何 px で描くか（絵は縦 50 ドット。0.36 で前のドット絵と同じ大きさ）
  PROP_ART_DOT: 0.5,             // 木・岩・宝箱・装備の Gemini の絵の 1 ドットを何 px で描くか
  UNIT_FRAME: { w: 132, h: 112, foot: 6 },   // マップ上のキャラの 1 コマ（tools/cut_units.py の FW・FH・FOOT と同じ）
  PROP_FRAME: { w: 64, h: 72, foot: 3 },   // マップに置く物（木・岩）の 1 コマ（tools/cut_props.py の FW・FH・FOOT と同じ）。PROP_ART_DOT 倍で描く
  // 木・岩のマスに、html5/assets/props.png のどのコマを使うか（マスの位置から 1 つ選ぶ。同じ番号を並べると出やすくなる）
  PROP_VARIANTS: { tree: [0, 1, 2, 3, 4, 5, 6, 7, 0, 4, 12, 13, 14], rock: [8, 9, 10, 11, 15] },   // 1 コマの大きさと、足もとの下の端からの高さ（ドット。tools/cut_units.py の FW・FH・FOOT と同じ）
  DEATH_FADE_SEC: 0.7,
  MAGIC_BLAST_SEC: 0.8,          // 魔法の爆発の演出の長さ
  MAGIC_SHAKE: 5, MAGIC_HITSTOP: 0.08,   // 魔法が落ちたときの画面の揺れ・止まる長さ
  MAGIC_SPARKS: 36,              // 魔法が落ちたときに飛び散る火の粉の数
  // 会話
  TEXT_SPEED: 40,                // 1 秒に出す文字の数
  TALK_BOX_H: 58,
  JOIN_SPRITE_SCALE: 1.8,        // 加入の紹介で、体の絵の 1 ドットを何 px で描くか
  // BGM
  BGM_VOLUME: 0.7, BGM_QUIET_MUL: 0.45, BGM_FADE_SEC: 0.3, BGM_LOOKAHEAD: 0.15,
  BGM_ORGAN_VOL: 0.018,          // オルガン 1 声の大きさ（4 声と倍音が重なるので小さめ）
  BGM_BELL_VOL: 0.05, BGM_TIMPANI_VOL: 0.16,
  BGM_REVERB_SEC: 3.2,           // 残響の長さ（礼拝堂の広さ）
  BGM_REVERB_WET: 0.55,          // 残響の混ぜる量
  // 広告（docs/detail/ads.md）。FREE_STAGES 面までは広告なし。そのあとは広告 1 回で AD_UNLOCK_STAGES 面ずつ開く。AD_MOCK_WAIT_SEC は SDK が無いときの仮の広告の長さ
  FREE_STAGES: 10, AD_UNLOCK_STAGES: 4, AD_MOCK_WAIT_SEC: 0.6,
  REVIVE_INVINCIBLE_SEC: 3,      // 広告で全員復活したあと、味方が攻撃を受けない秒数（その間は体がちらつく）
  CLEAR_WAIT_SEC: 1.2,           // 勝ち負けが決まってから、会話・結果に移るまでの間
};

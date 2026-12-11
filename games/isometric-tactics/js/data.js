"use strict";

// ===== ゲームの中身（data/*.json を tools/sync_data.py で写したもの。ここは直さず data/ を直して写す）。Godot では autoload の GameData =====
// 使うもの: なし
const DATA = {
  roster: {
    "rio": {
      "name": "リオ", "kind": "fighter", "art": "rio", "face": "face_short", "colors": { "T": "m", "H": "3", "C": "g" }, "hero": true, "hpMul": 1.6, "skill": "spin",
      "role": "剣で斬る。回転剣でまわりをまとめて斬る。倒れたら負け",
      "joinLines": [
        "俺はリオ。流れの傭兵だ。剣で前に出て戦う。……懐はさびしいけどな",
        "俺を選んで地面を押せば、そこへ走る。敵が近くにいれば勝手に斬りかかるさ。",
        "囲まれたら「回転剣」（Q）だ。一回りして、まわりの敵をまとめて斬る。",
        "敵の背中から斬れば大きく効く。……ただし俺が倒れたら、そこで終わりだ。"
      ]
    },
    "gado": {
      "name": "ガド", "art": "gado", "kind": "knight", "face": "face_helm", "colors": { "T": "8", "H": "g", "W": "d", "C": "8", "L": "2" }, "hpMul": 1.1, "atkMul": 1.1,
      "role": "大盾で正面の攻撃を減らす。足は遅い",
      "joinLines": [
        "ガドだ。お前たちの背中は、この大盾が引き受けた。",
        "正面から来る攻撃なら、盾でかなり減らせる。背中は守れんがな。",
        "足は遅い。早めに前へ出しておけ。敵の正面に立たせるのがいい。"
      ]
    },
    "mina": {
      "name": "ミナ", "art": "mina", "kind": "archer", "face": "face_long", "colors": { "T": "5", "H": "g", "C": "5" }, "rangeMul": 1.1,
      "role": "遠くから矢を撃つ。高い所だとさらに遠くへ",
      "joinLines": [
        "ミナよ。弓なら任せて。……足手まといには、ならないから。",
        "遠くから矢を撃てる。そのかわり、近づかれると打たれ弱いの。",
        "高い所に立たせて。そこからなら、もっと遠くまで届くわ。"
      ]
    },
    "sera": {
      "name": "セラ", "art": "sera", "kind": "mage", "face": "face_long", "colors": { "T": "9", "H": "d", "C": "6", "G": "2", "L": "6" },
      "role": "詠唱して範囲に魔法を落とす。固まった敵に強い",
      "joinLines": [
        "セラです。まだ見習いですけど……魔法なら、がんばります！",
        "詠唱が終わると、狙った所のまわりの敵をまとめて焼くの。固まっている敵ほどおいしいわ。",
        "詠唱の間に動かすと、取りやめになるから気をつけて。敵の魔法も同じ。赤い所からは逃げて。"
      ]
    },
    "luu": {
      "name": "ルゥ", "art": "luu", "kind": "thief", "face": "face_bandana", "colors": { "T": "4", "H": "n", "C": "f", "L": "2" }, "speedMul": 1.05,
      "role": "足が速く、背後の一撃が重い。マキビシをまける",
      "joinLines": [
        "ルゥだよ。足の速さなら誰にも負けない。正面から殴り合うのは、痛いからヤダ。",
        "でも背中を取ったら、ふつうの倍以上効くよ。盾持ちの重装兵は、ボクを後ろへ回して。",
        "それと、ボクを選んで「マキビシ」（Q）を押せば足もとにまける。踏んだ敵は傷を負って、足が遅くなるよ。"
      ]
    },
    "noel": {
      "name": "ノエル", "art": "noel", "kind": "healer", "face": "face_long", "colors": { "T": "1", "H": "2", "C": "1", "L": "4", "G": "b" },
      "role": "いちばん減っている仲間を自動で治す",
      "joinLines": [
        "ノエルと申します。癒やしの術を使います。どうか、無理だけはなさらないで。",
        "近くでいちばん傷ついている方を、自動で治します。私は敵を攻撃しません。",
        "私の届く所に皆さんを集めてください。私自身はとても打たれ弱いので、前には出さないで。"
      ]
    },
    "bald": {
      "name": "バルド", "art": "bald", "kind": "knight", "face": "face_helm", "colors": { "T": "e", "H": "d", "W": "2", "C": "e", "L": "4" }, "hpMul": 1.2, "atkMul": 1.3, "speedMul": 0.9,
      "role": "ゲスト。自分で考えて戦う",
      "joinLines": [
        "わしは見回りの騎士バルド！ しばらく同行してやろう。がっはっは！",
        "わしには指図せんでいい。自分で敵を見つけて斬る。",
        "敵がいなければ、主人公のそばについて行く。わしの盾の陰を使え。"
      ]
    },
  
    "villager": { "name": "村の老人", "kind": "healer", "face": "face_hood", "colors": { "T": "g", "H": "d", "C": "m" }, "role": "森のそばの村に住む" },
    "recruit": { "name": "黒鉄の新兵", "art": "recruit", "portrait": "soldier", "kind": "fighter", "face": "face_helm", "colors": { "T": "f", "H": "0", "W": "e", "C": "4", "P": "0" }, "hpMul": 0.5, "atkMul": 0.6, "speedMul": 0.85, "role": "剣。弱い" },
    "soldier": { "name": "黒鉄兵", "art": "soldier", "kind": "fighter", "face": "face_helm", "colors": { "T": "f", "H": "0", "W": "d", "C": "4", "P": "0" }, "atkMul": 0.85, "speedMul": 0.9, "role": "剣で斬りかかる" },
    "guard": { "name": "重装兵", "art": "guard", "portrait": "soldier", "kind": "knight", "face": "face_helm", "colors": { "T": "4", "H": "0", "W": "l", "C": "4", "L": "f", "P": "0" }, "hpMul": 0.9, "role": "大盾で正面が固い。背後から" },
    "archer": { "name": "黒鉄の弓兵", "art": "archer", "portrait": "soldier", "kind": "archer", "face": "face_helm", "colors": { "T": "j", "H": "0", "C": "f", "L": "m", "P": "0" }, "hpMul": 0.9, "atkMul": 0.8, "rangeMul": 0.9, "role": "遠くから矢。高い所だとさらに遠く" },
    "crossbow": { "name": "黒鉄の弩兵", "art": "crossbow", "portrait": "soldier", "kind": "archer", "face": "face_helm", "colors": { "T": "m", "H": "0", "C": "4", "L": "f", "P": "0" }, "atkMul": 1.2, "cdMul": 1.3, "rangeMul": 1.1, "role": "壁の上から動かず、重い矢を撃つ" },
    "darkmage": { "name": "黒の魔導士", "art": "darkmage", "kind": "mage", "face": "face_hood", "colors": { "T": "7", "E": "4", "G": "4", "L": "4", "C": "0" }, "role": "詠唱して範囲に落とす。赤い所から逃げる" },
    "assassin": { "name": "刺客", "art": "assassin", "kind": "thief", "face": "face_hood", "colors": { "T": "0", "H": "0", "C": "0", "L": "7", "W": "1", "P": "0" }, "hunt": true, "role": "遠くから回り込んでくる。背後の一撃が重い" },
    "wolf": { "name": "狼", "art": "wolf", "kind": "wolf", "face": "face_hood", "colors": { "T": "e", "K": "f", "E": "3" }, "hunt": true, "role": "足が速く、遠くからでも走ってくる" },
  
    "goz": { "name": "山賊の頭ゴズ", "art": "goz", "kind": "fighter", "face": "face_short", "colors": { "T": "4", "H": "n", "C": "m", "W": "d" }, "hpMul": 3.2, "atkMul": 1.4, "speedMul": 0.9, "boss": true, "scale": 1.35, "role": "ボス。重い剣" },
    "varg": { "name": "黒騎士ヴァルグ", "art": "varg", "kind": "knight", "face": "face_helm", "colors": { "T": "7", "H": "0", "W": "f", "C": "7", "E": "4", "L": "4" }, "hpMul": 4, "atkMul": 1.6, "speedMul": 1.2, "cdMul": 0.8, "boss": true, "scale": 1.4, "role": "ボス。大盾で正面が固い" },
    "zarc": { "name": "黒鉄王ザルク", "art": "zarc", "kind": "mage", "face": "face_hood", "colors": { "T": "0", "E": "3", "G": "4", "C": "4" }, "hpMul": 9, "atkMul": 1.3, "cdMul": 0.8, "radiusMul": 1.6, "boss": true, "scale": 1.5, "role": "ボス。広い範囲に魔法を落とす" }
  },
  stages: [
    {
      "name": "村はずれの森道", "text": "村を荒らす黒鉄の新兵を追い払う", "music": "battle", "join": "rio",
      "map": {
        "w": 72, "h": 72, "seed": 3, "trees": 60, "rocks": 14,
        "hills": [{ "x": 54, "y": 22, "r": 14, "h": 2 }],
        "roads": [{ "x0": 8, "y0": 56, "x1": 62, "y1": 59 }, { "x0": 52, "y0": 20, "x1": 55, "y1": 59 }],
        "clear": [{ "x": 14, "y": 58, "r": 8 }, { "x": 38, "y": 48, "r": 8 }, { "x": 56, "y": 24, "r": 9 }]
      },
      "units": [
        ["rio", "ally", 14, 58],
        ["recruit", "enemy", 38, 46], ["recruit", "enemy", 42, 50, { "facing": { "x": 1, "y": 0 } }],
        ["recruit", "enemy", 54, 22], ["recruit", "enemy", 58, 26]
      ],
      "intro": [
        { "who": "villager", "text": "旅のお方、黒い鎧の兵が森に……。村には、お礼に払えるお金なんてありゃしませんが……" },
        { "who": "rio", "text": "金なら俺もないよ。……パン一個で手を打とう" },
        { "who": "rio", "text": "村の人を逃がしといてくれ。森の道は、俺が見てくる" }
      ],
      "events": [
        { "when": { "at": [28, 57], "r": 6, "time": 20 }, "join": "rio", "talk": [
          { "who": "recruit", "text": "おい、そこの貧乏そうなの！ 見たな？" },
          { "who": "rio", "text": "見たさ。……貧乏は余計だ" },
          { "who": "recruit", "text": "村の食い物は全部いただく。こっちも腹ぺこなんだよ！" },
          { "who": "rio", "text": "腹ぺこなのはお互い様だ。でも、人のものは取らせない" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "villager", "text": "ありがとうございます！ さあ、約束のパンを……" },
        { "who": "rio", "text": "……二個にならない？ いや、なんでもない" },
        { "who": "rio", "text": "あいつら、国境の向こうの黒鉄軍だ。本隊が来る前に、俺が追い返す" },
        { "who": "villager", "text": "お一人で!? 王さまの軍だって、まだ来ていないのに……" },
        { "who": "rio", "text": "だから行くんだよ。まずは川沿いの関所だ" }
      ]
    },
    {
      "name": "川沿いの関所", "text": "関所を占拠した黒鉄兵を倒す", "music": "battle", "join": "gado",
      "map": {
        "w": 96, "h": 96, "seed": 11, "trees": 90, "rocks": 24,
        "hills": [{ "x": 70, "y": 24, "r": 16, "h": 2 }, { "x": 24, "y": 30, "r": 14, "h": 3 }],
        "plateaus": [{ "x0": 40, "y0": 46, "x1": 58, "y1": 60, "h": 0, "mat": "floor" }],
        "roads": [{ "x0": 10, "y0": 78, "x1": 50, "y1": 81 }, { "x0": 47, "y0": 20, "x1": 50, "y1": 81 }],
        "clear": [{ "x": 18, "y": 80, "r": 10 }, { "x": 49, "y": 53, "r": 12 }]
      },
      "units": [
        ["rio", "ally", 16, 80], ["gado", "ally", 40, 79, { "late": true }],
        ["soldier", "enemy", 44, 54], ["recruit", "enemy", 50, 50], ["recruit", "enemy", 54, 56],
        ["soldier", "enemy", 70, 22, { "aggro": true }], ["recruit", "enemy", 74, 26, { "aggro": true }]
      ],
      "intro": [
        { "who": "rio", "text": "関所はこの先か。……妙に静かだな" },
        { "who": "rio", "text": "腹、減ったな……。パン、半分残しとけばよかった" },
        { "who": "rio", "text": "……人の声？ 誰か戦ってる！" }
      ],
      "events": [
        { "when": { "at": [30, 79], "r": 7, "time": 20 }, "join": "gado", "talk": [
          { "who": "gado", "text": "来るなら来い！ この門の後ろには、逃げてきた村の者がいる！" },
          { "who": "soldier", "text": "たった一人で関所を守る気か。仲間の衛兵はとっくに逃げたぞ" },
          { "who": "gado", "text": "逃げた奴らの分まで、俺が立つ。それだけだ" },
          { "who": "rio", "text": "いいね、その意地。俺も乗るよ。……あ、報酬は出ないよな？" },
          { "who": "gado", "text": "出ん。だが、礼に飯くらいはおごってやる" },
          { "who": "rio", "text": "決まりだ！" }
        ] },
        { "when": { "kills": 3 }, "spawn": [["soldier", "enemy", 88, 70, { "aggro": true }], ["soldier", "enemy", 90, 76, { "aggro": true }]], "talk": [
          { "who": "gado", "text": "東から増援だ。俺の後ろに回れ、リオ！" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "gado", "text": "関所の衛兵隊長、ガドだ。……元、だがな" },
        { "who": "rio", "text": "部下は逃げたのに、なんで残ったんだ？" },
        { "who": "gado", "text": "守ると決めた門だ。人が逃げても、門は逃げん" },
        { "who": "rio", "text": "……かっこいいな。で、飯は？" },
        { "who": "gado", "text": "はっはっは！ 丘の上の見張りを片付けたら、腹いっぱい食わせてやる" }
      ]
    },
    {
      "name": "見張りの丘", "text": "丘の上の弓兵を倒す", "music": "battle", "join": "mina",
      "map": {
        "w": 112, "h": 112, "seed": 17, "trees": 110, "rocks": 30,
        "hills": [{ "x": 70, "y": 40, "r": 26, "h": 4 }, { "x": 24, "y": 40, "r": 14, "h": 2 }, { "x": 30, "y": 84, "r": 12, "h": 3 }],
        "roads": [{ "x0": 12, "y0": 96, "x1": 70, "y1": 99 }, { "x0": 67, "y0": 40, "x1": 70, "y1": 99 }],
        "clear": [{ "x": 18, "y": 96, "r": 10 }, { "x": 70, "y": 40, "r": 10 }, { "x": 30, "y": 84, "r": 6 }]
      },
      "units": [
        ["rio", "ally", 18, 96], ["gado", "ally", 22, 92], ["mina", "ally", 30, 84, { "late": true }],
        ["archer", "enemy", 70, 38], ["archer", "enemy", 64, 44], ["archer", "enemy", 76, 34],
        ["soldier", "enemy", 60, 70], ["recruit", "enemy", 66, 74], ["recruit", "enemy", 54, 66], ["recruit", "enemy", 76, 70]
      ],
      "intro": [
        { "who": "gado", "text": "丘の上に弓兵がいる。高い所の弓は遠くまで届く。うかつに近づくと蜂の巣だ" },
        { "who": "rio", "text": "でも、あそこを放っておいたら、街道を誰も通れない" },
        { "who": "gado", "text": "……お前、怖くないのか" },
        { "who": "rio", "text": "怖いさ。足、ちょっと震えてる。でも行く" }
      ],
      "events": [
        { "when": { "at": [26, 90], "r": 6, "time": 18 }, "join": "mina", "talk": [
          { "who": "mina", "text": "ちょっと！ そこの二人、頭を下げて！" },
          { "who": "mina", "text": "あいつらに、父さんの狩り小屋を取られたの。……一人で、ずっと撃ち返してたんだから" },
          { "who": "rio", "text": "一人で？ すごいな" },
          { "who": "mina", "text": "べ、別にすごくないわよ。……ほんとは、ちょっと心細かっただけ" },
          { "who": "gado", "text": "なら、今日からは一人じゃない" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "mina", "text": "小屋、取り返せた……。ありがと" },
        { "who": "rio", "text": "泣いてる？" },
        { "who": "mina", "text": "泣いてない！ 目にゴミが入っただけ！" },
        { "who": "mina", "text": "……それより、向こうの谷。霧の中に魔法の光が見えたわ" },
        { "who": "gado", "text": "魔導士か。黒鉄の連中、何を企んでいる" }
      ]
    },
    {
      "name": "霧の谷", "text": "谷に集まった黒鉄の部隊を倒す", "music": "battle", "join": "sera",
      "map": {
        "w": 112, "h": 112, "seed": 23, "trees": 120, "rocks": 50,
        "hills": [{ "x": 20, "y": 30, "r": 26, "h": 5 }, { "x": 92, "y": 80, "r": 26, "h": 5 }, { "x": 76, "y": 22, "r": 18, "h": 3 }],
        "roads": [{ "x0": 14, "y0": 96, "x1": 18, "y1": 99 }],
        "clear": [{ "x": 16, "y": 96, "r": 10 }, { "x": 56, "y": 56, "r": 10 }, { "x": 76, "y": 30, "r": 10 }]
      },
      "units": [
        ["rio", "ally", 16, 96], ["gado", "ally", 20, 92], ["mina", "ally", 12, 100], ["sera", "ally", 32, 80, { "late": true }],
        ["soldier", "enemy", 54, 54], ["soldier", "enemy", 57, 54], ["soldier", "enemy", 54, 57], ["soldier", "enemy", 58, 58], ["recruit", "enemy", 56, 60],
        ["darkmage", "enemy", 74, 30], ["darkmage", "enemy", 80, 34],
        ["archer", "enemy", 76, 22]
      ],
      "intro": [
        { "who": "mina", "text": "谷の真ん中に兵が固まってる。数が多すぎるわ" },
        { "who": "gado", "text": "正面からぶつかれば、こちらが持たん" },
        { "who": "rio", "text": "まとめて吹き飛ばせる何かがあればな……" }
      ],
      "events": [
        { "when": { "at": [26, 86], "r": 8, "time": 20 }, "join": "sera", "talk": [
          { "who": "sera", "text": "あ、あの！ 固まっている所なら、私の魔法でまとめて焼けます！" },
          { "who": "sera", "text": "師匠が、黒鉄の人たちに連れていかれて……。取り返したくて、ずっと練習してたんです" },
          { "who": "mina", "text": "奥の高台に魔導士が二人。地面が赤く光ったら、すぐ逃げて" },
          { "who": "sera", "text": "はい！ ……あの、もし外したら、ごめんなさい！" },
          { "who": "rio", "text": "外したら、俺が斬る。思いっきりやってくれ" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "sera", "text": "できた……。私の魔法、ちゃんと届いた……！" },
        { "who": "mina", "text": "すごかったわよ。……ちょっと、焦げたけど" },
        { "who": "sera", "text": "す、すみません！" },
        { "who": "sera", "text": "捕まえた兵が言ってました。山の砦跡に、黒鉄に雇われた山賊の頭がいるって" },
        { "who": "gado", "text": "道案内の山賊か。次はそこだ" }
      ]
    },
    {
      "name": "山賊の砦跡", "text": "砦跡の奥の山賊の頭を倒す", "music": "battle", "join": "luu",
      "map": {
        "w": 128, "h": 128, "seed": 31, "trees": 150, "rocks": 40,
        "hills": [{ "x": 28, "y": 40, "r": 18, "h": 3 }, { "x": 108, "y": 100, "r": 16, "h": 2 }],
        "plateaus": [{ "x0": 70, "y0": 20, "x1": 110, "y1": 60, "h": 0, "mat": "floor" }],
        "walls": [{ "x0": 70, "y0": 20, "x1": 110, "y1": 60, "h": 3, "thick": 2, "gates": [{ "x0": 86, "y0": 58, "x1": 94, "y1": 60 }, { "x0": 70, "y0": 34, "x1": 71, "y1": 44 }, { "x0": 109, "y0": 30, "x1": 110, "y1": 38 }] }],
        "roads": [{ "x0": 16, "y0": 108, "x1": 92, "y1": 111 }, { "x0": 88, "y0": 60, "x1": 92, "y1": 111 }],
        "clear": [{ "x": 22, "y": 108, "r": 12 }, { "x": 90, "y": 66, "r": 8 }, { "x": 64, "y": 40, "r": 8 }, { "x": 116, "y": 34, "r": 8 }]
      },
      "units": [
        ["rio", "ally", 22, 108], ["gado", "ally", 26, 104], ["mina", "ally", 18, 112], ["sera", "ally", 24, 113], ["luu", "ally", 56, 104, { "late": true }],
        ["guard", "enemy", 86, 66], ["guard", "enemy", 94, 66], ["soldier", "enemy", 90, 72],
        ["guard", "enemy", 82, 40, { "facing": { "x": 0, "y": 1 } }], ["guard", "enemy", 98, 40, { "facing": { "x": 0, "y": 1 } }],
        ["archer", "enemy", 76, 26], ["archer", "enemy", 104, 26],
        ["assassin", "enemy", 120, 90], ["assassin", "enemy", 124, 96],
        ["goz", "enemy", 90, 30, { "tag": "boss", "hold": true }]
      ],
      "intro": [
        { "who": "gado", "text": "門の前の重装兵は大盾持ちだ。正面からでは固いぞ" },
        { "who": "rio", "text": "回り込む道がわかればいいんだけど" },
        { "who": "mina", "text": "東から刺客が来てる。後ろの仲間を守って" }
      ],
      "events": [
        { "when": { "at": [48, 109], "r": 8, "time": 25 }, "join": "luu", "talk": [
          { "who": "luu", "text": "ねえ、横の門の場所、知りたい？ 教えてもいいよ。……タダじゃないけど" },
          { "who": "rio", "text": "金はない" },
          { "who": "luu", "text": "うわ、ほんとに持ってなさそう。……じゃあいいや。そのかわり、ゴズのお宝の分け前はボクが多めね" },
          { "who": "luu", "text": "あいつ、ボクが貯めてたお宝を根こそぎ持っていったんだ。絶対に許さない" },
          { "who": "gado", "text": "……器の小さい理由だな" },
          { "who": "luu", "text": "うるさいな！ 大事なお金なの！" }
        ] },
        { "when": { "near": "boss", "r": 24 }, "aggro": "boss", "music": "boss", "talk": [
          { "who": "goz", "text": "ちっ、ここまで来やがったか" },
          { "who": "luu", "text": "ゴズ！ ボクのお宝、返してもらうよ！" },
          { "who": "goz", "text": "黒鉄から前金はたんまりもらってんだ。邪魔はさせねえ！" }
        ] }
      ],
      "win": "boss", "winText": "山賊の頭ゴズを倒す", "lose": "hero",
      "outro": [
        { "who": "goz", "text": "ぐ……黒鉄の連中め、残りの金は払わねえつもりだったのかよ……" },
        { "who": "luu", "text": "お宝……ほとんど黒鉄に持っていかれてる……" },
        { "who": "rio", "text": "残念だったな" },
        { "who": "luu", "text": "……まあ、いいよ。あんたたちといると、なんか退屈しないし。分け前の話は、まだ終わってないからね" },
        { "who": "sera", "text": "黒鉄軍は、北の森を抜けて国境へ向かったそうです。……師匠も、きっとそっちに" },
        { "who": "gado", "text": "北の森は狼の巣だ。怪我人が出るぞ" }
      ]
    },
    {
      "name": "狼の森", "text": "森の狼の群れをしのぐ", "music": "battle", "join": "noel",
      "map": {
        "w": 128, "h": 128, "seed": 41, "trees": 520, "rocks": 50,
        "hills": [{ "x": 64, "y": 64, "r": 14, "h": 2 }, { "x": 104, "y": 24, "r": 14, "h": 3 }],
        "roads": [{ "x0": 62, "y0": 10, "x1": 66, "y1": 118 }, { "x0": 10, "y0": 62, "x1": 118, "y1": 66 }],
        "clear": [{ "x": 64, "y": 64, "r": 16 }, { "x": 104, "y": 24, "r": 8 }]
      },
      "units": [
        ["rio", "ally", 64, 64], ["gado", "ally", 66, 60], ["mina", "ally", 60, 66], ["sera", "ally", 62, 68], ["luu", "ally", 68, 64], ["noel", "ally", 66, 70, { "late": true }],
        ["wolf", "enemy", 14, 14], ["wolf", "enemy", 18, 12], ["wolf", "enemy", 12, 18],
        ["wolf", "enemy", 114, 114], ["wolf", "enemy", 110, 116], ["wolf", "enemy", 116, 110],
        ["archer", "enemy", 104, 22], ["archer", "enemy", 100, 26]
      ],
      "intro": [
        { "who": "luu", "text": "ちょっと待って。……囲まれてる。北西と南東から狼が来るよ！" },
        { "who": "gado", "text": "数が多い。長引けば、こっちが削られるぞ" },
        { "who": "mina", "text": "矢も薬も、もう心もとないわ……" }
      ],
      "events": [
        { "when": { "time": 5 }, "join": "noel", "talk": [
          { "who": "noel", "text": "皆さん、こちらへ！ 傷はすぐに癒やします" },
          { "who": "noel", "text": "森の礼拝堂の者です。けが人を見過ごすことはできません" },
          { "who": "luu", "text": "え、タダで？ ほんとに？" },
          { "who": "noel", "text": "ええ。あなたのことも、ちゃんと治しますよ" }
        ] },
        { "when": { "time": 25 }, "spawn": [["wolf", "enemy", 64, 6], ["wolf", "enemy", 60, 8], ["wolf", "enemy", 68, 8], ["wolf", "enemy", 6, 64], ["wolf", "enemy", 8, 68]], "talk": [
          { "who": "luu", "text": "まだ来る！ 北と西からも！" }
        ] },
        { "when": { "kills": 10 }, "spawn": [["soldier", "enemy", 120, 64, { "aggro": true }], ["soldier", "enemy", 118, 60, { "aggro": true }], ["darkmage", "enemy", 122, 68, { "aggro": true }]], "talk": [
          { "who": "soldier", "text": "狼どもに手こずってるな。今のうちに片付けろ！" },
          { "who": "gado", "text": "黒鉄兵まで来たか。崩れるなよ！" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "noel", "text": "皆さん、ご無事で何よりです" },
        { "who": "noel", "text": "……倒れていた黒鉄の兵士さんたちも、手当てしておきました。皆、まだ若い方ばかりで" },
        { "who": "mina", "text": "敵なのに？" },
        { "who": "noel", "text": "傷ついた方に、敵も味方もありませんから" },
        { "who": "rio", "text": "ノエル、このまま一緒に来てくれないか。みんなの背中を、頼みたい" },
        { "who": "noel", "text": "はい。皆さんの無茶を、そばで見守らせてください" }
      ]
    },
    {
      "name": "国境の丘", "text": "丘に陣取る黒鉄の部隊を追い払う", "music": "battle", "join": "bald",
      "map": {
        "w": 160, "h": 160, "seed": 7, "trees": 180, "rocks": 50,
        "hills": [{ "x": 82, "y": 50, "r": 32, "h": 4 }, { "x": 126, "y": 102, "r": 24, "h": 3 }, { "x": 38, "y": 74, "r": 20, "h": 2 }, { "x": 118, "y": 22, "r": 20, "h": 2 }],
        "roads": [{ "x0": 32, "y0": 48, "x1": 39, "y1": 147 }, { "x0": 32, "y0": 80, "x1": 123, "y1": 87 }],
        "clear": [{ "x": 42, "y": 134, "r": 16 }, { "x": 82, "y": 50, "r": 12 }, { "x": 134, "y": 22, "r": 12 }]
      },
      "units": [
        ["rio", "ally", 42, 130], ["gado", "ally", 46, 126], ["mina", "ally", 38, 138], ["sera", "ally", 46, 138],
        ["luu", "ally", 38, 130], ["noel", "ally", 42, 142],
        ["bald", "guest", 58, 122, { "late": true }],
        ["soldier", "enemy", 70, 110], ["soldier", "enemy", 76, 116], ["recruit", "enemy", 64, 118],
        ["wolf", "enemy", 140, 36], ["wolf", "enemy", 144, 40], ["wolf", "enemy", 136, 42],
        ["guard", "enemy", 58, 86], ["soldier", "enemy", 70, 82], ["soldier", "enemy", 106, 86], ["guard", "enemy", 118, 98],
        ["archer", "enemy", 82, 50], ["archer", "enemy", 78, 58], ["archer", "enemy", 126, 102],
        ["darkmage", "enemy", 90, 42]
      ],
      "intro": [
        { "who": "rio", "text": "国境の丘だ。ここを越えられたら、王都まで一直線だ" },
        { "who": "mina", "text": "……待って。丘の上に人影。黒鉄軍よ。数が多い" },
        { "who": "luu", "text": "北の方で狼の声もする。うわ、帰りたい" }
      ],
      "events": [
        { "when": { "at": [54, 124], "r": 8, "time": 25 }, "join": "bald", "talk": [
          { "who": "bald", "text": "がっはっは！ 黒鉄の小僧ども、まとめてかかってこい！" },
          { "who": "gado", "text": "あれは……見回りの騎士バルド殿！ 一人で丘を押さえていたのか" },
          { "who": "bald", "text": "おう、若いの！ 面白そうなことをしておるな。わしも混ぜろ！" },
          { "who": "rio", "text": "頼もしいな。……報酬は出ないけど" },
          { "who": "bald", "text": "いらん、いらん！ 勝ったら酒をおごれ！" }
        ] },
        { "when": { "kills": 5 }, "spawn": [["soldier", "enemy", 138, 18, { "aggro": true }], ["guard", "enemy", 142, 26, { "aggro": true }], ["archer", "enemy", 134, 26, { "aggro": true }], ["darkmage", "enemy", 138, 30, { "aggro": true }]], "talk": [
          { "who": "soldier", "name": "黒鉄の隊長", "text": "まだ終わりじゃないぞ！ 北から回り込め！" },
          { "who": "gado", "text": "北から増援だ。陣形を立て直せ！" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "bald", "text": "見事だ、若いの！ 王の軍がもたもたしとる間に、ここまで来るとはな" },
        { "who": "rio", "text": "誰かがやらなきゃ、って思っただけだよ" },
        { "who": "bald", "text": "その『誰か』になれる者は少ない。だから皆、お前について来たのだろう" },
        { "who": "luu", "text": "ボクは分け前のためだけどね" },
        { "who": "bald", "text": "がっはっは！ 奴らの本隊は、この先の野営地に集まっておる" }
      ]
    },
    {
      "name": "黒鉄の野営地", "text": "野営地の黒鉄軍をすべて倒す", "music": "battle",
      "map": {
        "w": 176, "h": 176, "seed": 53, "trees": 220, "rocks": 60,
        "hills": [{ "x": 40, "y": 50, "r": 22, "h": 3 }, { "x": 140, "y": 130, "r": 24, "h": 3 }, { "x": 120, "y": 40, "r": 20, "h": 4 }],
        "plateaus": [{ "x0": 70, "y0": 60, "x1": 120, "y1": 110, "h": 1, "mat": "dirt" }, { "x0": 88, "y0": 76, "x1": 102, "y1": 92, "h": 2, "mat": "floor" }],
        "roads": [{ "x0": 20, "y0": 150, "x1": 96, "y1": 153 }, { "x0": 93, "y0": 92, "x1": 96, "y1": 153 }],
        "clear": [{ "x": 26, "y": 150, "r": 14 }, { "x": 95, "y": 85, "r": 30 }, { "x": 120, "y": 40, "r": 10 }]
      },
      "units": [
        ["rio", "ally", 26, 150], ["gado", "ally", 30, 146], ["mina", "ally", 22, 154], ["sera", "ally", 30, 155],
        ["luu", "ally", 22, 146], ["noel", "ally", 26, 158],
        ["bald", "guest", 34, 151],
        ["guard", "enemy", 90, 112], ["guard", "enemy", 100, 112], ["soldier", "enemy", 86, 116], ["soldier", "enemy", 104, 116],
        ["soldier", "enemy", 80, 84], ["soldier", "enemy", 110, 84], ["guard", "enemy", 95, 70],
        ["archer", "enemy", 92, 80], ["archer", "enemy", 98, 88], ["darkmage", "enemy", 94, 84], ["darkmage", "enemy", 100, 80],
        ["archer", "enemy", 120, 38], ["archer", "enemy", 116, 44],
        ["wolf", "enemy", 160, 150], ["wolf", "enemy", 164, 146], ["wolf", "enemy", 156, 156]
      ],
      "intro": [
        { "who": "bald", "text": "あれが黒鉄の野営地だ。真ん中の台に弓と魔導士が詰めておる" },
        { "who": "mina", "text": "北の高台にも弓兵。あそこを取れば、こっちが上から撃てるわ" },
        { "who": "sera", "text": "あの魔導士たちの術……師匠の教え方に似てる" },
        { "who": "rio", "text": "全員で行く。ここで奴らの足を止めるんだ！" }
      ],
      "events": [
        { "when": { "kills": 6 }, "spawn": [["assassin", "enemy", 168, 90], ["assassin", "enemy", 168, 96], ["assassin", "enemy", 170, 102]], "talk": [
          { "who": "noel", "text": "東から刺客が！ 後ろの私たちが狙われます！" }
        ] },
        { "when": { "kills": 14 }, "spawn": [["guard", "enemy", 95, 10, { "aggro": true }], ["guard", "enemy", 101, 10, { "aggro": true }], ["darkmage", "enemy", 98, 6, { "aggro": true }], ["soldier", "enemy", 90, 12, { "aggro": true }], ["soldier", "enemy", 106, 12, { "aggro": true }]], "talk": [
          { "who": "soldier", "name": "黒鉄の隊長", "text": "北の隊、前へ！ 押し返せ！" },
          { "who": "gado", "text": "最後の波だ。踏ん張れ！" }
        ] }
      ],
      "win": "allEnemies", "winText": "敵をすべて倒す", "lose": "hero",
      "outro": [
        { "who": "rio", "text": "野営地は落とした" },
        { "who": "noel", "text": "兵士さんの荷物に、家族への手紙がたくさん……。黒鉄の国は、ひどい飢饉だそうです" },
        { "who": "gado", "text": "食うために攻めてきたというのか" },
        { "who": "bald", "text": "残りは灰色の砦に逃げ込んだ。将は黒騎士ヴァルグ。……筋の通った男だと聞く" },
        { "who": "rio", "text": "なら、話を聞きに行こう。砦を落としてからな" }
      ]
    },
    {
      "name": "灰色の砦", "text": "砦の奥の黒騎士を倒す", "music": "battle",
      "map": {
        "w": 224, "h": 224, "seed": 21, "trees": 300, "rocks": 80,
        "hills": [{ "x": 74, "y": 122, "r": 28, "h": 3 }, { "x": 50, "y": 62, "r": 24, "h": 2 }, { "x": 102, "y": 186, "r": 20, "h": 2 }, { "x": 202, "y": 162, "r": 24, "h": 3 }],
        "plateaus": [{ "x0": 120, "y0": 32, "x1": 195, "y1": 107, "h": 0, "mat": "floor" }, { "x0": 152, "y0": 48, "x1": 171, "y1": 67, "h": 2, "mat": "stone" }],
        "walls": [{ "x0": 120, "y0": 32, "x1": 195, "y1": 107, "h": 4, "thick": 4, "gates": [{ "x0": 148, "y0": 104, "x1": 163, "y1": 107 }, { "x0": 120, "y0": 60, "x1": 123, "y1": 71 }] }],
        "stairs": [{ "x0": 124, "y0": 84, "x1": 127, "y1": 87, "h": 2 }, { "x0": 188, "y0": 48, "x1": 191, "y1": 51, "h": 2 }, { "x0": 136, "y0": 100, "x1": 139, "y1": 103, "h": 2 }],
        "roads": [{ "x0": 40, "y0": 160, "x1": 159, "y1": 167 }, { "x0": 152, "y0": 108, "x1": 159, "y1": 167 }],
        "clear": [{ "x": 46, "y": 186, "r": 20 }, { "x": 158, "y": 122, "r": 12 }, { "x": 114, "y": 66, "r": 12 }]
      },
      "units": [
        ["rio", "ally", 46, 186], ["gado", "ally", 50, 182], ["mina", "ally", 42, 194], ["sera", "ally", 50, 194],
        ["luu", "ally", 42, 186], ["noel", "ally", 46, 198],
        ["bald", "guest", 54, 190],
        ["wolf", "enemy", 206, 200], ["wolf", "enemy", 210, 196], ["wolf", "enemy", 202, 206],
        ["guard", "enemy", 152, 120], ["guard", "enemy", 160, 120],
        ["archer", "enemy", 202, 162], ["archer", "enemy", 196, 168],
        ["darkmage", "enemy", 140, 80], ["darkmage", "enemy", 178, 60],
        ["soldier", "enemy", 146, 130], ["soldier", "enemy", 166, 126], ["archer", "enemy", 74, 122], ["darkmage", "enemy", 66, 90],
        ["crossbow", "enemy", 142, 106, { "hold": true }], ["crossbow", "enemy", 174, 106, { "hold": true }], ["crossbow", "enemy", 122, 50, { "hold": true }],
        ["guard", "enemy", 150, 90], ["soldier", "enemy", 166, 90], ["soldier", "enemy", 158, 74],
        ["assassin", "enemy", 216, 40], ["assassin", "enemy", 212, 46],
        ["varg", "enemy", 162, 58, { "tag": "boss", "hold": true }]
      ],
      "intro": [
        { "who": "bald", "text": "あれが灰色の砦だ。壁の上には弩兵がおる" },
        { "who": "mina", "text": "壁の上からじゃ、こっちの矢より遠くまで届くわね……。で、でも平気よ" },
        { "who": "gado", "text": "内側の階段から壁に登れるはずだ。俺が盾になって道を開く" },
        { "who": "luu", "text": "門の前は重装兵が二人。横か後ろから回り込もう。……ボクの取り分、増えないかな" },
        { "who": "rio", "text": "狙うは砦の奥の将だけだ。行くぞ！" }
      ],
      "events": [
        { "when": { "near": "boss", "r": 28 }, "aggro": "boss", "music": "boss", "talk": [
          { "who": "varg", "text": "ここまで来たか、小僧ども" },
          { "who": "rio", "text": "お前が黒鉄の将か！ なんで攻めてきた！" },
          { "who": "varg", "text": "故郷では、麦が三年実っておらん。兵たちの子を飢えさせぬためだ" },
          { "who": "varg", "text": "同情はいらぬ。この盾を破れるものなら破ってみよ！" }
        ] }
      ],
      "win": "boss", "winText": "黒騎士ヴァルグを倒す", "lose": "hero",
      "outro": [
        { "who": "varg", "text": "ぐっ……陛下……申し訳……" },
        { "who": "varg", "text": "小僧……陛下は、民のために鬼になられた。……止めてくれ" },
        { "who": "sera", "text": "黒鉄王ザルク……。師匠も、きっとそこに" },
        { "who": "bald", "text": "王は国境の黒鉄城におる。決着をつけに行くぞ" }
      ]
    },
    {
      "name": "黒鉄城", "text": "城の奥の黒鉄王を倒す", "music": "battle",
      "map": {
        "w": 192, "h": 192, "seed": 77, "trees": 160, "rocks": 90,
        "hills": [{ "x": 40, "y": 100, "r": 24, "h": 3 }, { "x": 150, "y": 160, "r": 22, "h": 3 }],
        "plateaus": [{ "x0": 70, "y0": 20, "x1": 170, "y1": 120, "h": 0, "mat": "floor" }, { "x0": 105, "y0": 40, "x1": 135, "y1": 70, "h": 2, "mat": "stone" }],
        "walls": [
          { "x0": 70, "y0": 20, "x1": 170, "y1": 120, "h": 4, "thick": 3, "gates": [{ "x0": 112, "y0": 118, "x1": 128, "y1": 120 }, { "x0": 70, "y0": 64, "x1": 72, "y1": 76 }, { "x0": 168, "y0": 64, "x1": 170, "y1": 76 }] },
          { "x0": 100, "y0": 36, "x1": 140, "y1": 74, "h": 4, "thick": 2, "gates": [{ "x0": 116, "y0": 73, "x1": 124, "y1": 74, "h": 2 }] }
        ],
        "stairs": [{ "x0": 116, "y0": 75, "x1": 124, "y1": 77, "h": 1 }, { "x0": 76, "y0": 100, "x1": 79, "y1": 103, "h": 2 }, { "x0": 160, "y0": 100, "x1": 163, "y1": 103, "h": 2 }],
        "roads": [{ "x0": 20, "y0": 170, "x1": 124, "y1": 173 }, { "x0": 116, "y0": 120, "x1": 124, "y1": 173 }],
        "clear": [{ "x": 28, "y": 170, "r": 14 }, { "x": 120, "y": 96, "r": 22 }, { "x": 120, "y": 55, "r": 20 }]
      },
      "units": [
        ["rio", "ally", 28, 170], ["gado", "ally", 32, 166], ["mina", "ally", 24, 174], ["sera", "ally", 32, 175],
        ["luu", "ally", 24, 166], ["noel", "ally", 28, 178],
        ["bald", "guest", 36, 171],
        ["guard", "enemy", 114, 126], ["guard", "enemy", 126, 126], ["soldier", "enemy", 110, 132], ["soldier", "enemy", 130, 132],
        ["archer", "enemy", 40, 98], ["archer", "enemy", 44, 104],
        ["crossbow", "enemy", 100, 118, { "hold": true }], ["crossbow", "enemy", 140, 118, { "hold": true }],
        ["guard", "enemy", 112, 96], ["guard", "enemy", 128, 96], ["darkmage", "enemy", 104, 88], ["darkmage", "enemy", 136, 88],
        ["soldier", "enemy", 116, 84], ["soldier", "enemy", 124, 84], ["archer", "enemy", 90, 80], ["archer", "enemy", 150, 80],
        ["guard", "enemy", 116, 60], ["guard", "enemy", 124, 60], ["darkmage", "enemy", 110, 46], ["darkmage", "enemy", 130, 46],
        ["wolf", "enemy", 180, 180], ["wolf", "enemy", 184, 176], ["wolf", "enemy", 176, 184], ["wolf", "enemy", 186, 186],
        ["zarc", "enemy", 120, 50, { "tag": "boss", "hold": true }]
      ],
      "intro": [
        { "who": "rio", "text": "黒鉄城……ここで終わらせる" },
        { "who": "sera", "text": "王は大きな魔法を使うと聞きました。落とす範囲がとても広いはずです" },
        { "who": "noel", "text": "赤い光が見えたら、固まらずに散ってください" },
        { "who": "gado", "text": "正門は固い。東西の門も使え" },
        { "who": "bald", "text": "皆、ここまでよく戦った。最後まで背中を預けるぞ！" }
      ],
      "events": [
        { "when": { "time": 40 }, "spawn": [["assassin", "enemy", 10, 120], ["assassin", "enemy", 12, 126], ["wolf", "enemy", 8, 130], ["wolf", "enemy", 14, 132]], "talk": [
          { "who": "luu", "text": "西から刺客と狼！ 後ろに回られる！" }
        ] },
        { "when": { "near": "boss", "r": 30 }, "aggro": "boss", "music": "boss", "talk": [
          { "who": "zarc", "text": "ヴァルグを破ったのは貴様らか" },
          { "who": "rio", "text": "黒鉄王ザルク！ 民のためだって言うなら、ほかの国から奪う以外の道を探せ！" },
          { "who": "zarc", "text": "飢えを知らぬ者の言葉よ。ならば、城ごと焼き払ってくれよう" }
        ] }
      ],
      "win": "boss", "winText": "黒鉄王ザルクを倒す", "lose": "hero",
      "outro": [
        { "who": "zarc", "text": "見事だ……。飢えた民を、余は救えなんだか……" },
        { "who": "sera", "text": "師匠……城の地下にいました！ 無事です！" },
        { "who": "rio", "text": "……まだ終わってない。麦なら、俺たちの国にもある。分けてもらえるよう、頼んでみる" },
        { "who": "luu", "text": "えっ、タダで？ ……まあ、いいけどさ" },
        { "who": "noel", "text": "きっと届きます。あなたがここまで、皆を連れてきたように" },
        { "who": "bald", "text": "がっはっは！ 胸を張れ、若いの。お前の勇気が、国を守ったのだ" },
        { "who": "mina", "text": "……ねえ、リオ。これからどうするの？" },
        { "who": "rio", "text": "まずは、腹いっぱい食べたい。……ガド、約束の飯、まだだったよな？" },
        { "who": "gado", "text": "……おう。全員分、おごってやる" }
      ]
    }
  ],
  text_en: {
   "リオ": "Rio",
   "剣で斬る。回転剣でまわりをまとめて斬る。倒れたら負け": "Strikes with a sword. Spin Slash cuts down everyone around him. If he falls, you lose",
   "囲まれたら「回転剣」（Q）だ。一回りして、まわりの敵をまとめて斬る。": "If I get surrounded, it's \"Spin Slash\" (Q). I whirl around and cut down every enemy near me.",
   "回転剣 [Q]": "Spin Slash [Q]",
   "回転剣 ({0})": "Spin Slash ({0})",
   "俺を選んで地面を押せば、そこへ走る。敵が近くにいれば勝手に斬りかかるさ。": "Select me and click the ground and I'll run there. If enemies are close, I'll cut them down on my own.",
   "敵の背中から斬れば大きく効く。……ただし俺が倒れたら、そこで終わりだ。": "Slashing an enemy from behind hits hard. ...But if I fall, it's all over.",
   "ガド": "Gado",
   "大盾で正面の攻撃を減らす。足は遅い": "His great shield blocks attacks from the front. Slow",
   "正面から来る攻撃なら、盾でかなり減らせる。背中は守れんがな。": "Attacks from the front, my shield cuts them down a lot. Can't cover my back, though.",
   "足は遅い。早めに前へ出しておけ。敵の正面に立たせるのがいい。": "I'm slow. Move me forward early. Best to put me facing the enemy.",
   "ミナ": "Mina",
   "遠くから矢を撃つ。高い所だとさらに遠くへ": "Shoots arrows from afar. Even farther from high ground",
   "遠くから矢を撃てる。そのかわり、近づかれると打たれ弱いの。": "I can shoot from far away. But if they get close, I can't take much.",
   "高い所に立たせて。そこからなら、もっと遠くまで届くわ。": "Put me on high ground. From up there, my arrows reach even farther.",
   "セラ": "Sera",
   "詠唱して範囲に魔法を落とす。固まった敵に強い": "Chants, then drops magic on an area. Strong vs. groups",
   "詠唱が終わると、狙った所のまわりの敵をまとめて焼くの。固まっている敵ほどおいしいわ。": "When my chant ends, everything around the spot burns. The more they bunch up, the better.",
   "詠唱の間に動かすと、取りやめになるから気をつけて。敵の魔法も同じ。赤い所からは逃げて。": "Moving me during the chant cancels it. Same for enemy mages. Run from the red areas.",
   "ルゥ": "Luu",
   "足が速く、背後の一撃が重い。マキビシをまける": "Fast, with a heavy strike from behind. Scatters caltrops",
   "でも背中を取ったら、ふつうの倍以上効くよ。盾持ちの重装兵は、ボクを後ろへ回して。": "But hit them from behind and it hurts more than double. Send me around the shielded guards.",
   "それと、ボクを選んで「マキビシ」（Q）を押せば足もとにまける。踏んだ敵は傷を負って、足が遅くなるよ。": "Also, select me and press \"Caltrops\" (Q) to scatter them at my feet. Enemies who step on them get hurt and slowed.",
   "ノエル": "Noel",
   "いちばん減っている仲間を自動で治す": "Heals the most wounded ally automatically",
   "近くでいちばん傷ついている方を、自動で治します。私は敵を攻撃しません。": "I automatically heal whoever nearby is hurt the most. I don't attack enemies.",
   "私の届く所に皆さんを集めてください。私自身はとても打たれ弱いので、前には出さないで。": "Please gather everyone within my reach. I'm very fragile, so keep me out of the front line.",
   "バルド": "Bald",
   "ゲスト。自分で考えて戦う": "Guest. Fights on his own",
   "わしには指図せんでいい。自分で敵を見つけて斬る。": "No need to give me orders. I'll find enemies and cut them down myself.",
   "敵がいなければ、主人公のそばについて行く。わしの盾の陰を使え。": "If there are no enemies, I'll stay near your leader. Use the shade of my shield.",
   "黒鉄の新兵": "Blackiron Recruit",
   "剣。弱い": "Sword. Weak",
   "黒鉄兵": "Blackiron Soldier",
   "剣で斬りかかる": "Charges in with a sword",
   "重装兵": "Heavy Guard",
   "大盾で正面が固い。背後から": "Great shield, tough from the front. Hit from behind",
   "黒鉄の弓兵": "Blackiron Archer",
   "遠くから矢。高い所だとさらに遠く": "Arrows from afar. Even farther from high ground",
   "黒鉄の弩兵": "Blackiron Crossbowman",
   "壁の上から動かず、重い矢を撃つ": "Stays on the walls, firing heavy bolts",
   "黒の魔導士": "Dark Mage",
   "詠唱して範囲に落とす。赤い所から逃げる": "Drops magic on an area. Run from the red",
   "刺客": "Assassin",
   "遠くから回り込んでくる。背後の一撃が重い": "Circles around from afar. Heavy strike from behind",
   "狼": "Wolf",
   "足が速く、遠くからでも走ってくる": "Fast, and charges in even from far away",
   "山賊の頭ゴズ": "Bandit Chief Goz",
   "ボス。重い剣": "Boss. Heavy sword",
   "黒騎士ヴァルグ": "Black Knight Varg",
   "ボス。大盾で正面が固い": "Boss. Great shield, tough from the front",
   "黒鉄王ザルク": "Iron King Zarc",
   "ボス。広い範囲に魔法を落とす": "Boss. Drops magic on a huge area",
   "村はずれの森道": "Forest Path",
   "村を荒らす黒鉄の新兵を追い払う": "Drive off the recruits raiding the village",
   "敵をすべて倒す": "Defeat all enemies",
   "川沿いの関所": "River Checkpoint",
   "関所を占拠した黒鉄兵を倒す": "Retake the checkpoint from the soldiers",
   "東から増援だ。俺の後ろに回れ、リオ！": "Reinforcements from the east. Get behind me, Rio!",
   "見張りの丘": "Lookout Hill",
   "丘の上の弓兵を倒す": "Defeat the archers on the hill",
   "霧の谷": "Misty Valley",
   "谷に集まった黒鉄の部隊を倒す": "Defeat the troops gathered in the valley",
   "山賊の砦跡": "Old Bandit Fort",
   "砦跡の奥の山賊の頭を倒す": "Defeat the bandit chief deep in the fort",
   "山賊の頭ゴズを倒す": "Defeat Bandit Chief Goz",
   "狼の森": "Wolf Forest",
   "森の狼の群れをしのぐ": "Hold out against the wolf pack",
   "まだ来る！ 北と西からも！": "More are coming! From the north and west too!",
   "狼どもに手こずってるな。今のうちに片付けろ！": "The wolves are giving them trouble. Finish them now!",
   "黒鉄兵まで来たか。崩れるなよ！": "Blackiron soldiers too? Hold the line!",
   "国境の丘": "Border Hill",
   "丘に陣取る黒鉄の部隊を追い払う": "Drive the Blackiron troops off the hill",
   "黒鉄の隊長": "Blackiron Captain",
   "まだ終わりじゃないぞ！ 北から回り込め！": "It's not over yet! Circle around from the north!",
   "北から増援だ。陣形を立て直せ！": "Reinforcements from the north. Re-form the line!",
   "黒鉄の野営地": "Blackiron Camp",
   "野営地の黒鉄軍をすべて倒す": "Defeat every Blackiron soldier in the camp",
   "全員で行く。ここで奴らの足を止めるんだ！": "We all go together. We stop them here!",
   "東から刺客が！ 後ろの私たちが狙われます！": "Assassins from the east! They're after us in the back!",
   "北の隊、前へ！ 押し返せ！": "North squad, advance! Push them back!",
   "最後の波だ。踏ん張れ！": "The last wave. Hold on!",
   "灰色の砦": "Gray Fort",
   "砦の奥の黒騎士を倒す": "Defeat the Black Knight deep in the fort",
   "狙うは砦の奥の将だけだ。行くぞ！": "We're only after the general deep inside. Let's go!",
   "黒騎士ヴァルグを倒す": "Defeat Black Knight Varg",
   "黒鉄城": "Blackiron Castle",
   "城の奥の黒鉄王を倒す": "Defeat the Iron King deep in the castle",
   "西から刺客と狼！ 後ろに回られる！": "Assassins and wolves from the west! They'll get behind us!",
   "黒鉄王ザルクを倒す": "Defeat Iron King Zarc",
   "移動": "Move",
   "攻撃": "Attack",
   "待機": "Idle",
   "魔法": "Magic",
   "回復": "Heal",
   "マキビシ 0": "Caltrops 0",
   "マキビシ {0} ({1})": "Caltrops {0} ({1})",
   "マキビシ {0} [Q]": "Caltrops {0} [Q]",
   "魔法: 場所を選ぶ": "Magic: pick a spot",
   "魔法 [E]": "Magic [E]",
   "回復: 味方を選ぶ": "Heal: pick an ally",
   "回復 [R]": "Heal [R]",
   "{0}（{1}）": "{0} ({1})",
   "勝利: {0}": "Goal: {0}",
   "▶ 再開": "▶ Resume",
   "Ⅱ 停止": "Ⅱ Pause",
   "自動": "Auto",
   "魔法を落とす場所を選ぶ（遠ければ届く所まで歩く）・もう一度ボタンでやめる": "Pick where to drop the magic (walks into range if far) / press again to cancel",
   "治す味方を選ぶ（寄っていって治す）・もう一度ボタンでやめる": "Pick an ally to heal (walks over to heal) / press again to cancel",
   "味方を選ぶ（ドラッグでまとめて）→ マスで移動・敵で狙う ／ Esc: 選択を外す ／ Space: 一時停止 ／ ホイール: 拡大 ／ WASD・画面の端・地図: 見る所を動かす": "Select allies (drag for many) → click ground to move, enemy to attack / Esc: deselect / Space: pause / Wheel: zoom / WASD, edge, minimap: scroll",
   "一時停止中 ― 移動先を選べます": "Paused — you can still give orders",
   "味方を選ぶ（ドラッグでまとめて）→ マスで移動・敵で狙う ／ 画面の端: 見る所を動かす": "Select allies (drag for many) → tap ground to move, enemy to attack / Screen edges: scroll",
   "✕ 選択を外す": "✕ Deselect",
   "✕ 狙いをやめる": "✕ Cancel",
   "― 盤上の戦記 ―": "— Chronicles on the Board —",
   "クリック / Enter でスタート": "Click / Enter to start",
   "治す": "Heal!",
   "勝利！": "Victory!",
   "主人公が倒れた……": "The hero has fallen...",
   "狙え": "Attack!",
   "ステージ選択": "Stage Select",
   "？？？": "???",
   "前のステージをクリアすると開く": "Clear the previous stage to unlock",
   "クリア済み": "Cleared",
   "クリック / 矢印キーと Enter で選ぶ ・ Esc でタイトルへ": "Click / arrows + Enter to choose · Esc for title",
   "次のステージへ": "Next stage",
   "ステージ選択へ": "Stage select",
   "もう一度": "Retry",
   "治した {0}": "Healed {0}",
   "倒した {0}": "Defeated {0}",
   "攻+{0}": "ATK+{0}",
   "ステージクリア": "Stage Clear",
   "ゲームオーバー": "Game Over",
   "主人公": "Hero",
   "ゲストが加わった！": "A guest has joined!",
   "仲間になった！": "New ally joined!",
   " ★主人公": " ★Hero",
   " ・ ゲスト（自動）": " · Guest (auto)",
   "スキップ ▶▶": "Skip ▶▶",
   "ミス": "Miss",
   "盾": "Block",
   "背後!": "Back!",
   "剣士": "Fighter",
   "ナイト": "Knight",
   "シーフ": "Thief",
   "アーチャー": "Archer",
   "メイジ": "Mage",
   "ヒーラー": "Healer",
   "言語": "Language",
   "閉じる": "Close",
   "📺 広告を見て {0} 面を開く": "📺 Watch an ad to open stage {0}",
   "📺 広告を見て {0}・{1} 面を開く": "📺 Watch an ad to open stages {0}-{1}",
   "続きのステージ": "More stages",
   "広告を 1 回見ると {0} 面が開く": "Watch one ad to open stage {0}",
   "広告を 1 回見ると {0}・{1} 面が開く": "Watch one ad to open stages {0}-{1}",
   "📺 広告を見る": "📺 Watch ad",
   "もどる": "Back",
   "広告を出せませんでした。少し待ってもう一度": "No ad available. Please try again later",
   "📺 広告を見て全員復活": "📺 Watch ad to revive everyone",
   "旅のお方、黒い鎧の兵が森に……。村には、お礼に払えるお金なんてありゃしませんが……": "Traveler, soldiers in black armor are in the woods... Our village has no money to pay you, but...",
   "金なら俺もないよ。……パン一個で手を打とう": "I don't have any money either. ...I'll do it for one loaf of bread.",
   "村の人を逃がしといてくれ。森の道は、俺が見てくる": "Get the villagers somewhere safe. I'll go check the forest road.",
   "おい、そこの貧乏そうなの！ 見たな？": "Hey, you, the broke-looking one! You saw us, didn't you?",
   "見たさ。……貧乏は余計だ": "I did. ...You didn't have to call me broke.",
   "村の食い物は全部いただく。こっちも腹ぺこなんだよ！": "We're taking all the village's food. We're starving too!",
   "腹ぺこなのはお互い様だ。でも、人のものは取らせない": "We're both hungry. But I won't let you steal from people.",
   "ありがとうございます！ さあ、約束のパンを……": "Thank you so much! Here, the bread I promised...",
   "……二個にならない？ いや、なんでもない": "...Could it be two? No, never mind.",
   "あいつら、国境の向こうの黒鉄軍だ。本隊が来る前に、俺が追い返す": "They're the Black Iron army from across the border. I'll drive them back before the main force gets here.",
   "お一人で!? 王さまの軍だって、まだ来ていないのに……": "By yourself!? Even the king's army hasn't come yet...",
   "だから行くんだよ。まずは川沿いの関所だ": "That's exactly why I'm going. First, the checkpoint by the river.",
   "関所はこの先か。……妙に静かだな": "The checkpoint's up ahead. ...It's strangely quiet.",
   "腹、減ったな……。パン、半分残しとけばよかった": "I'm hungry... I should've saved half that bread.",
   "……人の声？ 誰か戦ってる！": "...Voices? Someone's fighting!",
   "来るなら来い！ この門の後ろには、逃げてきた村の者がいる！": "Come at me, then! There are villagers who fled behind this gate!",
   "たった一人で関所を守る気か。仲間の衛兵はとっくに逃げたぞ": "You plan to hold the checkpoint alone? Your fellow guards ran off long ago.",
   "逃げた奴らの分まで、俺が立つ。それだけだ": "Then I'll stand for the ones who ran. That's all.",
   "いいね、その意地。俺も乗るよ。……あ、報酬は出ないよな？": "I like that grit. Count me in. ...Ah, there's no reward, is there?",
   "出ん。だが、礼に飯くらいはおごってやる": "No. But I'll buy you a meal as thanks.",
   "決まりだ！": "Deal!",
   "関所の衛兵隊長、ガドだ。……元、だがな": "I'm Gado, captain of the checkpoint guard. ...Former captain, anyway.",
   "部下は逃げたのに、なんで残ったんだ？": "Your men ran. Why did you stay?",
   "守ると決めた門だ。人が逃げても、門は逃げん": "I swore to guard that gate. Men may run, but a gate doesn't.",
   "……かっこいいな。で、飯は？": "...That's cool. So, about that meal?",
   "はっはっは！ 丘の上の見張りを片付けたら、腹いっぱい食わせてやる": "Ha ha ha! Clear out the lookouts on the hill, and I'll feed you till you burst.",
   "丘の上に弓兵がいる。高い所の弓は遠くまで届く。うかつに近づくと蜂の巣だ": "Archers on the hill. Bows on high ground reach far. Get careless and we'll be pincushions.",
   "でも、あそこを放っておいたら、街道を誰も通れない": "But if we leave them, nobody can use the road.",
   "……お前、怖くないのか": "...Aren't you scared?",
   "怖いさ。足、ちょっと震えてる。でも行く": "Sure I am. My legs are shaking a little. But I'm going.",
   "ちょっと！ そこの二人、頭を下げて！": "Hey! You two, keep your heads down!",
   "あいつらに、父さんの狩り小屋を取られたの。……一人で、ずっと撃ち返してたんだから": "They took my father's hunting lodge. ...I've been shooting back all by myself.",
   "一人で？ すごいな": "By yourself? That's amazing.",
   "べ、別にすごくないわよ。……ほんとは、ちょっと心細かっただけ": "I-It's not amazing. ...Honestly, I was just a little lonely.",
   "なら、今日からは一人じゃない": "Then from today, you're not alone.",
   "小屋、取り返せた……。ありがと": "We got the lodge back... Thanks.",
   "泣いてる？": "Are you crying?",
   "泣いてない！ 目にゴミが入っただけ！": "I'm not crying! I just got something in my eye!",
   "……それより、向こうの谷。霧の中に魔法の光が見えたわ": "...More importantly, the valley over there. I saw magic light in the fog.",
   "魔導士か。黒鉄の連中、何を企んでいる": "Mages, huh. What is Black Iron up to?",
   "谷の真ん中に兵が固まってる。数が多すぎるわ": "Soldiers are packed in the middle of the valley. There are too many.",
   "正面からぶつかれば、こちらが持たん": "If we hit them head-on, we won't last.",
   "まとめて吹き飛ばせる何かがあればな……": "If only we had something to blow them all away at once...",
   "あ、あの！ 固まっている所なら、私の魔法でまとめて焼けます！": "U-Um! If they're bunched together, my magic can burn them all at once!",
   "師匠が、黒鉄の人たちに連れていかれて……。取り返したくて、ずっと練習してたんです": "My master was taken away by Black Iron... I've been practicing all this time to get them back.",
   "奥の高台に魔導士が二人。地面が赤く光ったら、すぐ逃げて": "Two mages on the high ground in the back. If the ground glows red, get out fast.",
   "はい！ ……あの、もし外したら、ごめんなさい！": "Yes! ...Um, sorry in advance if I miss!",
   "外したら、俺が斬る。思いっきりやってくれ": "If you miss, I'll cut them down. Go all out.",
   "できた……。私の魔法、ちゃんと届いた……！": "I did it... My magic really reached them...!",
   "すごかったわよ。……ちょっと、焦げたけど": "That was amazing. ...I got a little singed, though.",
   "す、すみません！": "I-I'm so sorry!",
   "捕まえた兵が言ってました。山の砦跡に、黒鉄に雇われた山賊の頭がいるって": "A captured soldier said a bandit chief hired by Black Iron is at the old mountain fort.",
   "道案内の山賊か。次はそこだ": "A bandit guiding them. That's our next stop.",
   "門の前の重装兵は大盾持ちだ。正面からでは固いぞ": "The heavy troops at the gate carry tower shields. They're tough from the front.",
   "回り込む道がわかればいいんだけど": "If only we knew a way around.",
   "東から刺客が来てる。後ろの仲間を守って": "Assassins coming from the east. Protect the ones in back.",
   "ねえ、横の門の場所、知りたい？ 教えてもいいよ。……タダじゃないけど": "Hey, want to know where the side gate is? I could tell you. ...Not for free, though.",
   "金はない": "I don't have any money.",
   "うわ、ほんとに持ってなさそう。……じゃあいいや。そのかわり、ゴズのお宝の分け前はボクが多めね": "Wow, you really look like you don't. ...Fine, whatever. In exchange, I get the bigger share of Goz's treasure.",
   "あいつ、ボクが貯めてたお宝を根こそぎ持っていったんだ。絶対に許さない": "He took every bit of treasure I'd saved up. I'll never forgive him.",
   "……器の小さい理由だな": "...What a petty reason.",
   "うるさいな！ 大事なお金なの！": "Shut up! That money matters to me!",
   "ぐ……黒鉄の連中め、残りの金は払わねえつもりだったのかよ……": "Ugh... Those Black Iron bastards never meant to pay me the rest, did they...",
   "お宝……ほとんど黒鉄に持っていかれてる……": "My treasure... Black Iron took almost all of it...",
   "残念だったな": "Tough luck.",
   "……まあ、いいよ。あんたたちといると、なんか退屈しないし。分け前の話は、まだ終わってないからね": "...Eh, whatever. Things aren't boring with you guys. But we're not done talking about my share.",
   "黒鉄軍は、北の森を抜けて国境へ向かったそうです。……師匠も、きっとそっちに": "They say the Black Iron army went through the north forest toward the border. ...My master must be that way too.",
   "北の森は狼の巣だ。怪我人が出るぞ": "The north forest is a wolves' den. People will get hurt.",
   "ちょっと待って。……囲まれてる。北西と南東から狼が来るよ！": "Wait. ...We're surrounded. Wolves from the northwest and southeast!",
   "数が多い。長引けば、こっちが削られるぞ": "There are a lot of them. If this drags on, they'll wear us down.",
   "矢も薬も、もう心もとないわ……": "We're running low on arrows and medicine...",
   "皆さん、こちらへ！ 傷はすぐに癒やします": "Everyone, over here! I'll heal your wounds right away.",
   "森の礼拝堂の者です。けが人を見過ごすことはできません": "I'm from the forest chapel. I can't ignore anyone who's hurt.",
   "え、タダで？ ほんとに？": "Huh, for free? Really?",
   "ええ。あなたのことも、ちゃんと治しますよ": "Yes. I'll take good care of you too.",
   "皆さん、ご無事で何よりです": "I'm so glad you're all safe.",
   "……倒れていた黒鉄の兵士さんたちも、手当てしておきました。皆、まだ若い方ばかりで": "...I tended to the fallen Black Iron soldiers as well. They're all so young.",
   "敵なのに？": "Even though they're the enemy?",
   "傷ついた方に、敵も味方もありませんから": "When someone is hurt, there's no enemy or ally.",
   "ノエル、このまま一緒に来てくれないか。みんなの背中を、頼みたい": "Noel, will you come with us? I'd like you to watch everyone's backs.",
   "はい。皆さんの無茶を、そばで見守らせてください": "Yes. Let me stay close and watch over all your reckless ways.",
   "国境の丘だ。ここを越えられたら、王都まで一直線だ": "The border hills. If they get past here, it's a straight shot to the capital.",
   "……待って。丘の上に人影。黒鉄軍よ。数が多い": "...Wait. Figures on the hill. Black Iron. A lot of them.",
   "北の方で狼の声もする。うわ、帰りたい": "I hear wolves to the north too. Ugh, I want to go home.",
   "がっはっは！ 黒鉄の小僧ども、まとめてかかってこい！": "Gahahaha! Come at me all at once, you Black Iron brats!",
   "あれは……見回りの騎士バルド殿！ 一人で丘を押さえていたのか": "That's... Sir Bald, the patrol knight! Was he holding the hill alone?",
   "おう、若いの！ 面白そうなことをしておるな。わしも混ぜろ！": "Ho, youngsters! Looks like you're up to something fun. Let me in on it!",
   "頼もしいな。……報酬は出ないけど": "That's reassuring. ...There's no reward, though.",
   "いらん、いらん！ 勝ったら酒をおごれ！": "Don't need one! Buy me a drink when we win!",
   "見事だ、若いの！ 王の軍がもたもたしとる間に、ここまで来るとはな": "Splendid, youngster! To come this far while the king's army dawdles!",
   "誰かがやらなきゃ、って思っただけだよ": "I just thought somebody had to do it.",
   "その『誰か』になれる者は少ない。だから皆、お前について来たのだろう": "Few can become that 'somebody.' That's why everyone followed you.",
   "ボクは分け前のためだけどね": "I'm just here for my share, though.",
   "がっはっは！ 奴らの本隊は、この先の野営地に集まっておる": "Gahahaha! Their main force is gathered at the camp ahead.",
   "あれが黒鉄の野営地だ。真ん中の台に弓と魔導士が詰めておる": "That's the Black Iron camp. Archers and mages are packed on the platform in the middle.",
   "北の高台にも弓兵。あそこを取れば、こっちが上から撃てるわ": "Archers on the north high ground too. Take it, and we can shoot from above.",
   "あの魔導士たちの術……師匠の教え方に似てる": "Those mages' spells... they're like the way my master taught.",
   "野営地は落とした": "The camp has fallen.",
   "兵士さんの荷物に、家族への手紙がたくさん……。黒鉄の国は、ひどい飢饉だそうです": "The soldiers carried so many letters to their families... They say Black Iron is suffering a terrible famine.",
   "食うために攻めてきたというのか": "So they invaded just to eat?",
   "残りは灰色の砦に逃げ込んだ。将は黒騎士ヴァルグ。……筋の通った男だと聞く": "The rest fled into the Gray Fort. Their general is the Black Knight Varg. ...I hear he's a man of principle.",
   "なら、話を聞きに行こう。砦を落としてからな": "Then let's go hear what he has to say. After we take the fort.",
   "あれが灰色の砦だ。壁の上には弩兵がおる": "That's the Gray Fort. Crossbowmen are on the walls.",
   "壁の上からじゃ、こっちの矢より遠くまで届くわね……。で、でも平気よ": "From up there, their bolts outrange my arrows... B-But I'll be fine.",
   "内側の階段から壁に登れるはずだ。俺が盾になって道を開く": "There should be stairs up the wall on the inside. I'll be the shield and open the way.",
   "門の前は重装兵が二人。横か後ろから回り込もう。……ボクの取り分、増えないかな": "Two heavy troops at the gate. Let's go around the side or back. ...Think my share will go up?",
   "ここまで来たか、小僧ども": "So you've come this far, brats.",
   "お前が黒鉄の将か！ なんで攻めてきた！": "You're Black Iron's general! Why did you invade!",
   "故郷では、麦が三年実っておらん。兵たちの子を飢えさせぬためだ": "Back home, the wheat hasn't grown for three years. I do this so my soldiers' children won't starve.",
   "同情はいらぬ。この盾を破れるものなら破ってみよ！": "I want no pity. Break this shield, if you can!",
   "ぐっ……陛下……申し訳……": "Ngh... Your Majesty... forgive me...",
   "小僧……陛下は、民のために鬼になられた。……止めてくれ": "Boy... His Majesty became a demon for his people's sake. ...Stop him.",
   "黒鉄王ザルク……。師匠も、きっとそこに": "The Black Iron King Zarc... My master must be there too.",
   "王は国境の黒鉄城におる。決着をつけに行くぞ": "The king is at Black Iron Castle on the border. Let's go settle this.",
   "黒鉄城……ここで終わらせる": "Black Iron Castle... I'll end it here.",
   "王は大きな魔法を使うと聞きました。落とす範囲がとても広いはずです": "I've heard the king uses powerful magic. His spells will cover a huge area.",
   "赤い光が見えたら、固まらずに散ってください": "If you see red light, spread out. Don't bunch up.",
   "正門は固い。東西の門も使え": "The main gate is solid. Use the east and west gates too.",
   "皆、ここまでよく戦った。最後まで背中を預けるぞ！": "You've all fought well to get here. I'm trusting you with my back to the very end!",
   "ヴァルグを破ったのは貴様らか": "So you're the ones who defeated Varg.",
   "黒鉄王ザルク！ 民のためだって言うなら、ほかの国から奪う以外の道を探せ！": "Black Iron King Zarc! If it's for your people, find a way other than stealing from another country!",
   "飢えを知らぬ者の言葉よ。ならば、城ごと焼き払ってくれよう": "Words of one who has never known hunger. Then I'll burn you down along with this castle.",
   "見事だ……。飢えた民を、余は救えなんだか……": "Well done... So I could not save my starving people...",
   "師匠……城の地下にいました！ 無事です！": "My master... was in the castle dungeon! Safe and sound!",
   "……まだ終わってない。麦なら、俺たちの国にもある。分けてもらえるよう、頼んでみる": "...It's not over yet. Our country has wheat. I'll ask them to share it.",
   "えっ、タダで？ ……まあ、いいけどさ": "Huh, for free? ...Well, fine, I guess.",
   "きっと届きます。あなたがここまで、皆を連れてきたように": "It will reach them. Just like how you brought everyone this far.",
   "がっはっは！ 胸を張れ、若いの。お前の勇気が、国を守ったのだ": "Gahahaha! Hold your head high, youngster. Your courage saved this country.",
   "……ねえ、リオ。これからどうするの？": "...Hey, Rio. What will you do now?",
   "まずは、腹いっぱい食べたい。……ガド、約束の飯、まだだったよな？": "First, I want to eat until I'm full. ...Gado, you still owe me that meal, right?",
   "……おう。全員分、おごってやる": "...Yeah. I'll treat everyone.",
   "ちっ、ここまで来やがったか": "Tch, so you made it this far.",
   "ゴズ！ ボクのお宝、返してもらうよ！": "Goz! I'm taking my treasure back!",
   "黒鉄から前金はたんまりもらってんだ。邪魔はさせねえ！": "Black Iron paid me a fat advance. I won't let you get in the way!",
   "俺はリオ。流れの傭兵だ。剣で前に出て戦う。……懐はさびしいけどな": "I'm Rio, a wandering mercenary. I fight up front with my sword. ...My wallet's a little empty, though.",
   "ガドだ。お前たちの背中は、この大盾が引き受けた。": "I'm Gado. This tower shield has your backs.",
   "ミナよ。弓なら任せて。……足手まといには、ならないから。": "I'm Mina. Leave the bow to me. ...I won't slow you down.",
   "セラです。まだ見習いですけど……魔法なら、がんばります！": "I'm Sera. I'm still an apprentice, but... I'll do my best with magic!",
   "ルゥだよ。足の速さなら誰にも負けない。正面から殴り合うのは、痛いからヤダ。": "I'm Luu. Nobody beats me for speed. Slugging it out head-on hurts, so no thanks.",
   "ノエルと申します。癒やしの術を使います。どうか、無理だけはなさらないで。": "My name is Noel. I use healing arts. Please, don't push yourselves too hard.",
   "わしは見回りの騎士バルド！ しばらく同行してやろう。がっはっは！": "I'm Bald, the patrol knight! I'll tag along for a while. Gahahaha!",
   "村の老人": "Village Elder",
   "森のそばの村に住む": "Lives in the village by the forest"
  },
};

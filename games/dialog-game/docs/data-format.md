# データ（JSON）フォーマット

場所: `Assets/StreamingAssets/`。読み込みは `DataLoader`（`Application.streamingAssetsPath` から `JsonUtility` で読む）。
形は `Scripts/Class.cs` のクラスと同じ。HTML5 版（`html5/`）も同じファイルを読む。

`JsonUtility` で読めるように、辞書は使わず「配列」と「平らなオブジェクト」だけで書く。
省略した項目は空（`""` / `0` / `[]`）として扱う。

書式は 1 要素 = 1 行（git の差分が行単位で読めるように）。デバッグ画面の「JSON をダウンロード」も同じ書式で書き出す。
手で直したら次で検査・整形できる。

```bash
python3 tools/check_data.py --fix
```

---

## game.json（ゲームの定義）

| 項目 | 意味 |
|---|---|
| `title` | タイトル |
| `lastDate` | この日になったらエンディング（その日の日程は使われない） |
| `stats` | 能力 `[{ key, label }]`。`key` は effects.json の項目名、`label` が表示名。並びが表示順 |
| `flags.gameOver` | ゲームオーバーのフラグ番号（999） |
| `endings` | `[{ stat または flag, dialog, label }]`。最終日に上から順に見て、当てはまる最初の `dialog` を流す。`stat` は能力の key で、その能力が一番高いとき（並んだら上）。`flag` はそのフラグが立っているとき（HTML5 版のみ。Unity 版は読まない） |
| `gameOverDialog` | ゲームオーバーで流す会話 |
| `menu` | 行動メニュー `[{ dialog, label, image }]`。並びがボタンの順 |
| `characters` | `[{ id, name, image }]`。`id` を会話の `left` / `right` に書く。`name` は名札（空なら出さない） |
| `assets` | `backgrounds` / `centerImages` / `balloons` / `ui` / `audio.bgm` / `audio.se`。それぞれ `[{ id, path }]` |
| `data` | `schedule` / `effects` / `dialogDir`（StreamingAssets/ からの相対） |
| `save` | `key`（HTML5 版の localStorage のキー）・`file`（Unity 版のファイル名）・`version` |

画像のパス（`image` / `path`）は `Assets/` からの相対（例 `Images/Charas/mo.png`）。
エディタでは `Assets/<path>`、ビルドでは `Resources/<path から拡張子を除いたもの>` から読む。

---

## dialog/<名前>.json（会話）

```json
{
  "title": "膝に矢",
  "lines": [
    {"id": 1, "next": 2, "text": "1段目\n2段目", "left": "ata", "right": "hyama", "back": "back_office", "balloon": "left_b"},
    {"id": 2, "next": 0, "text": "どうする？", "left": "ata", "balloon": "right_b", "choices": [{"text": "はい", "next": 3}, {"text": "いいえ", "next": 0}]},
    {"id": 3, "next": 0, "text": "了解", "effect": 1}
  ]
}
```

`title` は会話の題名（デバッグ画面の一覧・日程に出す。ゲームでは使わない。空なら書かない）。会話の名前（日程などから指す名前）はファイル名のまま。

| 項目 | 意味 |
|---|---|
| `id` | 行の番号（会話の中で重複しない） |
| `next` | 次ボタンで進む行の `id`。**存在しない id（`0` など）なら会話終了** |
| `text` | 本文。改行は `\n` |
| `left` / `right` | 左右の立ち絵（`characters` の id） |
| `back` | 背景（`assets.backgrounds` の id） |
| `balloon` | 吹き出し（`assets.balloons` の id）：`left_b` 左 / `normal_b` 地の文 / `right_b` 右 |
| `center` | 中央の一枚絵（`assets.centerImages` の id） |
| `choices` | 選択肢 `[{ text, next }]`。あれば次ボタンの代わりに出す（Unity 版は 3 つまで） |
| `effect` | effects.json の `id`。その行を表示したときに適用（`0` / 省略なら無し） |

- 最初の要素から始める
- 画像の id が空、または登録されていない・ファイルが無いときはその画像を消す
- `left` / `right` / `back` / `balloon` / `center` がすべて空の行は、絵を前の行のままにする

---

## schedule.json（日程）

```json
{
  "days": [
    {"day": 1, "morning": [{"dialog": "opening"}], "afternoon": []},
    {"day": 3, "morning": [{"dialog": "day_start"}], "afternoon": [{"dialog": "test", "condition": 3}]}
  ]
}
```

| 項目 | 意味 |
|---|---|
| `day` | 何日目か |
| `morning` | 行動メニューの前に流す会話 `[{ dialog, condition }]` |
| `afternoon` | 行動メニューのあとに流す会話 |
| `condition` | このフラグ番号が立っているときだけ流す（`0` / 省略なら必ず） |

- day 1 は行動メニューなし
- `lastDate` の日はエンディング判定だけで、その日の行は使われない
- 日程に無い日は、行動メニューだけの日になる

---

## effects.json（能力の変動）

```json
{
  "effects": [
    {"id": 1, "social_skill": -10, "development_skill": 10, "political_skill": 0, "stamina": 0, "internal_evaluation": 0, "motivation": 10, "flag": 2, "flag_comment": "ending_1_flag", "comment": "開発"}
  ]
}
```

| 項目 | 意味 |
|---|---|
| `id` | 効果番号（会話の `effect` で使う） |
| `social_skill` ほか | game.json の `stats` の key ごとの増減 |
| `motivation` | やる気（今は未使用） |
| `flag` | 立てるフラグ番号（`0` なら無し） |
| `flag_comment` / `comment` | メモ |

---

## セーブデータ

Unity 版は `Application.persistentDataPath/save.json`、HTML5 版は localStorage。中身は同じ形。

```json
{"version": 2, "savedAt": "2026-12-05T12:34:56.000Z", "day": 12,
 "stats": {"social_skill": 10, "development_skill": 0, "political_skill": 0, "stamina": 20, "internal_evaluation": -10},
 "flags": [2, 91]}
```

- `day` の日の最初から再開する。読み込み時は先にフラグを戻してから日を始める
- version の無い初期の形式（`{ day, stats: { SocialSkill, ... }, activeFlags }`）は読み込み時に変換する

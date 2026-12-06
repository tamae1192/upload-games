# dialog-game（Web 版）

会社員の 1 か月を会話で進めるゲームのブラウザ版。ビルド不要の素の HTML / CSS / ES モジュール。

## 動かす

ES モジュールと fetch を使うので、`index.html` を直接開くのではなく Web サーバー経由で開く。

```bash
npm start              # http://localhost:8080/
# または
python3 -m http.server 8080
```

- ゲーム: `index.html`（`?day=12` でその日から、`?play=hiza` でその会話だけ再生）
- デバッグ画面: `debug/`（会話・日程・能力の変動を表で確認・編集。編集はブラウザに保存され、ゲームはそちらを優先して読む。
  確定したら「ファイルに保存」（Chrome / Edge。`assets/StreamingAssets` を選ぶ）か、「JSON をダウンロード」して `assets/StreamingAssets/` の同名ファイルと差し替える）

静的ホスティング（GitHub Pages など）にそのまま置ける。
GitHub Pages なら、リポジトリの Settings → Pages で「Deploy from a branch」・`main` ・`/ (root)` を選ぶ
（`https://<ユーザー名>.github.io/<リポジトリ名>/` で遊べる。デバッグ画面は末尾に `debug/`）。

## 構成

| 場所 | 中身 |
| --- | --- |
| `index.html` / `css/game.css` | ゲーム画面 |
| `debug/`（`index.html`・`debug.css`・`debug.js`・`files.js`） | デバッグ画面 |
| `js/main.js` | 進行と表示の配線、セーブ等のボタン |
| `js/core/` | ゲームの進行（DOM に触らない）：`gamedata.js` 読み込み・素材 / `data.js` 会話・日程・効果 / `daily.js` 1 日の進行 / `dialogue.js` 会話 / `state.js` 能力・フラグ / `save.js` セーブ / `format.js` JSON の書き出し |
| `js/ui/` | 表示：`view.js` 画面 / `sound.js` 音 |
| `assets/StreamingAssets/` | データ（JSON）。形は `docs/data-format.md` |
| `assets/Images/` | 画像（`game.json` に登録したもの） |
| `docs/` | 仕様書 |
| `tools/check_data.py` | データの検査（参照切れ）と整形：`npm run check` |

新しい会話を足したら `assets/StreamingAssets/dialog/index.json`（会話名の一覧。デバッグ画面の一覧に使う）にも名前を足す。
`npm run check` で一覧の作り直しもする。

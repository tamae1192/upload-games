# upload-games

公開用のゲーム置き場（GitHub Pages）。ゲームは 1 本 1 フォルダで `games/<ゲーム名>/` に置く。

- 一覧: `index.html`（ゲームを足したら `<li>` を 1 行足す）
- `games/dialog-game/` … 日々のおくりもの（会話で進めるゲーム）

## ゲームを足す・作り直す

dialog-game は godot-1 リポジトリの `games/dialog-game/` で作る（イベントで使う会話の JSON だけを入れ、デバッグ画面は外す）:

```bash
python3 html5/tools/make_web_package.py --used-only --no-debug --dir <upload-games のパス>/games/dialog-game
```

公開 URL: `https://<ユーザー名>.github.io/upload-games/`（一覧）、`.../games/dialog-game/`（ゲーム）

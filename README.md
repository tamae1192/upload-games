# upload-games

公開用のゲーム置き場（GitHub Pages）。ゲームは 1 本 1 フォルダで `games/<ゲーム名>/` に置く。

- 一覧: `index.html`（ゲームを足したら `<li>` を 1 行足す）
- `games/dialog-game/` … 日々のおくりもの（会話で進めるゲーム）
- `games/go-ahead/` … GO AHEAD（前に進みながら攻撃を切り替える疑似3Dアクション）
- `games/isometric-tactics/` … Isometric Tactics（クォータービューのリアルタイム戦略）

## ゲームを足す・作り直す

dialog-game は godot-1 リポジトリの `games/dialog-game/` で作る（イベントで使う会話の JSON だけを入れ、デバッグ画面は外す）:

```bash
python3 html5/tools/make_web_package.py --used-only --no-debug --dir <upload-games のパス>/games/dialog-game
```

公開 URL: `https://<ユーザー名>.github.io/upload-games/`（一覧）、`.../games/dialog-game/`（ゲーム）

go-ahead と isometric-tactics は godot-1 の `games/<名前>/html5/` の中身をそのまま写す（CrazyGames 用の zip と同じ中身。CrazyGames の外では SDK なしで動き、広告は少し待つと見た扱いになる）:

```bash
rsync -a --delete --exclude '.DS_Store' --exclude '.crazygames-ignore' --exclude '*.md' --exclude '*.py' --exclude 'debug/' <godot-1 のパス>/games/<名前>/html5/ games/<名前>/
```

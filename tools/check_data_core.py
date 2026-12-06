#!/usr/bin/env python3
"""StreamingAssets の JSON を検査する。

    python3 tools/check_data.py         # 検査だけ
    python3 tools/check_data.py --fix   # 書式（1 要素 1 行）も整える

- 日程・メニュー・エンディングが指す会話が存在するか
- 会話の left / right / back / balloon / center が game.json に登録されているか
- 会話の effect が effects.json にあるか、next・選択肢の next が存在する id か（0 は終了）
- game.json の素材ファイルが実在するか
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from data_format import STREAMING, format_dialog, format_table, load  # noqa: E402

ASSETS = STREAMING.parent
EFFECT_TEXT = ("flag_comment", "comment")


def main() -> int:
    fix = "--fix" in sys.argv
    errors: list[str] = []
    warns: list[str] = []
    game = load(STREAMING / "game.json")
    a = game["assets"]
    ids = lambda lst: {x["id"] for x in lst}  # noqa: E731
    charas, backs, centers, balloons = ids(game["characters"]), ids(a["backgrounds"]), ids(a["centerImages"]), ids(a.get("balloons", []))

    paths = [c["image"] for c in game["characters"]] + [m["image"] for m in game["menu"]]
    for group in (a["backgrounds"], a["centerImages"], a.get("balloons", []), a["ui"], *a.get("audio", {}).values()):
        paths += [x["path"] for x in group]
    errors += [f"game.json: ファイルがありません: {p}" for p in paths if p and not (ASSETS / p).is_file()]

    dialog_dir = STREAMING / game["data"]["dialogDir"]
    # index.json は会話名の一覧（Web 版の配布用）なので除く
    dialogs = {p.stem: p for p in sorted(dialog_dir.glob("*.json")) if p.stem != "index"}

    effects_path = STREAMING / game["data"]["effects"]
    effects = load(effects_path)["effects"]
    effect_ids = {e["id"] for e in effects}
    stat_keys = [s["key"] for s in game["stats"]]
    keys = ["id", *stat_keys, "motivation", "flag", *EFFECT_TEXT]
    effects_norm = [{k: e.get(k, "" if k in EFFECT_TEXT else 0) for k in keys} for e in effects]

    schedule_path = STREAMING / game["data"]["schedule"]
    days = load(schedule_path)["days"]
    refs = [(f"schedule day {d['day']}", e["dialog"]) for d in days for e in d.get("morning", []) + d.get("afternoon", [])]
    refs += [("menu", m["dialog"]) for m in game["menu"]] + [("endings", e["dialog"]) for e in game["endings"]]
    refs += [("gameOverDialog", game["gameOverDialog"])]
    errors += [f"{where}: 会話 {name} がありません" for where, name in refs if name not in dialogs]
    used = {name for _, name in refs}
    warns += [f"会話 {name} はどこからも使われていません" for name in dialogs if name not in used]

    days_norm = [{"day": d["day"],
                  "morning": [{"dialog": e["dialog"], **({"condition": e["condition"]} if e.get("condition") else {})} for e in d.get("morning", [])],
                  "afternoon": [{"dialog": e["dialog"], **({"condition": e["condition"]} if e.get("condition") else {})} for e in d.get("afternoon", [])]}
                 for d in days]

    formatted = {effects_path: format_table("effects", effects_norm), schedule_path: format_table("days", days_norm)}

    for name, path in dialogs.items():
        data = load(path)
        lines = data.get("lines", [])
        line_ids = [l["id"] for l in lines]
        if len(set(line_ids)) != len(line_ids):
            errors.append(f"{name}: id が重複しています")
        for l in lines:
            at = f"{name} #{l['id']}"
            for key, known in (("left", charas), ("right", charas), ("back", backs), ("center", centers), ("balloon", balloons)):
                v = l.get(key, "")
                if v and v not in known:
                    errors.append(f"{at}: {key}={v} が game.json に登録されていません")
            if l.get("effect") and l["effect"] not in effect_ids:
                errors.append(f"{at}: effect={l['effect']} が effects.json にありません")
            for nx in [l.get("next", 0)] + [c.get("next", 0) for c in l.get("choices", [])]:
                if nx and nx not in line_ids:
                    warns.append(f"{at}: next={nx} は無い id です（会話終了になります。終了なら 0 と書く）")
            if len(l.get("choices", [])) > 3:
                warns.append(f"{at}: 選択肢は Unity 版では 3 つまでしか出ません")
        formatted[path] = format_dialog(lines, data.get("title", ""))

    for path, text in formatted.items():
        if path.read_text(encoding="utf-8") != text:
            if fix:
                path.write_text(text, encoding="utf-8")
                print(f"整形しました: {path.relative_to(ASSETS)}")
            else:
                warns.append(f"書式が揃っていません（--fix で整形）: {path.relative_to(ASSETS)}")

    for w in warns:
        print(f"[?] {w}")
    for e in errors:
        print(f"[!] {e}")
    print(f"会話 {len(dialogs)} 本・日程 {len(days)} 日・効果 {len(effects)} 件：エラー {len(errors)}・注意 {len(warns)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

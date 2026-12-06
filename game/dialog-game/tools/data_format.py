"""ゲームデータ（dialog/Assets/StreamingAssets/*.json）の読み書き。

デバッグ画面（html5/js/core/format.js）と同じ書式で書き出す：
1 要素 = 1 行にして、git の差分が行単位で読めるようにしている。

  {
    "title": "膝に矢",
    "lines": [
      {"id": 1, "next": 2, "text": "...", "left": "mo"},
      ...
    ]
  }
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STREAMING = ROOT / "dialog" / "Assets" / "StreamingAssets"

# 会話の 1 行。空のものは書き出さない（id・next・text は常に書く）
LINE_KEYS = ["id", "next", "text", "left", "right", "back", "balloon", "center", "choices", "effect"]
LINE_REQUIRED = {"id", "next", "text"}


def _value(v) -> str:
    if isinstance(v, dict):
        return _object(v)
    if isinstance(v, list):
        return "[" + ", ".join(_value(x) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False)


def _object(d: dict) -> str:
    return "{" + ", ".join(f"{json.dumps(k, ensure_ascii=False)}: {_value(v)}" for k, v in d.items()) + "}"


def format_table(key: str, items: list[dict]) -> str:
    """{"key": [ ... ]} を 1 要素 1 行で書く。"""
    if not items:
        return "{\n  " + json.dumps(key) + ": []\n}\n"
    body = ",\n".join("    " + _object(it) for it in items)
    return "{\n  " + json.dumps(key) + ": [\n" + body + "\n  ]\n}\n"


def normalize_line(line: dict) -> dict:
    out = {}
    for k in LINE_KEYS:
        v = line.get(k)
        if k in LINE_REQUIRED:
            out[k] = v if v is not None else ("" if k == "text" else 0)
        elif v not in (None, "", 0, []):
            if k == "choices":
                v = [{"text": c.get("text", ""), "next": c.get("next", 0)} for c in v]
            out[k] = v
    return out


def format_dialog(lines: list[dict], title: str = "") -> str:
    """会話のファイル。title（一覧に出す題名）は空なら書かない。"""
    body = format_table("lines", [normalize_line(l) for l in lines])
    if title:
        body = body.replace("{\n", "{\n  \"title\": " + json.dumps(title, ensure_ascii=False) + ",\n", 1)
    return body


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def dialog_dir() -> Path:
    game = load(STREAMING / "game.json")
    return STREAMING / game["data"]["dialogDir"]

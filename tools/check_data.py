#!/usr/bin/env python3
"""assets/StreamingAssets の JSON を検査・整形し、dialog/index.json を作り直す。

    python3 tools/check_data.py [--fix]
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import data_format  # noqa: E402

data_format.STREAMING = Path(__file__).resolve().parent.parent / "assets" / "StreamingAssets"
import check_data_core  # noqa: E402

check_data_core.STREAMING = data_format.STREAMING
check_data_core.ASSETS = data_format.STREAMING.parent

dialog_dir = data_format.dialog_dir()
names = sorted(p.stem for p in dialog_dir.glob("*.json") if p.stem != "index")
(dialog_dir / "index.json").write_text(json.dumps(names, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
sys.exit(check_data_core.main())

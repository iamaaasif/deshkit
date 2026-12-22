"""Answer the cases in <dir>/cases.json with the Python library."""

import json
import sys
from pathlib import Path

import deshkit

folder = Path(sys.argv[1])
results = []
for case in json.loads((folder / "cases.json").read_text(encoding="utf-8")):
    try:
        results.append({"ok": deshkit.to_plain(getattr(deshkit, case["fn"])(**case["args"]))})
    except deshkit.DeshkitError as error:
        results.append({"error": error.kind})
(folder / "python.json").write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")

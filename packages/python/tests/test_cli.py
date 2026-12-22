import json
import sqlite3
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

from deshkit._cli import main

SHARED = json.loads((Path(__file__).parents[3] / "conformance/cli.json").read_text(encoding="utf-8"))


def run(*args: str) -> tuple[int, str, str]:
    out: list[str] = []
    err: list[str] = []
    status = main(args, out.append, err.append)
    return status, "".join(out), "".join(err)


@pytest.mark.parametrize("case", SHARED, ids=lambda c: " ".join(c["args"]) or "(nothing)")
def test_shared_commands(case: dict[str, Any]) -> None:
    status, out, err = run(*case["args"])
    assert out == case["stdout"]
    assert status == case["status"]
    assert out or status == 0 or err


def test_files(tmp_path: Path) -> None:
    file = tmp_path / "banks.csv"
    assert run("export", "banks", "--out", str(file)) == (0, "", "")
    assert file.read_text(encoding="utf-8") == run("export", "banks")[1]
    assert run("export", "mobile_prefixes", "--out", str(file))[0] == 1
    assert file.read_text(encoding="utf-8") == run("export", "banks")[1]
    assert run("export", "banks", "--out", str(tmp_path / "no/such/folder"))[0] == 1


def test_sqlite(tmp_path: Path) -> None:
    file = tmp_path / "all.sqlite"
    assert run("export", "all", "--format", "sqlite", "--out", str(file))[0] == 0
    db = sqlite3.connect(file)
    assert db.execute("SELECT count(*) FROM upazilas").fetchone() == (497,)
    assert db.execute("SELECT name_bn, aliases FROM districts WHERE id = 'ds-2019'").fetchone() == ("কুমিল্লা", "Comilla")
    db.close()


def test_as_a_program() -> None:
    done = subprocess.run([sys.executable, "-m", "deshkit", "phone", "0170"], capture_output=True, text=True)
    assert (done.returncode, done.stdout) == (1, "not valid: length\n")
    piped = subprocess.run(f"{sys.executable} -m deshkit export unions | head -1", shell=True, capture_output=True)
    assert piped.stderr == b""
    assert run("--version")[1].startswith("deshkit ")

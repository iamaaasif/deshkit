"""Run every shared vector in conformance/vectors against the Python library."""

import json
from pathlib import Path
from typing import Any

import pytest

import deshkit

VECTORS = Path(__file__).parents[3] / "conformance" / "vectors"


def load() -> list[Any]:
    out = []
    for path in sorted(VECTORS.glob("*.json")):
        for case in json.loads(path.read_text(encoding="utf-8"))["cases"]:
            out.append(pytest.param(case, id=f"{path.stem}:{case['id']}"))
    return out


def matches(expected: Any, actual: Any) -> bool:
    if isinstance(expected, dict):
        return isinstance(actual, dict) and all(k in actual and matches(v, actual[k]) for k, v in expected.items())
    if isinstance(expected, list):
        same = isinstance(actual, list | tuple) and len(actual) == len(expected)
        return same and all(matches(e, a) for e, a in zip(expected, actual, strict=True))
    if type(actual) is float and type(expected) is int:  # JSON written by JavaScript has 24 for 24.0
        return expected == actual
    return type(expected) is type(actual) and expected == actual


def test_vectors_were_found() -> None:
    assert len(load()) > 1000


@pytest.mark.parametrize("case", load())
def test_vector(case: dict[str, Any]) -> None:
    fn = getattr(deshkit, case["fn"], None)
    assert fn is not None, f"no such function {case['fn']}"
    if "error" in case:
        with pytest.raises(deshkit.DeshkitError) as caught:
            fn(**case["args"])
        assert caught.value.kind == case["error"]
        return
    actual = deshkit.to_plain(fn(**case["args"]))
    assert matches(case["expect"], actual), f"expected {case['expect']!r}, got {actual!r}"

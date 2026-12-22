"""Holiday gazettes and circulars. People add them to ``data/calendar/documents.yaml``; this keeps local copies."""

from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import yaml

from ..paths import DATA
from ..sources import Source
from .base import Download, Get, SourceFormatChanged, sha256

REGISTER = DATA / "calendar" / "documents.yaml"


def load_documents(path: Path = REGISTER) -> dict[str, dict[str, Any]]:
    documents: dict[str, dict[str, Any]] = yaml.safe_load(path.read_text(encoding="utf-8"))
    return documents


def download(source: Source, get: Get, documents: dict[str, dict[str, Any]] | None = None) -> Download:
    files = {}
    changed = []
    wanted = list(_official(documents or load_documents()))
    with ThreadPoolExecutor(5) as pool:  # a few at a time: two government servers hold them all
        bodies = list(pool.map(lambda item: get(item[1]["url"]), wanted))
    for (key, document), body in zip(wanted, bodies, strict=True):
        if sha256(body) != document["sha256"]:
            changed.append(key)
        files[f"{key}.pdf"] = (document["url"], body)
    if changed:
        raise SourceFormatChanged(f"these documents are not the ones that were read: {', '.join(changed)}")
    return Download(files)


def _official(documents: dict[str, dict[str, Any]]) -> Iterable[tuple[str, dict[str, Any]]]:
    return ((key, d) for key, d in sorted(documents.items()) if d.get("sha256"))

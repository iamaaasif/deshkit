"""Download a source, check that it still looks as expected, and keep it as a dated snapshot.

A snapshot is ``sources/<id>/<date>/manifest.json`` (in git) and ``raw/`` next to it (not in git). A failed run leaves
the last good snapshot as it was.
"""

import datetime as dt
import hashlib
import json
import shutil
import ssl
import tempfile
import time
import urllib.error
import urllib.request
from collections.abc import Callable, Iterable
from dataclasses import asdict, dataclass
from pathlib import Path

Get = Callable[[str], bytes]
USER_AGENT = "Mozilla/5.0 (compatible; data-pipeline)"
MAX_BYTES = 200 * 1024 * 1024


class FetchFailed(Exception):
    """The source could not be downloaded."""


class SourceFormatChanged(Exception):
    """The source was downloaded but no longer has the expected files or columns."""


@dataclass(frozen=True)
class File:
    path: str
    url: str
    sha256: str
    bytes: int


@dataclass(frozen=True)
class Manifest:
    source_id: str
    retrieved_at: str
    version: str | None
    files: list[File]

    def same_content(self, other: "Manifest") -> bool:
        return {f.path: f.sha256 for f in self.files} == {f.path: f.sha256 for f in other.files}


@dataclass(frozen=True)
class Download:
    """What a fetcher returns: file name to (url, content), and the source's own version if it states one."""

    files: dict[str, tuple[str, bytes]]
    version: str | None = None


def http_get(url: str, tries: int = 3) -> bytes:
    """GET over verified TLS. Retries a dropped connection or a 5xx, never a refusal or a certificate error."""
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(1, tries + 1):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                body: bytes = response.read(MAX_BYTES + 1)
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == tries:
                raise FetchFailed(f"{url}: HTTP {e.code}") from e
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            certificate = isinstance(getattr(e, "reason", None), ssl.SSLCertVerificationError)
            if certificate or attempt == tries:
                raise FetchFailed(f"{url}: {e}") from e
        else:
            if len(body) > MAX_BYTES:
                raise FetchFailed(f"{url}: larger than {MAX_BYTES} bytes")
            return body
        time.sleep(2**attempt)
    raise AssertionError("unreachable")


def expect(what: str, found: Iterable[str], wanted: Iterable[str]) -> None:
    """Fail when a column or file the pipeline reads is gone. Extra ones are fine."""
    missing = sorted(set(wanted) - set(found))
    if missing:
        raise SourceFormatChanged(f"{what}: missing {', '.join(missing)}")


def sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def read_manifest(path: Path) -> Manifest:
    raw = json.loads(path.read_text(encoding="utf-8"))
    return Manifest(raw["source_id"], raw["retrieved_at"], raw["version"], [File(**f) for f in raw["files"]])


def latest(source_id: str, root: Path) -> Path | None:
    """The newest snapshot folder of a source."""
    found = sorted(p.parent for p in (root / source_id).glob("*/manifest.json"))
    return found[-1] if found else None


def save(source_id: str, download: Download, root: Path, today: dt.date) -> tuple[Manifest, bool]:
    """Store a download. Returns the manifest, and whether anything changed since the last snapshot."""
    if not download.files:
        raise SourceFormatChanged(f"{source_id}: nothing was downloaded")
    files = [File(name, url, sha256(body), len(body)) for name, (url, body) in sorted(download.files.items())]
    manifest = Manifest(source_id, today.isoformat(), download.version, files)
    last = latest(source_id, root)
    if last:
        known = read_manifest(last / "manifest.json")
        if known.same_content(manifest):
            _write_raw(last / "raw", download)
            return known, False
    folder = root / source_id / today.isoformat()
    _write_raw(folder / "raw", download)
    text = json.dumps(asdict(manifest), indent=2, ensure_ascii=False) + "\n"
    (folder / "manifest.json").write_text(text, encoding="utf-8")
    return manifest, True


def _write_raw(folder: Path, download: Download) -> None:
    """Write next to the target first, so a crash can't leave half a snapshot."""
    folder.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(dir=folder.parent, prefix=".raw-"))
    try:
        for name, (_, body) in download.files.items():
            target = (temporary / name).resolve()
            if not target.is_relative_to(temporary.resolve()):
                raise SourceFormatChanged(f"unsafe file name {name!r}")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(body)
        if folder.exists():
            shutil.rmtree(folder)
        temporary.rename(folder)
    finally:
        shutil.rmtree(temporary, ignore_errors=True)


def raw_dir(source_id: str, root: Path) -> Path:
    """The files of the newest snapshot, checked against its manifest."""
    folder = latest(source_id, root)
    if folder is None or not (folder / "raw").is_dir():
        raise FetchFailed(f"{source_id}: no local copy. Run: deshkit-pipeline fetch {source_id}")
    for file in read_manifest(folder / "manifest.json").files:
        if sha256((folder / "raw" / file.path).read_bytes()) != file.sha256:
            raise FetchFailed(f"{source_id}: {file.path} does not match its checksum")
    return folder / "raw"

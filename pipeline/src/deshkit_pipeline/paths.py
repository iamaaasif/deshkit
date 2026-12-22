"""Where things are in the repository."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DATA = ROOT / "data"
SOURCES = ROOT / "sources"
DIST = ROOT / "dist"
SCHEMA = ROOT / "schema"
REPORTS = ROOT / "reports"

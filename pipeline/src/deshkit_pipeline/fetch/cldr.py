"""Locale data from Unicode CLDR, at a pinned release."""

from ..sources import Source
from .base import Download, Get, expect

FILES = {
    "subdivisions-en.xml": ("common/subdivisions/en.xml", b'type="bd13"'),
    "subdivisions-bn.xml": ("common/subdivisions/bn.xml", b'type="bd13"'),
    "main-bn.xml": ("common/main/bn.xml", b'<language type="bn"'),
    "rbnf-bn.xml": ("common/rbnf/bn.xml", b"spellout"),
    "supplemental.xml": ("common/supplemental/supplementalData.xml", b"<weekData>"),
    "LICENSE": ("LICENSE", b"UNICODE LICENSE V3"),
}


def download(source: Source, get: Get) -> Download:
    files = {}
    for name, (path, marker) in FILES.items():
        url = f"https://raw.githubusercontent.com/unicode-org/cldr/{source.pin}/{path}"
        body = get(url)
        expect(f"CLDR {path}", [marker.decode()] if marker in body else [], [marker.decode()])
        files[name] = (url, body)
    return Download(files, source.pin)

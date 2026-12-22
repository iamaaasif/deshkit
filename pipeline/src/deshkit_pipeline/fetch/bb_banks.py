"""The scheduled bank list on Bangladesh Bank's website."""

import re
from html import unescape

from ..sources import Source
from .base import Download, Get, SourceFormatChanged


def read_banks(page: str) -> list[tuple[str, str]]:
    """(name, website) for each row. The page leaves out the closing tag of the first cell."""
    out = []
    for row in re.findall(r"<tr>(.*?)</tr>", page, re.S):
        cells = [" ".join(unescape(re.sub(r"<[^>]+>", " ", c)).split()) for c in row.split("<td>")[1:]]
        if len(cells) == 2 and cells[0]:
            out.append((cells[0], cells[1]))
    return out


def download(source: Source, get: Get) -> Download:
    body = get(source.url)
    if len(read_banks(body.decode("utf-8", "replace"))) < 50:
        raise SourceFormatChanged("Bangladesh Bank: the list of scheduled banks could not be read")
    return Download({"scheduled-banks.html": (source.url, body)})

"""Reads one sheet of an Excel file, as far as the census file needs it."""

import io
import re
import xml.etree.ElementTree as ET
import zipfile

MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RELATION = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def read_sheet(body: bytes, sheet: str) -> list[dict[str, str]]:
    """The rows of a sheet, keyed by its first row. Raises ``KeyError`` when there is no such sheet."""
    book = zipfile.ZipFile(io.BytesIO(body))
    links = {r.get("Id"): r.get("Target", "") for r in ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))}
    sheets = {
        s.get("name"): links[s.get(RELATION)] for s in ET.fromstring(book.read("xl/workbook.xml")).iter(f"{MAIN}sheet")
    }
    shared = [
        "".join(t.text or "" for t in item.iter(f"{MAIN}t"))
        for item in ET.fromstring(book.read("xl/sharedStrings.xml"))
    ]
    rows = []
    for row in ET.fromstring(book.read(f"xl/{sheets[sheet]}")).iter(f"{MAIN}row"):
        cells = {}
        for cell in row:
            value = cell.find(f"{MAIN}v")
            if value is not None and value.text is not None:
                column = re.sub(r"\d", "", cell.get("r", ""))
                cells[column] = shared[int(value.text)] if cell.get("t") == "s" else value.text
        rows.append(cells)
    head = rows[0]
    return [{head[c]: v.strip() for c, v in cells.items() if c in head} for cells in rows[1:] if cells]

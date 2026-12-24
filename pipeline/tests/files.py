"""Files that look like those of a source."""

import io
import zipfile
from collections.abc import Mapping, Sequence
from html import escape


def zipped(files: Mapping[str, str | bytes]) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as archive:
        for name, body in files.items():
            archive.writestr(name, body)
    return out.getvalue()


def workbook(sheet: str, rows: Sequence[Sequence[str | int]]) -> bytes:
    """A small Excel file. Text goes through the list of shared strings, as Excel writes it."""
    texts = sorted({v for row in rows for v in row if isinstance(v, str)})

    def cell(column: int, number: int, v: str | int) -> str:
        place = f'r="{chr(65 + column)}{number}"'
        return f"<c {place}><v>{v}</v></c>" if isinstance(v, int) else f'<c {place} t="s"><v>{texts.index(v)}</v></c>'

    lines = [
        f'<row r="{n}">{"".join(cell(i, n, v) for i, v in enumerate(row))}</row>' for n, row in enumerate(rows, start=1)
    ]
    main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    return zipped(
        {
            "xl/workbook.xml": f'<workbook {main} xmlns:r="{relations}"><sheets><sheet name="other" r:id="a"/>'
            f'<sheet name="{escape(sheet)}" r:id="b"/></sheets></workbook>',
            "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/>'
            '<Relationship Id="b" Target="worksheets/sheet2.xml"/></Relationships>',
            "xl/sharedStrings.xml": f"<sst {main}>{''.join(f'<si><t>{escape(t)}</t></si>' for t in texts)}</sst>",
            "xl/worksheets/sheet1.xml": f"<worksheet {main}><sheetData/></worksheet>",
            "xl/worksheets/sheet2.xml": f"<worksheet {main}><sheetData>{''.join(lines)}</sheetData></worksheet>",
        }
    )

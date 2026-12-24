"""Population by district from the 2022 census, as published by the United Nations in Bangladesh on HDX."""

import json

from ..sources import Source
from .base import Download, Get, SourceFormatChanged, expect
from .xlsx import read_sheet

API = "https://data.humdata.org/api/3/action/package_show?id=populationa-and-housing-census-dataset"
FILE = "bangladesh_bbs_population-and-housing-census-dataset_2022_admin-02.xlsx"
# Some other sheets, the merged one too, give Cumilla, Cox's Bazar, Joypurhat, Naogaon, Natore and Chapainawabganj the
# numbers of another district. This one agrees with table P02 of the census report in every row.
SHEET = " Population by Sex, Dist & Loca"
COLUMNS = ["District", "Population_Total", "Population_Male", "Population_Female", "Population_Hijra"]


def download(source: Source, get: Get) -> Download:
    package = json.loads(get(API))
    if not package.get("success"):
        raise SourceFormatChanged("HDX: package_show did not succeed")
    result = package["result"]
    expect("HDX package", result, ["resources", "metadata_modified", "license_id"])
    if result["license_id"] != "other-pd-nr":
        raise SourceFormatChanged(f"HDX: the licence is now {result['license_id']!r}")
    links = [r["download_url"] for r in result["resources"] if r["download_url"].endswith("/" + FILE)]
    if len(links) != 1:
        raise SourceFormatChanged(f"HDX: expected one {FILE}, found {len(links)}")
    body = get(links[0])
    try:
        rows = read_sheet(body, SHEET)
    except KeyError as e:
        raise SourceFormatChanged(f"HDX census: no sheet {SHEET!r}") from e
    if len(rows) != 64:
        raise SourceFormatChanged(f"HDX census: {len(rows)} districts")
    expect("HDX census", rows[0], COLUMNS)
    return Download({"census.xlsx": (links[0], body)}, result["metadata_modified"][:10])

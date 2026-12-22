"""Administrative boundaries from the Humanitarian Data Exchange (COD-AB)."""

import io
import json
import zipfile

from ..sources import Source
from .base import Download, Get, SourceFormatChanged, expect

API = "https://data.humdata.org/api/3/action/package_show?id=cod-ab-bgd"
FILE = "bgd_admin_boundaries.geojson.zip"
LAYERS = {f"bgd_admin{n}.geojson": [f"adm{n}_name", f"adm{n}_srcid", f"adm{n}_pcode", "area_sqkm"] for n in (1, 2, 3)}
LAYERS["bgd_admin0.geojson"] = ["adm0_name", "adm0_pcode"]
LAYERS["bgd_adminpoints.geojson"] = ["name", "srcid", "level"]


def download(source: Source, get: Get) -> Download:
    package = json.loads(get(API))
    if not package.get("success"):
        raise SourceFormatChanged("HDX: package_show did not succeed")
    result = package["result"]
    expect("HDX package", result, ["resources", "metadata_modified", "license_id"])
    if result["license_id"] != "cc-by-igo":
        raise SourceFormatChanged(f"HDX: the licence is now {result['license_id']!r}")
    # The address of the file changes on every update, so it always comes from the API.
    links = [r["download_url"] for r in result["resources"] if r["download_url"].endswith("/" + FILE)]
    if len(links) != 1:
        raise SourceFormatChanged(f"HDX: expected one {FILE}, found {len(links)}")
    archive = zipfile.ZipFile(io.BytesIO(get(links[0])))
    expect("HDX archive", archive.namelist(), LAYERS)
    files = {}
    for name, columns in LAYERS.items():
        body = archive.read(name)
        features = json.loads(body)["features"]
        if not features:
            raise SourceFormatChanged(f"HDX {name}: no features")
        expect(f"HDX {name}", features[0]["properties"], columns)
        files[name] = (links[0], body)
    return Download(files, result["metadata_modified"][:10])

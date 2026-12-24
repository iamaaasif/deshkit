"""Railway stations, names of airports and census figures from Wikidata."""

import json
import urllib.parse

from ..sources import Source
from .base import Download, Get, SourceFormatChanged

NAMES = """OPTIONAL { ?item rdfs:label ?name_en FILTER(LANG(?name_en) = "en") }
  OPTIONAL { ?item rdfs:label ?name_bn FILTER(LANG(?name_bn) = "bn") }"""
# Q902 Bangladesh, Q620471 upazila, Q112960770 city corporation, Q55488 railway station, Q928830 metro station,
# Q55654238 in use. P1082 population, P585 point in time, P5817 state of use, P625 coordinates, P239 ICAO code.
QUERIES = {
    "census": """SELECT ?item ?population WHERE {
  VALUES ?kind { wd:Q620471 wd:Q112960770 }
  ?item wdt:P31 ?kind; p:P1082 ?said. ?said ps:P1082 ?population; pq:P585 ?when.
  FILTER(YEAR(?when) = 2022)
}""",
    "stations": f"""SELECT DISTINCT ?item ?name_en ?name_bn ?point ?metro WHERE {{
  ?item wdt:P31/wdt:P279* wd:Q55488; wdt:P17 wd:Q902; wdt:P5817 wd:Q55654238; wdt:P625 ?point.
  BIND(EXISTS {{ ?item wdt:P31 wd:Q928830 }} AS ?metro)
  {NAMES}
}}""",
    "airports": f"""SELECT DISTINCT ?item ?icao ?name_en ?name_bn WHERE {{
  ?item wdt:P17 wd:Q902; wdt:P239 ?icao.
  {NAMES}
}}""",
}
# Fewer rows than this means that the answer was cut or the way Wikidata describes these things has changed.
LEAST = {"census": 500, "stations": 450, "airports": 12}


def download(source: Source, get: Get) -> Download:
    files = {}
    for name, query in QUERIES.items():
        url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
        answer = json.loads(get(url))
        rows = [{k: str(v["value"]) for k, v in row.items()} for row in answer["results"]["bindings"]]
        if len(rows) < LEAST[name]:
            raise SourceFormatChanged(f"Wikidata {name}: only {len(rows)} rows")
        for row in rows:
            row["item"] = row["item"].rsplit("/", 1)[-1]
        # Wikidata gives the rows in any order. Sorted, the same facts are the same file.
        rows.sort(key=lambda r: json.dumps(r, sort_keys=True))
        body = json.dumps(rows, ensure_ascii=False, indent=0, sort_keys=True) + "\n"
        files[f"{name}.json"] = (url, body.encode())
    return Download(files)

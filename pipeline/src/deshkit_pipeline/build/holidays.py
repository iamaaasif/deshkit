"""Turns the holiday year files into one flat list of holidays."""

import datetime as dt
from typing import Any, TypedDict

from ..dataset import Dataset, date

COMMUNITIES = ("muslim", "hindu", "christian", "buddhist", "ethnic_minorities")
SECTIONS = ("general", "executive_order", *COMMUNITIES, "bank", "special")
EVERYONE = ["government", "bank"]
FRIDAY, SATURDAY = 4, 5


class Holiday(TypedDict):
    id: str
    date: str
    key: str
    name_en: str
    name_bn: str
    category: str
    community: str | None
    regions: list[str]
    closes: list[str]
    lunar: bool
    status: str
    scheduled_date: str | None
    verified: bool
    documents: list[str]


class WorkingDay(TypedDict):
    date: str
    opens: list[str]
    documents: list[str]


def _closes(section: str, row: dict[str, Any]) -> list[str]:
    if row.get("status") == "cancelled" or section in COMMUNITIES:
        return []
    if section == "special":
        return list(row["closes"])
    return ["bank"] if section == "bank" else list(EVERYONE)


def _record(ds: Dataset, year: dict[str, Any], section: str, row: dict[str, Any]) -> Holiday:
    name = ds.holiday_names[row["key"]]
    lunar = bool(name["lunar"])
    provisional = lunar and not year["moon_dates_final"]
    day = date(row["date"])
    documents = list(row.get("documents", []))
    if section != "special":
        documents.insert(0, year["bank_circular"] if section == "bank" else year["gazette"])
    old = row.get("scheduled_date")
    community = section if section in COMMUNITIES else None
    return {
        "id": "-".join([str(day), row["key"], *([community] if community else [])]).replace("_", "-"),
        "date": day.isoformat(),
        "key": row["key"],
        "name_en": name["name_en"],
        "name_bn": name["name_bn"],
        "category": "optional" if community else section,
        "community": community,
        "regions": list(row.get("regions", [])),
        "closes": _closes(section, row),
        "lunar": lunar,
        "status": row.get("status", "scheduled" if provisional else "confirmed"),
        "scheduled_date": date(old).isoformat() if old else None,
        "verified": row.get("verified", True),
        "documents": documents,
    }


def holidays(ds: Dataset, number: int) -> list[Holiday]:
    """All holidays of one year, by date. A run of days (``until``) becomes one record per office day."""
    year = ds.holiday_years[number]
    out: list[Holiday] = []
    runs = []
    for section in SECTIONS:
        for row in year.get(section) or []:
            if "until" in row:
                runs.append(row)
            else:
                out.append(_record(ds, year, section, row))
    closed = {h["date"] for h in out if "government" in h["closes"] and not h["regions"]}
    for row in runs:
        day = date(row["date"])
        while day <= date(row["until"]):
            if day.weekday() not in (FRIDAY, SATURDAY) and day.isoformat() not in closed:
                out.append(_record(ds, year, "special", {**row, "date": day}))
            day += dt.timedelta(1)
    return sorted(out, key=lambda h: (h["date"], SECTIONS.index(h["community"] or h["category"]), h["key"]))


def working_days(ds: Dataset, number: int) -> list[WorkingDay]:
    """Weekend days on which offices were told to open."""
    rows = ds.holiday_years[number].get("working_days") or []
    return [
        {"date": date(r["date"]).isoformat(), "opens": list(r["opens"]), "documents": list(r["documents"])}
        for r in rows
    ]

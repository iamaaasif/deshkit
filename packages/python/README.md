# deshkit

Bangladesh reference data and helpers for Python: places, postcodes, holidays, the Bangla calendar, taka, and the form of phone
numbers and IDs. Offline, typed, without dependencies.

```sh
pip install deshkit
```

```python
import deshkit

print(deshkit.search_places("Comilla")[0].place.name_en)  # Cumilla
print(deshkit.lookup_postcode("1207").post_offices[0].thana)  # Mohammadpur
print(deshkit.format_money(1234567.5))  # ৳12,34,567.50
print(deshkit.format_bangla_date("2026-04-14"))  # ১ বৈশাখ ১৪৩৩
print(deshkit.is_working_day("2026-12-16"))  # False
print(deshkit.parse_phone("01700-000000").e164)  # +8801700000000
```

Tables as pandas data frames, with `pip install "deshkit[pandas]"`:

```python
from deshkit.frames import frame

districts = frame("districts")
print(districts.loc[districts["bbs_code"] == "2019", "name_en"].item())  # Cumilla
```

The upazila at a point, with `pip install "deshkit[geo]"` and the boundary file of a data release:

<!-- not run: needs a release file -->
```python
from deshkit.shapes import place_at, read_boundaries

shapes = read_boundaries("upazilas.geojson")
print(place_at(shapes, 23.85, 90.26))
```

Mistakes raise a `DeshkitError` with a `kind`, such as `not_found` or `year_not_covered`. The checks (`parse_phone`,
`validate_nid` and the others) never raise: they return `valid` and a `reason`. They check only the form of a number, not whether
it exists.

A date is a calendar day without a time zone. For today in Bangladesh on a server that runs on another time, give
`datetime.now(ZoneInfo("Asia/Dhaka"))`.

The package also has the `deshkit` command: `deshkit --help`.

Code: MIT. Data: CC BY 4.0, so show the text of `attribution()` somewhere.

"""Join a table that has BBS codes, such as census data, to the names and areas of districts.

The numbers in made-up-population.csv are made up, to show the join. Real ones are at bbs.gov.bd.
"""

from pathlib import Path

import pandas as pd

from deshkit.frames import frame

# Codes are text. As numbers they would lose a leading zero, and would not match.
population = pd.read_csv(Path(__file__).with_name("made-up-population.csv"), dtype={"bbs_code": "string"})
districts = frame("districts")[["id", "bbs_code", "name_en", "name_bn", "parent_id", "area_sqkm"]]
divisions = frame("divisions")[["id", "name_en"]].rename(columns={"id": "parent_id", "name_en": "division"})

# "one_to_one" stops when a code is there twice, and the check below when a code is unknown.
joined = population.merge(districts, on="bbs_code", how="left", validate="one_to_one").merge(divisions, on="parent_id")
assert len(joined) == len(population), "some codes are not districts"

joined["per_sqkm"] = (joined["population"] / joined["area_sqkm"]).round().astype(int)
print(
    joined.sort_values("per_sqkm", ascending=False)[["name_en", "division", "population", "per_sqkm"]].to_string(
        index=False
    )
)

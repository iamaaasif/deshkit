# 0008: Unions of upazilas that were split

2026-12-22 · accepted

**Context.** The union list (nuhil/bangladesh-geocode) lags behind the official map. Six new upazilas had no unions in it,
some unions were listed twice, and 15 unions that city corporations took over were still listed as unions.

**Decision.** `data/overrides.csv` moves 37 unions to the upazila they are in now, drops 17 second copies and marks 15
unions as replaced by a city corporation. A union is moved only when its centre point on the COD-AB map and the 2022
census list agree (one has no centre point and rests on the census). A replaced unit keeps its record, with
`replaced_by` set. Its `valid_to` is empty, because no source gives the day the union ended. A unit is current when both
fields are empty.

**Alternatives.** Moving every union whose point falls in another upazila would be automatic but wrong: the points are
about 2 km rough, and 15 more unions sit just across a border without any other sign of a move.

**Evidence.** The `evidence` column. The check `places` fails if a union's point is more than 2 km from its upazila.

# 0003: Identifiers

2026-12-22 · accepted

**Context.** IDs must be stable and meaningful. The brief derives them from the BBS code. On 2026-12-18 the HDX dataset
moved to a new code scheme (`BGD.001.001.001`), and two new upazilas have no BBS code at all.

**Decision.** An ID is a type prefix and the digits of the BBS code: `dv-20`, `ds-2019`, `up-20190040`, `cc-10065000`,
`un-20194095`. Post offices use the postcode: `po-1000`. A unit with no BBS code gets the next free `up-x0001` style ID
from `data/ids.csv` and keeps it for good, even after BBS assigns a code. The BBS code is read from the `adm*_srcid`
fields; the new HDX code is kept as `cod_code`.

**Alternatives.** Using the new HDX codes would break joins with census data, which uses BBS codes. Plain counters would
say nothing about the place.

**Evidence.** `bgd_admin_boundaries.xlsx` (updated 2026-12-18): 507 level-3 rows, all with `adm3_srcid` like
`BD10040009`. nuhil/bangladesh-geocode pull request 50 adds Ruhia and Bhulli without codes.

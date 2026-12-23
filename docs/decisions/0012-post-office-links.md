# 0012: When a post office's point decides its upazila

2026-12-23 · accepted

**Context.** nuhil/bangladesh-geocode links a post office to an upazila by the name of its postal thana, and by its point
when no name fits. The points come from GeoNames, which marks many of them as "estimated" and gives the same one to several
thanas. So postcode 3500, the centre of Cumilla, was linked to Barura.

**Decision.** The name goes first, also without "UPO" and with the names in `aliases.csv`. A point that is estimated and that
several thanas share decides nothing: the upazila stays empty and `link_method` is `district`. Other points still count, with
`link_method` `coordinates`.

Cumilla's two "Sadar" upazilas are called only "Adarsha Sadar" and "Sadar Dakkhin" in COD-AB. They get the names that people
use, "Cumilla Sadar" and "Cumilla Sadar South". Their official websites (comillasadar and sadarsouth.comilla.gov.bd) have
these names.

**Alternatives.** Removing all links that rest on a point would lose many that are right. Correcting each by hand needs an
official list of post offices by upazila, and the Post Office's website cannot be read (see `docs/sources-report.md`).

**Evidence.** The offices whose upazila is known by name show how good the points are. The share that lies inside that upazila:

| Point | Used by one thana | Shared by several |
| --- | --- | --- |
| Estimated (GeoNames accuracy 1) | 67% of 435 | 19% of 211 |
| A known place (accuracy 4) | 76% of 423 | 92% of 13 |

81 of 1,349 post offices change: 16 are now linked by name, and 65 lose a link that was probably wrong.

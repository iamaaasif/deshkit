# 0004: Bangla calendar rules and eras

2026-12-22 · accepted

**Context.** The rules changed twice. The brief left the leap-year rule and the era boundaries open.

**Decision.** The Bangla year decides the rules. 1 Boishakh is always 14 April.

| Bangla year | Rules | `era` | `exact` |
|---|---|---|---|
| 1426 and later | months 1 to 6 have 31 days, Falgun 29 (30 in a leap year), others 30 | `bd-2019` | true |
| 1394 to 1425 | months 1 to 5 have 31 days, others 30, Falgun 31 in a leap year | `bd-1987` | true |
| before 1394 | the 2019 rules, as an approximation | `proleptic` | false |

A leap year is one where the Gregorian year containing that Falgun is a leap year.

**Alternatives.** The brief applied the 1987 rules to all earlier dates. That gives 9 Falgun for 21 February 1952, which
is remembered as 8 Falgun, the date the 2019 reform was made to restore. No fixed rule fits every date before 1987,
because the older calendar followed the sun's position; so those results are marked `exact: false`.

**Evidence.** Bangladesh Bank prints both dates on its circulars. Twelve sampled circulars from 2015 to 2026 all agree
with the rules above. The ones that separate the rules: 14 Feb 2016 = 2 Falgun 1422 and 29 Nov 2018 = 15 Agrahayan 1425
(1987 rules only), 19 Nov 2019 = 4 Agrahayan 1426 and 11 Mar 2026 = 26 Falgun 1432 (2019 rules only). Leap years:
30 Mar 2016 = 16 Chaitra 1422 and 8 Apr 2024 = 25 Chaitra 1430 are only right if Falgun had its extra day. The
Constitution dates 4 November 1972 as 18 Kartik 1379; the 2019 rules give 19 and the 1987 rules 20.

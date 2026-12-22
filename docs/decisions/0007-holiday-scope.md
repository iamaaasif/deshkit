# 0007: Which closures count as holidays

2026-12-22 · accepted

**Context.** Besides the yearly list, the government declares single days off, moves dates, and closes offices in one
town for a by-election.

**Decision.**

- Included: the yearly lists; days declared, moved or cancelled later for the whole country; and holidays for the three
  hill districts (`regions`). Weekend days on which offices were told to open are in `working_days`.
- Left out: closures for one constituency, upazila, city or historic site, and the 2021 lockdown rules for government
  offices, which were never declared as holidays.
- `general` and `executive_order` holidays close government offices and banks. `optional` days close nothing: a member
  of that community may take them as leave. `bank` holidays close only banks. A `special` day says what it closes.
- A cancelled holiday stays in the data with status `cancelled` and closes nothing.
- The general holiday of 29 March to 30 May 2020 is one row in the file and becomes one record per office day.

**Alternatives.** Leaving out cancelled days would be simpler, but someone checking an old payroll needs to see them.

**Evidence.** The notices in `data/calendar/documents.yaml`.

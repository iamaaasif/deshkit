# 0006: Where holidays come from

2026-12-22 · accepted

**Context.** The seed for 2027 came from news reports, and the brief needs 2020 to 2027.

**Decision.** Categories (general, executive order, optional) and their dates come from the yearly gazettes of the
Ministry of Public Administration. Bank holidays come from Bangladesh Bank's yearly circulars. Later changes come from
the notice that made them. `data/calendar/documents.yaml` lists every document with its address and checksum.

**Alternatives.** News reports are a fallback only, and a row that rests on one is marked `verified: false`.

**Evidence.** All eight gazettes are on the Government Press site, dpp.gov.bd, and all eight circulars on bb.org.bd.
`deshkit-pipeline verify-holidays` reads the PDFs again and compares 635 dates with the files. Two gazettes have
misprinted Bangla dates (2024 and 2026); they are listed under `misprints` in the year files.

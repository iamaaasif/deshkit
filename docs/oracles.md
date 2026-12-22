# Checks against independent libraries

Shared test vectors prove that the three Deshkit libraries agree. They cannot prove that all three are right, so
`tools/oracles/check.py` compares Deshkit with libraries made by other people. Last run: 22 December 2026.

| What | Compared with | Result |
| --- | --- | --- |
| English number words | num2words 0.5, 22,000 numbers up to 10^18 | No differences in either system |
| Number grouping and rounding | `Intl.NumberFormat` for `en-IN` and `bn-BD` (in the test suite) | No differences |
| Bangla words 0 to 99 | num2words | 12 other spellings, below |
| Phone numbers | Google's libphonenumber, 60,000 random numbers | Mobile numbers agree, except for 011. Fixed lines differ, below |
| Public holidays | python-holidays | Every difference is explained in [the report](../reports/holidays-vs-python-holidays.md) |

## Bangla words

Deshkit follows Unicode CLDR (decision 0009). num2words writes these numbers in another way. A native reader should
decide which spelling to use:

| Number | Deshkit | num2words |
| --- | --- | --- |
| 15, 16, 17 | পনেরো, ষোলো, সতেরো | পনের, ষোল, সতের |
| 28 | আঠাশ | আটাশ |
| 35 | পঁয়ত্রিশ | পঁইত্রিশ |
| 37 | সাঁইত্রিশ | সাতত্রিশ |
| 44 | চুয়াল্লিশ | চৌচল্লিশ |
| 52 | বায়ান্ন | বাহান্ন |
| 53 | তিপান্ন | তিপ্পান্ন |
| 56 | ছাপান্ন | ছাপ্পান্ন |
| 66 | ছেষট্টি | ছিষট্টি |
| 88 | অষ্টআশি | আটাশি |

## Phone numbers

- **011** was Citycell, which closed in 2016. libphonenumber still accepts it; Deshkit does not.
- **Fixed-line length.** Deshkit accepts 8 to 11 digits for an old area code, because no open official list gives the
  length for each. libphonenumber is stricter and refuses some of these.
- **Fixed-line codes.** Deshkit knows 112 codes. libphonenumber accepts some old upazila codes that are not among them;
  Deshkit refuses those with the reason `prefix`.
- **044, 037, 038, 064 and 066** belong to private fixed-line operators in Deshkit's source. libphonenumber calls them
  mobile.

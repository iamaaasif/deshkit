---
title: "Functions"
description: "Every function, with its name in each language"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

The three languages have the same functions with the same results. Names follow the habits of each language: `searchPlaces` in JavaScript, `search_places` in Python, `Deshkit::searchPlaces` in PHP. Options are an object in JavaScript and named arguments in Python and PHP.

## Places

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `getPlace` | `get_place` | Find a place by its Deshkit id, BBS code or ISO 3166-2 code: `ds-2019`, `2019` or `BD-08`. |
| `searchPlaces` | `search_places` | Search by name in Bangla or English. Former names, other spellings and small mistakes are found too. |
| `listPlaces` | `list_places` | Every current place of one level. With `includeFormer` also those that no longer exist. |
| `children` | `children` | The places directly below, or all of one level below when `level` is given. |
| `parents` | `parents` | The places above, nearest first. |
| `nearestPlace` | `nearest_place` | The upazila or city corporation whose centre point is nearest, or the nearest place of `level`. Near a border this can be the neighbour of the place the point is in; use the boundaries when that matters. |

## Post

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `lookupPostcode` | `lookup_postcode` | The post offices of a postcode, such as `1000` or `১০০০`. |
| `searchPostOffices` | `search_post_offices` | Search by post office, postal thana, upazila, city or district, or by the first digits of a postcode. |
| `postOffices` | `post_offices` | Every post office, or those of one district. |

## Bangla calendar

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `toBanglaDate` | `to_bangla_date` | Convert a Gregorian date to the Bangla calendar used in Bangladesh. |
| `fromBanglaDate` | `from_bangla_date` | Convert a Bangla date to a Gregorian `YYYY-MM-DD` string. |
| `formatBanglaDate` | `format_bangla_date` | `formatBanglaDate('2026-12-16')` is `১ পৌষ ১৪৩৩`. |
| `season` | `season` | The season of a Bangla month, 1 (Boishakh) to 12 (Chaitra). |

## Holidays and working days

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `holidays` | `holidays` | Holidays of a year, by date. Without `regionId` it includes those of single districts; see `regions`. |
| `holidayYears` | `holiday_years` | The years with holiday data. |
| `isHoliday` | `is_holiday` | Whether offices or banks are closed for a holiday. Weekends are not holidays. |
| `isWorkingDay` | `is_working_day` | Whether government offices or banks are open: not Friday, Saturday or a holiday. |
| `nextWorkingDay` | `next_working_day` | The first working day after a date. |
| `addWorkingDays` | `add_working_days` | Move by a number of working days, forward or back. 0 gives the same date. |

## Money and numbers

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `formatMoney` | `format_money` | `formatMoney(1234.5)` is `৳1,234.50`. |
| `formatNumber` | `format_number` | `formatNumber(1234567.5)` is `12,34,567.5`. |
| `amountToWords` | `amount_to_words` | An amount as a cheque needs it: `Taka One Hundred and Fifty Poisha Only`. More than two decimals are rounded, with a half going up. |
| `numberToWords` | `number_to_words` | `numberToWords(12345678)` is `One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight`. |
| `parseNumber` | `parse_number` | Read a number written with Latin or Bangla digits, with or without commas. |

## Phone numbers

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `parsePhone` | `parse_phone` | Check a phone number and return it in standard forms. Never throws for a string. |
| `formatPhone` | `format_phone` | `formatPhone('+8801700000000')` is `01700-000000`. |
| `mobilePrefixes` | `mobile_prefixes` | The prefixes 010 to 019 and the operator each was given to. |
| `areaCodes` | `area_codes` | Fixed-line area codes, zones, private operators and IP telephony codes. |

## Forms of identifiers

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `validateNid` | `validate_nid` | National ID: 10 digits (smart card), or 13 or 17 digits (older cards). |
| `validateBirthRegistration` | `validate_birth_registration` | Birth registration number: 17 digits. |
| `validateEtin` | `validate_etin` | Electronic taxpayer number (e-TIN): 12 digits. |
| `validateBin` | `validate_bin` | VAT number (BIN): 13 digits, written `NNNNNNNNN-NNNN`. |
| `validatePostcode` | `validate_postcode` | Postcode: 4 digits, and in use. |

## Text

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `toBanglaDigits` | `to_bangla_digits` | Change 0-9 to Bangla digits. Everything else stays. |
| `toLatinDigits` | `to_latin_digits` | Change Bangla digits to 0-9. Everything else stays. |
| `normalizeBangla` | `normalize_bangla` | Give Bangla text one spelling for what looks the same: Unicode NFC forms, no invisible characters, the modern khanda ta, and single spaces. |
| `isBangla` | `is_bangla` | Whether most letters are Bangla. |
| `searchKey` | `search_key` | A looser key that also joins spellings of the same sound, such as Kushtia and Kustia. |

## Population, universities and transport

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `population` | `population` | The population of a division, district, upazila or city corporation, as counted in the 2022 census. Null for a place that is newer than the census. The figure of an upazila includes the part of a city corporation that lies in it. |
| `universities` | `universities` | The universities on the lists of the University Grants Commission, without those that it says are closed. |
| `railwayStations` | `railway_stations` | The railway and metro stations in use, or those of one district. |
| `airports` | `airports` | The airports with an ICAO code, also those that no airline uses. |

## Banks, country and licence

| JavaScript, PHP | Python | |
| --- | --- | --- |
| `banks` | `banks` | The scheduled banks on Bangladesh Bank's list. |
| `country` | `country` | Codes, time zone and weekend of Bangladesh. |
| `currency` | `currency` | Codes and names of the taka. |
| `attribution` | `attribution` | The text to show when you pass the data on, as its sources' licences ask. |

The types in your editor show every option. A mistake throws a `DeshkitError` (in PHP a `DeshkitException`) with a `kind`: `invalid_date`, `invalid_number`, `out_of_range`, `not_found`, `year_not_covered` or `invalid_argument`. The checks of phone numbers and identifiers do not throw; they return `valid` and a `reason`.

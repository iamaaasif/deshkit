---
title: "API addresses"
description: "Every address of the API"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

Every answer is `{"data_version", "data"}`. Every error is a problem document with a `kind` and a `detail`. `/openapi.json` on the server has the exact shape of each answer. Addresses with a file can also be served by any web host: add `.json` to them.

| Address | Options | File | |
| --- | --- | --- | --- |
| `/v1/index` |  | yes | What there is, with the data version and the licence |
| `/v1/meta` |  | yes | Data version, licence, attribution, and facts about the country and the currency |
| `/v1/divisions` |  | yes | All current divisions |
| `/v1/districts` |  | yes | All current districts |
| `/v1/city-corporations` |  | yes | All current city corporations |
| `/v1/upazilas` |  | yes | All current upazilas |
| `/v1/divisions/{id}` |  | yes | One division, with the places above it and the ids of those below |
| `/v1/districts/{id}` |  | yes | One district, with the places above it and the ids of those below |
| `/v1/city-corporations/{id}` |  | yes | One city corporation, with the places above it and the ids of those below |
| `/v1/upazilas/{id}` |  | yes | One upazila, with the places above it and the ids of those below |
| `/v1/unions/{id}` |  | yes | One union, with the places above it and the ids of those below |
| `/v1/divisions/{id}/districts` |  | yes | The current districts of one division |
| `/v1/districts/{id}/upazilas` |  | yes | The current upazilas of one district |
| `/v1/districts/{id}/city-corporations` |  | yes | The current city corporations of one district |
| `/v1/upazilas/{id}/unions` |  | yes | The current unions of one upazila |
| `/v1/postcodes` |  | yes | All post offices with their postcodes |
| `/v1/postcodes/{code}` |  | yes | The post offices of one postcode |
| `/v1/holidays/{year}` | `category`, `region_id`, `include_cancelled` | yes | Holidays of a year. The static files have no filters and leave out cancelled holidays |
| `/v1/calendar/{year}/{month}` |  | yes | The Bangla date of each day of a Gregorian month. The month has two digits |
| `/v1/telecom/mobile-prefixes` |  | yes | Mobile prefixes and the operator each was given to |
| `/v1/telecom/area-codes` |  | yes | Landline area codes and IP telephony codes |
| `/v1/banks` |  | yes | Scheduled banks |
| `/v1/population` |  | yes | People in each division, district, upazila and city corporation, as counted in the 2022 census |
| `/v1/population/{id}` |  | yes | People in one place. Null for a place that is newer than the census. There are no figures for unions |
| `/v1/universities` | `type`, `district_id` | yes | Universities on the lists of the University Grants Commission. The static file has no filters |
| `/v1/railway-stations` | `district_id` | yes | Railway and metro stations in use. The static file has no filters |
| `/v1/airports` |  | yes | Airports, also those that no airline uses |
| `/v1/search-index/{lang}` |  | yes | Names of all current places as a small table, to search in the browser |
| `/v1/search` | `q`, `level`, `within`, `limit` |  | Find places by name. Former names, other spellings and small mistakes are found too |
| `/v1/nearest` | `lat`, `lon`, `level` |  | The place a point is in, and the place with the nearest centre |
| `/v1/convert/date` | `gregorian`, `bangla` |  | A date in both calendars. Give either gregorian or bangla |
| `/v1/format/money` | `amount`, `style`, `lang` |  | An amount of taka as text, with lakh and crore commas or in words |
| `/v1/words` | `n`, `lang`, `system` |  | A whole number in words |
| `POST /v1/validate` |  |  | Check the form of up to 1,000 phone numbers, NIDs, birth registration numbers, e-TINs, BINs and postcodes. It cannot tell whether a number exists or whose it is. Values are not logged or stored |

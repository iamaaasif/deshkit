---
title: "Datasets"
description: "Every dataset and field"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

A data release has every dataset as JSON and CSV, all of them in one SQLite file, and the boundaries as GeoJSON and TopoJSON. `manifest.json` lists the files with their checksums, and `schema/` describes the JSON. The same field names are in the API and in Python. JavaScript and PHP write them as `nameEn`.

## divisions

Divisions. 8 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `bbs_code` | Code of the Bangladesh Bureau of Statistics, for joining with census data |
| `iso_code` | ISO 3166-2 code, for divisions and districts |
| `level` | `division`, `district`, `city_corporation`, `upazila` or `union` |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `aliases` | Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling` |
| `parent_id` | The place above it |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `area_sqkm` | Area in square kilometres |
| `website` | Official website |
| `valid_from` | The day it began, when known |
| `valid_to` | The day it ended, when known |
| `replaced_by` | What it became part of. A place is current when this and `valid_to` are empty |
| `sources` | Ids of the sources in `data/sources.yaml` |

## districts

Districts. 64 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `bbs_code` | Code of the Bangladesh Bureau of Statistics, for joining with census data |
| `iso_code` | ISO 3166-2 code, for divisions and districts |
| `level` | `division`, `district`, `city_corporation`, `upazila` or `union` |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `aliases` | Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling` |
| `parent_id` | The place above it |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `area_sqkm` | Area in square kilometres |
| `website` | Official website |
| `valid_from` | The day it began, when known |
| `valid_to` | The day it ended, when known |
| `replaced_by` | What it became part of. A place is current when this and `valid_to` are empty |
| `sources` | Ids of the sources in `data/sources.yaml` |

## upazilas

Upazilas. Areas inside city corporations are not upazilas. 497 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `bbs_code` | Code of the Bangladesh Bureau of Statistics, for joining with census data |
| `iso_code` | ISO 3166-2 code, for divisions and districts |
| `level` | `division`, `district`, `city_corporation`, `upazila` or `union` |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `aliases` | Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling` |
| `parent_id` | The place above it |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `area_sqkm` | Area in square kilometres |
| `website` | Official website |
| `valid_from` | The day it began, when known |
| `valid_to` | The day it ended, when known |
| `replaced_by` | What it became part of. A place is current when this and `valid_to` are empty |
| `sources` | Ids of the sources in `data/sources.yaml` |

## city_corporations

City corporations. 12 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `bbs_code` | Code of the Bangladesh Bureau of Statistics, for joining with census data |
| `iso_code` | ISO 3166-2 code, for divisions and districts |
| `level` | `division`, `district`, `city_corporation`, `upazila` or `union` |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `aliases` | Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling` |
| `parent_id` | The place above it |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `area_sqkm` | Area in square kilometres |
| `website` | Official website |
| `valid_from` | The day it began, when known |
| `valid_to` | The day it ended, when known |
| `replaced_by` | What it became part of. A place is current when this and `valid_to` are empty |
| `sources` | Ids of the sources in `data/sources.yaml` |

## unions

Unions, with those that a city corporation has taken over. 4,524 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `bbs_code` | Code of the Bangladesh Bureau of Statistics, for joining with census data |
| `iso_code` | ISO 3166-2 code, for divisions and districts |
| `level` | `division`, `district`, `city_corporation`, `upazila` or `union` |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `aliases` | Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling` |
| `parent_id` | The place above it |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `area_sqkm` | Area in square kilometres |
| `website` | Official website |
| `valid_from` | The day it began, when known |
| `valid_to` | The day it ended, when known |
| `replaced_by` | What it became part of. A place is current when this and `valid_to` are empty |
| `sources` | Ids of the sources in `data/sources.yaml` |

## metro_thanas

Postal thanas inside city corporations. 22 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `name_en` | English name |
| `city_corporation_id` | The city corporation it is in |
| `district_id` | The district it is in |
| `postcodes` | Its postcodes |
| `sources` | Ids of the sources in `data/sources.yaml` |

## post_offices

Post offices with their postcodes. 1,349 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `postcode` | Four digits |
| `name_en` | English name |
| `thana` | Postal thana. This is a postal area and not always an upazila |
| `district_id` | The district it is in |
| `upazila_id` | The upazila it is in |
| `city_corporation_id` | The city corporation it is in |
| `link_method` | How the upazila was found: `thana_name`, `metro_thana`, `coordinates`, `district` (only the district is known) or `manual` |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `sources` | Ids of the sources in `data/sources.yaml` |

## holidays

Holidays, one record for each day, with moved and cancelled ones. 510 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `date` | The day |
| `key` | Name for programs, the same every year |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `category` | `general`, `executive_order`, `optional`, `bank` or `special` |
| `community` | For optional holidays, whose holiday it is |
| `regions` | Districts, when it is only a holiday there |
| `closes` | What is closed: `government`, `bank`, both, or nothing for optional holidays |
| `lunar` | Whether the date depends on the moon |
| `status` | For holidays `scheduled` (can still move), `confirmed`, `changed` or `cancelled`. Elsewhere whether it is in use |
| `scheduled_date` | The first date, when it was moved |
| `verified` | False when only news reports say so |
| `documents` | Ids of the notices in `data/calendar/documents.yaml` |

## working_days

Weekend days on which offices were told to open. 4 records.

| Field | |
| --- | --- |
| `date` | The day |
| `opens` | Which offices opened |
| `documents` | Ids of the notices in `data/calendar/documents.yaml` |

## banks

Scheduled banks on Bangladesh Bank's list. 63 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `short_name` | Short name |
| `type` | Kind |
| `website` | Official website |
| `status` | For holidays `scheduled` (can still move), `confirmed`, `changed` or `cancelled`. Elsewhere whether it is in use |
| `note` | What else to know |
| `sources` | Ids of the sources in `data/sources.yaml` |

## mobile_prefixes

Mobile prefixes. 10 records.

| Field | |
| --- | --- |
| `prefix` | The first three digits of the number |
| `operator` | The operator that the prefix was given to |
| `brand` | Its brand |
| `status` | For holidays `scheduled` (can still move), `confirmed`, `changed` or `cancelled`. Elsewhere whether it is in use |
| `note` | What else to know |
| `sources` | Ids of the sources in `data/sources.yaml` |

## area_codes

Landline area codes, private operators and IP telephony codes. 112 records.

| Field | |
| --- | --- |
| `code` | The code with its leading 0 |
| `type` | Kind |
| `name` | The area or the operator |
| `district_ids` | The districts it covers, when known |
| `upazila_id` | The upazila it is in |
| `status` | For holidays `scheduled` (can still move), `confirmed`, `changed` or `cancelled`. Elsewhere whether it is in use |
| `sources` | Ids of the sources in `data/sources.yaml` |

## population

People counted in the 2022 census in each division, district, upazila and city corporation. In most districts the people of a city corporation are also in the figures of its upazilas, so do not add the two. 579 records.

| Field | |
| --- | --- |
| `place_id` | The place that was counted |
| `population` | People counted, before the correction that the census made later for people who were missed |
| `male` | Known for divisions and districts only |
| `female` | Known for divisions and districts only |
| `hijra` | Known for divisions and districts only |
| `census_year` | The year of the census |
| `sources` | Ids of the sources in `data/sources.yaml` |

## universities

Universities on the lists of the University Grants Commission. 175 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `type` | Kind |
| `district_id` | The district it is in |
| `established` | The year it began, on the list of the commission |
| `website` | Official website |
| `sources` | Ids of the sources in `data/sources.yaml` |

## railway_stations

Railway stations and stations of the Dhaka Metro Rail that are in use. 510 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `type` | Kind |
| `district_id` | The district it is in |
| `upazila_id` | The upazila it is in |
| `city_corporation_id` | The city corporation it is in |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `sources` | Ids of the sources in `data/sources.yaml` |

## airports

Airports with an ICAO code. 15 records.

| Field | |
| --- | --- |
| `id` | Never changes and is never used again for something else |
| `iata` | IATA code, when it has one |
| `icao` | ICAO code |
| `name_en` | English name |
| `name_bn` | Bangla name |
| `scheduled_service` | Whether airlines fly there on a schedule |
| `district_id` | The district it is in |
| `upazila_id` | The upazila it is in |
| `city_corporation_id` | The city corporation it is in |
| `lat` | Latitude of the centre point |
| `lon` | Longitude of the centre point |
| `sources` | Ids of the sources in `data/sources.yaml` |

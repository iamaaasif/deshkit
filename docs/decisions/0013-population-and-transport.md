# 0013: Population, universities, railway stations and airports

2026-12-24 · accepted

**Context.** Deshkit's places had names and codes but no numbers, and apps also ask for universities, stations and airports. The
owner asked for these four before 1.0.

**Decision.**

- **Population** is the number of people counted in the 2022 census, for divisions, districts, upazilas and city corporations.
  Divisions and districts also have male, female and hijra. There are no figures for unions, and none is guessed.
- The census report itself is not a source of the data. It says that it may not be copied for commercial use, and Deshkit's data
  may be. Districts come from the dataset that the United Nations published in the public domain, upazilas and cities from
  Wikidata (CC0). The report was only read to check them.
- **Universities** are those on the three lists of the University Grants Commission (UGC), without those that it says are closed.
  The district is the one in the address on the list. Names of people and their phone numbers on these lists are not stored.
- **Railway stations** are those that Wikidata says are in use, with a point. The upazila and the district follow from the point.
- **Airports** are those in OurAirports with an ICAO code. Heliports are left out.

**Alternatives.** The file `cod-ps-bgd` of the United Nations has a population for every upazila, but it is a projection of the US
Census Bureau from 2015 and not a count. OpenStreetMap knows more stations, but its licence would then hold for all of Deshkit's
data. Lists of hospitals and schools have no licence that allows passing them on.

**Evidence.**

| Checked | With | Result |
| --- | --- | --- |
| 64 districts: total, male, female, hijra | table P02 of the census report | no difference |
| 495 upazilas | table P35 of the report | 478 within the number of hijra, which that table leaves out; the others have a city inside, or many hijra |
| Upazilas and separate cities added up | their district | 62 of 64 exact; Cumilla is 39 people short and Narayanganj 128 |
| Points of 91 stations | GeoNames | 88 within 3 km |

`deshkit-pipeline check` adds the figures up each time, from the sexes to the country.

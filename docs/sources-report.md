# Sources report

Checked on 2026-12-22, and population, universities and transport on 2026-12-24. `data/sources.yaml` lists every source with its
licence; `sources/<id>/<date>/manifest.json` records what was downloaded, from where, and its checksum.

## What was used

| Source | Licence | Used for |
| --- | --- | --- |
| COD-AB (Bangladesh Bureau of Statistics, via OCHA) | CC BY-IGO 3.0 | Codes, English names, areas, centre points, boundaries |
| nuhil/bangladesh-geocode | MIT | Bangla names, websites, the union list, post office links |
| GeoNames | CC BY 4.0 | Post offices, postcodes, coordinates |
| Unicode CLDR 49 | Unicode 3.0 | ISO codes, weekday and currency names |
| Holiday gazettes, 2020 to 2027 | none stated, facts only | Government holidays |
| Bangladesh Bank | none stated, facts only | Bank holidays, the list of 63 scheduled banks |
| Wikipedia (fixed revisions) | facts only | Phone prefixes and area codes, Bangla names of banks, seasons |
| News reports | facts only | Three holidays of July 2024, two cancelled days of August 2024, the merger of five banks |
| [2022 census](https://data.humdata.org/dataset/populationa-and-housing-census-dataset) (Bureau of Statistics, via the United Nations in Bangladesh) | public domain | Population of divisions and districts |
| [Wikidata](https://www.wikidata.org) | CC0 1.0 | Railway stations, population of upazilas and cities, Bangla names of universities and airports |
| [OurAirports](https://ourairports.com/data/) | public domain | Airports |
| [University Grants Commission](http://www.ugc-universities.gov.bd) | none stated, facts only | Universities |
| [Bogura University Act, 2026](https://bdlaws.minlaw.gov.bd/act-1732.html) | none stated, facts only | Bangla name of the University of Bogura |

nuhil's latitude and longitude for districts come from Google Maps. Deshkit does not read them.

## What could not be reached

| Site | What happened | Effect |
| --- | --- | --- |
| BTRC (telecom regulator) | Its certificate does not validate | Phone prefixes rest on Wikipedia. Fixed-line and IP telephony operators are marked `unconfirmed` |
| Bangladesh Post Office | Its certificate does not validate | Postcodes rest on GeoNames and nuhil, which agree on all 1,349 |
| Election Commission | Refuses automated visits | The NID format rests on a news report. The birth year in a 17-digit NID is not confirmed |
| Education boards' results site | Asks for a human check | Board codes are left out of 1.0 |

## What is missing or uncertain

- **July 2024.** No official order for the general holiday of 21 to 23 July 2024 was found. It rests on a news report, is
  marked `verified: false`, and is recorded as closing government offices only. Whether banks were closed is unknown.
- **6 and 7 August 2024.** Declared and then withdrawn. The withdrawal is known only from news, so both days are
  `cancelled` and `verified: false`.
- **Five unions** are in the 2022 census but in no openly licensed source: Bakai Uttar (Lalmai), Sindukchhari (Guimara),
  Brahmandora (Shayestaganj), Bhawal Gar and Pirujali (Gazipur Sadar). Only 13 upazilas were compared with the census, so
  others may be missing too.
- **134 unions** have no BBS code or centre point in any source.
- **Upazilas of 2026.** The government approved five new ones on
  [7 May 2026](https://www.ittefaq.com.bd/787760) and three on [1 July 2026](https://www.banglatribune.com/national/954826).
  Two of them, Ruhia and Bhulli (Thakurgaon), are in the data, without a code, area or boundary. Six are missing: Mokamtala
  (Bogura), Matamuhuri (Cox's Bazar), Chandraganj (Lakshmipur), Fatikchhari Uttar (Chattogram), Bangra (Cumilla) and Dakshin
  Gafargaon (Mymensingh). No gazette was found that says which unions belong to them. Until then their areas are under the upazila
  they were split from.
- **Barguna** has no landline area code in the source.
- **Chaitra Sankranti as an optional holiday** does not count in Bandarban, Khagrachhari and Rangamati, which have it as a general
  holiday. The data has no way to leave districts out, so both rows appear there.
- **Bogura City Corporation** has been reported as the 13th. No source has its code or boundary, so it is not in the data.
- **15 unions** taken over by the Gazipur, Rangpur and Mymensingh city corporations have no end date.
- **Post offices.** 132 of 1,349 are linked to an upazila or a city only by their point (`link_method` is `coordinates`). About 7 in 10 of
  such links are right. For 84 only the district is known (decision 0012).
- **Bangla names** come from nuhil, and those of holidays and banks were typed from the gazettes and Wikipedia. A native
  reader has not checked them yet.

## Population, universities and transport

[Decision 0013](decisions/0013-population-and-transport.md) says why these sources were chosen and how they were checked.

- **Population is the number of people counted.** The census later estimated how many it had missed. That higher number is not here.
- **City corporations and upazilas overlap.** In most districts the people of a city are also in the figures of the upazilas around
  it. Only in Chattogram, Dhaka, Khulna and Rajshahi is the city apart. So do not add cities to upazilas.
- **Cumilla and Narayanganj:** their upazilas add up to 39 and 128 people fewer than the district.
- **Ruhia and Bhulli** are newer than the census and have no figure. Their people are in the figure of Thakurgaon Sadar.
- **One sheet of the United Nations' file is wrong.** The merged sheet, and those by kind of dwelling, give Cumilla, Cox's Bazar,
  Joypurhat, Naogaon, Natore and Chapainawabganj the numbers of another district. Deshkit reads the sheet by sex, which agrees with
  the printed report.
- **Universities left out:** University of Skill Enrichment and Technology (closed on 29 September 2026), America Bangladesh
  University (closed in 2006), IBAIS (no approved address), The University of Comilla (no leave to start again), Queens University
  (its time to start ran out) and South Asian University (in New Delhi).
- **Two universities without a district,** because the list has no address: Rupayan A.K.M Shamsuzzoha University and Microland
  University of Science and Technology.
- **22 universities without a website.** The list has none for 13, and the addresses of nine others do not exist, such as the one of
  the National University.
- **Railway stations** are those that Wikidata marks as in use. It marks 66 as closed, and others as still being built, such as Ramu
  and Dulahazra on the line to Cox's Bazar and the stations of the line to Mongla. Some of these may be open by now. 35 stations had
  only a Bangla name there, and their English name was written by hand.
- **Airports** have the English names that OurAirports and the Civil Aviation Authority still use, such as Jessore and Barisal.

## Misprints in official documents

- The 2024 gazette prints 9 Poush 1431 for both 24 and 26 December. The second should be 11 Poush.
- The 2026 gazette prints the Bangla year 1432 for 24 and 26 December. It should be 1433.

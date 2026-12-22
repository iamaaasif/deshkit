# First issues

Drafts for issues with the label `good first issue`. They are kept here until the repository is public, and then opened one by one.

## 1. Area codes: which district does each belong to?

*Labels: data*

`data/telecom/area_codes.csv` has codes whose `district_ids` is empty. Find the official list, and fill in the ones it settles.

**Done when:** Every row you change has a source; `deshkit-pipeline check` passes.

## 2. Find the five missing unions

*Labels: data*

Bakai Uttar (Lalmai), Sindukchhari (Guimara), Brahmandora (Shayestaganj), Bhawal Gar and Pirujali (Gazipur Sadar) are in the 2022 census but not in our sources. Find an official page for each with its Bangla name.

**Done when:** A link for each union. Adding them to the data can be a second step.

## 3. Compare the unions of one district with the census

*Labels: data*

Only 13 upazilas were compared so far. Take one district, compare our unions with the 2022 census, and list the differences.

**Done when:** A list with links. One district is enough; say which one you take.

## 4. When did 15 unions become part of a city?

*Labels: data*

Fifteen unions were taken over by the Gazipur, Rangpur and Mymensingh city corporations, but have no `valid_to`. Find the gazette for one of the cities.

**Done when:** The dates with a link to the gazette, as rows in `data/overrides.csv`.

## 5. Names of the upazilas in Bangla: read one division

*Labels: data, bangla*

Read the Bangla names of one division and compare them with the name on each upazila's own website.

**Done when:** A list of what is wrong, with links, or a comment that all are right.

## 6. More spellings for search

*Labels: data, good for a first pull request*

People write Jessore, Jashor, Jossore. Add spellings that people really use for the districts to `data/geo/aliases.csv`, with the kind `alternative` or `misspelling`.

**Done when:** `searchPlaces` finds the district first for each; cases in `conformance/vectors/geo.json`.

## 7. Short names of districts

*Labels: data*

`CTG` finds Chattogram. Which other short names are in common use, for example on number plates or with couriers?

**Done when:** Aliases of the kind `short`, each with a place where it is used.

## 8. Holidays of 2019

*Labels: data, holidays*

The data starts in 2020. Find the gazette and the bank circular of 2019, and follow "Next year's holidays" in the runbook for that year.

**Done when:** `verify-holidays` compares every date without a problem.

## 9. Official document for the holiday of 21 to 23 July 2024

*Labels: data, holidays*

It is known only from news reports and is marked `verified: false`. Were banks closed as well?

**Done when:** A link to the order or the circular.

## 10. An example for Vue

*Labels: docs, javascript*

Lists of division, district and upazila that depend on each other, in one Vue component, like the React example.

**Done when:** It is in `examples/`, and runs in the test there.

## 11. An example for Django

*Labels: docs, python*

A form field for a Bangladeshi phone number and one for the district, with messages in Bangla.

**Done when:** It is in `examples/`, and runs in the test there.

## 12. Translate one page of the documentation

*Labels: docs, bangla*

Everything except the README is only in English. Choose a page, such as the one about holidays.

**Done when:** The page in Bangla, read by a second person.

## 13. Shell completion for the command

*Labels: javascript, python*

`deshkit <Tab>` could offer the commands and their options in bash and zsh.

**Done when:** It works with both the npm and the Python command, from one file.

## 14. A port to Go

*Labels: new language*

The files in `conformance/` describe every function with its input and answer. Start with `calendar.json`, which needs no data.

**Done when:** One area passes all its cases. Further areas can follow.

## 15. A port to Rust or Dart

*Labels: new language*

The same as for Go. Dart would help Flutter apps, of which there are many in Bangladesh.

**Done when:** One area passes all its cases.

## 16. Say how far away the next holiday is

*Labels: javascript, python, php*

A function `nextHoliday(date, options)` that gives the next general holiday. Propose the exact behaviour in the issue first: which categories count, and what happens after the last year with data?

**Done when:** Cases in `conformance/vectors/holidays.json`, and the function in all three languages.

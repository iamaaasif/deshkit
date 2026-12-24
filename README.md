# Deshkit

Open reference data for Bangladesh, and small libraries that give the same answers in JavaScript, Python and PHP.

[বাংলা](README.bn.md) · [Documentation](docs/site/src/content/docs/index.md) · [Where the data comes from](docs/sources-report.md)

> **Not released yet.** Everything below is built and tested, but nothing is on npm, PyPI or Packagist.

Every app for Bangladesh builds the same things again: lists of districts and upazilas, postcodes, holidays, Bangla dates,
commas for lakh and crore, checks for phone numbers. Deshkit has them once. Each value names its source, and one set of tests
makes sure that all three languages agree.

| | |
| --- | --- |
| Places | 8 divisions, 64 districts, 497 upazilas ([six new ones](docs/sources-report.md#what-is-missing-or-uncertain) are still missing), 12 city corporations and 4,509 unions, with Bangla and English names, BBS and ISO codes, former names and boundaries |
| Post | 1,349 post offices with postcode, thana, district and upazila |
| Holidays | 2020 to 2027, from the government gazettes and Bangladesh Bank, and working days |
| Bangla calendar | Both directions, with the rules of 1987 and 2019 |
| Money and numbers | ৳12,34,567.50, words for cheques, Bangla digits |
| Checks | The form of phone numbers, NID, birth registration, e-TIN, BIN and postcodes |
| Population | The 2022 census for every division, district and city corporation, and for all upazilas but the two newest |
| Education and transport | 175 universities, 510 railway and metro stations, 15 airports |
| Also | 63 banks, mobile prefixes, area codes |

It works offline. The libraries have no dependencies, need no key and send nothing anywhere.

## Use it

**JavaScript and TypeScript**, Node.js 22 or later, Bun, Deno and browsers: `npm install deshkit`

```js
import * as deshkit from 'deshkit';

console.log(deshkit.searchPlaces('Comilla')[0].place.nameEn); // Cumilla
console.log(deshkit.lookupPostcode('1207').postOffices[0].thana); // Mohammadpur
console.log(deshkit.formatMoney(1234567.5)); // ৳12,34,567.50
console.log(deshkit.formatBanglaDate('2026-04-14')); // ১ বৈশাখ ১৪৩৩
console.log(deshkit.isWorkingDay('2026-12-16')); // false
console.log(deshkit.parsePhone('01700-000000').e164); // +8801700000000
```

**Python**, 3.11 or later: `pip install deshkit`

```python
import deshkit

print(deshkit.search_places("Comilla")[0].place.name_en)  # Cumilla
print(deshkit.lookup_postcode("1207").post_offices[0].thana)  # Mohammadpur
print(deshkit.format_money(1234567.5))  # ৳12,34,567.50
print(deshkit.format_bangla_date("2026-04-14"))  # ১ বৈশাখ ১৪৩৩
print(deshkit.is_working_day("2026-12-16"))  # False
print(deshkit.parse_phone("01700-000000").e164)  # +8801700000000
```

**PHP**, 8.2 or later: `composer require deshkit/deshkit`

```php
use Deshkit\Deshkit;

echo Deshkit::searchPlaces('Comilla')[0]->place->nameEn; // Cumilla
echo Deshkit::lookupPostcode('1207')->postOffices[0]->thana; // Mohammadpur
echo Deshkit::formatMoney(1234567.5); // ৳12,34,567.50
echo Deshkit::formatBanglaDate('2026-04-14'); // ১ বৈশাখ ১৪৩৩
echo var_export(Deshkit::isWorkingDay('2026-12-16'), true); // false
echo Deshkit::parsePhone('01700-000000')->e164; // +8801700000000
```

**Laravel** 12 and 13: `composer require deshkit/laravel` adds validation rules, Blade directives, a migration and a seeder.
See [its page](packages/laravel/README.md).

**Command line**, with the npm or the Python package:

```console
$ deshkit postcode 1207
1207  Mohammadpur Housing, Mohammadpur  (Dhaka North City Corporation, Dhaka)
$ deshkit money 1234567.5 --style words
Taka Twelve Lakh Thirty-Four Thousand Five Hundred Sixty-Seven and Fifty Poisha Only
```

**AI assistants** that speak MCP, such as Claude, ChatGPT, Cursor and VS Code:

```json
{
  "mcpServers": {
    "deshkit": { "command": "npx", "args": ["-y", "@deshkit/mcp"] }
  }
}
```

More in [the MCP page](packages/mcp/README.md).

**Everything else** can use the files (JSON, CSV, SQLite, GeoJSON, TopoJSON), the static API, or
[the server](api/server/README.md).

## Good to know

- **A check is only a check of the form.** `validateNid` says that a number looks like an NID. It cannot say that the NID exists
  or whose it is, and Deshkit never asks a government system.
- **The moon decides some holidays.** Until it is sighted they have the status `scheduled` and can move by a day. Show that to
  your users.
- **People can keep a mobile number** when they change operator, so a prefix tells only the first operator.
- **What is missing** is listed in [the sources report](docs/sources-report.md): five unions, codes for 134 unions, and more.

## Where the data comes from

Codes, English names and boundaries: Bangladesh Bureau of Statistics, via OCHA. Bangla names and unions:
[nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode). Post offices: GeoNames. Holidays: the gazettes of the
Ministry of Public Administration and the circulars of Bangladesh Bank. Population: the 2022 census, via the United Nations and
Wikidata. Universities: the University Grants Commission. Stations: Wikidata. Airports: OurAirports. The full list, with licences
and the day we last looked, is in [`data/sources.yaml`](data/sources.yaml).

A workflow looks at the sources every month and a person reviews each difference. [The runbook](RUNBOOK.md) says how, and how a
holiday moves when the moon is sighted.

## Licences

The code is [MIT](LICENSE). The data is [CC BY 4.0](LICENSE-DATA): use it for anything, and show the text that `attribution()`
returns, for example on an "about" page. To cite Deshkit, see [`CITATION.cff`](CITATION.cff).

Deshkit is an independent project. It is not part of the government of Bangladesh.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [How decisions are made](GOVERNANCE.md)

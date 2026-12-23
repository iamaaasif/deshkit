# deshkit

Bangladesh reference data and helpers for JavaScript and TypeScript: places, postcodes, holidays, the Bangla calendar, taka, and
the form of phone numbers and IDs. Offline, without dependencies.

```sh
npm install deshkit
```

```js
import * as deshkit from 'deshkit';

console.log(deshkit.searchPlaces('Comilla')[0].place.nameEn); // Cumilla
console.log(deshkit.lookupPostcode('1207').postOffices[0].thana); // Mohammadpur
console.log(deshkit.formatMoney(1234567.5)); // ৳12,34,567.50
console.log(deshkit.formatBanglaDate('2026-04-14')); // ১ বৈশাখ ১৪৩৩
console.log(deshkit.isWorkingDay('2026-12-16')); // false
console.log(deshkit.parsePhone('01700-000000').e164); // +8801700000000
```

Smaller parts, for browsers: `deshkit/calendar`, `deshkit/geo` (without unions), `deshkit/geo/full`, `deshkit/holidays`,
`deshkit/numbers`, `deshkit/phone`, `deshkit/postal`, `deshkit/text` and `deshkit/validate`. A bundler keeps only what you use:
`formatMoney` alone is about 2 kB.

```js
import { children, getPlace } from 'deshkit/geo';

const dhaka = getPlace('BD-13');
console.log(dhaka.nameBn); // ঢাকা
console.log(children(dhaka.id, { level: 'upazila' }).map((p) => p.nameEn)); // [ 'Dhamrai', 'Dohar', 'Keraniganj', 'Nawabganj', 'Savar' ]
```

Mistakes throw a `DeshkitError` with a `kind`, such as `not_found` or `year_not_covered`. The checks (`parsePhone`,
`validateNid` and the others) never throw: they return `valid` and a `reason`. They check only the form of a number, not whether
it exists.

A date is a calendar day without a time zone. For today in Bangladesh on a server that runs on another time, give
`toLocaleDateString('sv', { timeZone: 'Asia/Dhaka' })`.

The package also has the `deshkit` command: `npx deshkit --help`. Map boundaries are in `@deshkit/boundaries`.

Code: MIT. Data: CC BY 4.0, so show the text of `attribution()` somewhere.

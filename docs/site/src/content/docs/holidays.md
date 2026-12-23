---
title: Holidays and working days
description: Government and bank holidays, and what depends on the moon
---

The data has the holidays of 2020 to 2027. Government holidays come from the yearly gazette, and bank holidays from Bangladesh
Bank. Later changes come from the notice that made them.

```js
import { addWorkingDays, holidays, isWorkingDay } from 'deshkit';

console.log(isWorkingDay('2026-12-16')); // false
console.log(addWorkingDays('2026-12-15', 3)); // 2026-12-21
console.log(isWorkingDay('2027-12-30', { kind: 'bank' })); // true

const bankOnly = holidays(2027, { category: 'bank' });
console.log(bankOnly.map((h) => h.date).join(', ')); // 2027-07-01, 2027-12-31
```

The weekend is Friday and Saturday. To ask about today, use [the day in Dhaka](../calendar/#today), not the server's.

## Categories

| `category` | Who is closed |
| --- | --- |
| `general` | Government offices and banks |
| `executive_order` | Government offices and banks |
| `optional` | Nobody. A member of that community may take the day as leave |
| `bank` | Banks |
| `special` | What `closes` says |

Three districts, Bandarban, Khagrachhari and Rangamati, have a general holiday of their own. It has their ids in `regions`. Give
`regionId` to include it in the count of working days.

## The moon

The gazette gives Eid and other lunar holidays before anyone has seen the moon. Look at two fields:

- `lunar`: the date depends on the moon.
- `status`: `scheduled` can still move, `confirmed` is final, `changed` was moved from `scheduledDate`, and `cancelled` does not count.

```js
import { holidays } from 'deshkit';

const eid = holidays(2027).find((h) => h.key === 'eid_ul_fitr');
console.log(eid.date, eid.lunar, eid.status); // 2027-03-10 true scheduled
```

Show "depends on the moon" next to such a date, and keep the package up to date: a new version comes when a date is settled.

## Years without data

A year that is not covered gives an error of the kind `year_not_covered`. It never looks like a year without holidays. The next year
usually appears in November, after the gazette.

Private companies choose their own holidays, so ask before you use this for them.

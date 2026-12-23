---
title: Bangla calendar
description: How dates are converted, and why Bangladesh and India differ
---

```js
import { formatBanglaDate, fromBanglaDate, toBanglaDate } from 'deshkit';

console.log(formatBanglaDate('2026-04-14')); // ১ বৈশাখ ১৪৩৩
console.log(formatBanglaDate('2026-12-16', { lang: 'en', weekday: true })); // Wednesday, 1 Poush 1433
console.log(fromBanglaDate(1433, 1, 25)); // 2026-05-08
console.log(toBanglaDate('2026-12-16').era); // bd-2019
```

This is the calendar of Bangladesh. In it, 1 Boishakh is always 14 April. India uses another form of the calendar, in which many
dates are a day later. Deshkit does not have that one.

## Today

A date is a day in the calendar, without a time zone. If you give a `Date`, `datetime` or `DateTime`, its own day is used. A server
often runs on UTC, where it is still yesterday until 6 in the morning in Bangladesh. So ask for the day in Dhaka:

```js
import { formatBanglaDate, isHoliday } from 'deshkit';

const now = new Date('2026-12-15T20:00:00Z'); // new Date() in your code
const today = now.toLocaleDateString('sv', { timeZone: 'Asia/Dhaka' });
console.log(today, isHoliday(today)); // 2026-12-16 true
console.log(formatBanglaDate(today)); // ১ পৌষ ১৪৩৩
```

- **Python**: `datetime.now(ZoneInfo("Asia/Dhaka"))`
- **PHP**: `new DateTimeImmutable('now', new DateTimeZone('Asia/Dhaka'))`
- **Laravel**: `now('Asia/Dhaka')`

## Two sets of rules

Bangladesh changed the lengths of the months in 1987 and again in 2019. The Bangla year decides which rules a date follows, and
`era` says which ones were used.

| Bangla year | Lengths of the months | `era` | `exact` |
| --- | --- | --- | --- |
| 1426 and later | 31 days for the first six, 30 for the rest, Falgun 29 or 30 | `bd-2019` | true |
| 1394 to 1425 | 31 days for the first five, 30 for the rest, Falgun 30 or 31 | `bd-1987` | true |
| before 1394 | the rules of 2019 | `proleptic` | false |

Falgun has its extra day when the Gregorian year around it is a leap year.

Before 1394 the calendar followed the sun, and no fixed rule gives every date. Those results are close, but a newspaper of that day
can differ by a day or two. For such a date `exact` is false.

The rules were compared with dates that Bangladesh Bank prints on its circulars, in Gregorian and Bangla, from 2015 to 2026.

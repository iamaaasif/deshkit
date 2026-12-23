---
title: Get started
description: Install Deshkit and make the first call in each language
---

## JavaScript and TypeScript

Node.js 22 or later, Bun, Deno, and current browsers: `npm install deshkit`

```js
import { lookupPostcode, searchPlaces } from 'deshkit';

const [first] = searchPlaces('Comilla');
console.log(first.place.nameEn, first.place.nameBn, first.match); // Cumilla কুমিল্লা alias

const { postOffices } = lookupPostcode('১২০৭');
console.log(postOffices[0].thana); // Mohammadpur
```

`require('deshkit')` works too. In a browser, import only the part you need, such as `deshkit/numbers` or `deshkit/calendar`. The
part `deshkit/geo` has everything except unions, and `deshkit/geo/full` has unions as well.

## Python

Python 3.11 or later: `pip install deshkit`

```python
import deshkit

first = deshkit.search_places("Comilla")[0]
print(first.place.name_en, first.place.name_bn, first.match)  # Cumilla কুমিল্লা alias

office = deshkit.lookup_postcode("১২০৭").post_offices[0]
print(office.thana)  # Mohammadpur
```

`pip install "deshkit[pandas]"` adds data frames, and `"deshkit[geo]"` finds the upazila at a point with shapely.

## PHP

PHP 8.2 or later: `composer require deshkit/deshkit`

```php
use Deshkit\Deshkit;

$first = Deshkit::searchPlaces('Comilla')[0];
echo $first->place->nameEn; // Cumilla
echo Deshkit::lookupPostcode('১২০৭')->postOffices[0]->thana; // Mohammadpur
```

For Laravel there is [a package of its own](../guides/laravel/).

## Command line

The npm and the Python package both have the command `deshkit`. Every command takes `--json`.

```console
$ deshkit search ctg --limit 1
dv-20        division         Chattogram · চট্টগ্রাম
$ deshkit date 2026-04-14
Gregorian  2026-04-14
Bangla     মঙ্গলবার, ১ বৈশাখ ১৪৩৩
...
```

## Longer examples

The folder [`examples`](https://github.com/iamaaasif/deshkit/tree/main/examples) has an address form for React, Laravel and WooCommerce,
delivery dates, and a join with pandas.

## A whole table

`deshkit export districts --format csv --out districts.csv` writes a whole table to a file.

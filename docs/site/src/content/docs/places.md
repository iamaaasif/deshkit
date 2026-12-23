---
title: Places
description: Divisions, districts, upazilas, city corporations, unions and postcodes
---

Bangladesh has divisions, districts in them, and upazilas in those. Upazilas have unions. City corporations stand beside the
upazilas of their district. The data has all of these with their names in Bangla and English.

```js
import { children, getPlace, listPlaces, parents } from 'deshkit';

console.log(listPlaces('division').length, listPlaces('district').length); // 8 64

const savar = getPlace('up-30260072');
console.log(savar.nameBn, parents(savar.id).map((p) => p.nameEn).join(', ')); // সাভার Dhaka, Dhaka
console.log(children('ds-3026').map((p) => p.nameEn).join(', ')); // Dhamrai, Dohar, Keraniganj, Nawabganj, Savar, Dhaka South City Corporation, Dhaka North City Corporation
```

## Three kinds of codes

- **Deshkit id**, such as `ds-2019`. Store this one. It never changes, even when a place gets a new name or code.
- **BBS code**, such as `2019`, from the Bureau of Statistics. Use it to join census data. 134 unions and 2 new upazilas have none yet.
- **ISO 3166-2 code**, such as `BD-08`, for divisions and districts.

`getPlace` takes any of them.

## Search

`searchPlaces` knows former names (Comilla), short names (ctg), Bangla and small mistakes. `match` says how sure it is: `exact`,
`alias`, `prefix` or `fuzzy`. Ask the user when it is `fuzzy`.

```js
import { searchPlaces } from 'deshkit';

const [best] = searchPlaces('Narayongonj');
console.log(best.place.nameEn, best.match); // Narayanganj fuzzy
```

## Places that end

A union that a city takes over keeps its record, with `replacedBy`. Lists leave it out. Look for it by id, or use
`listPlaces('union', { includeFormer: true })`.

## A point on the map

`nearestPlace` gives the place whose centre is nearest. Close to a border that can be the neighbour. For the place that a point is
really in, use [the boundaries](../guides/boundaries/).

## Postcodes

A postcode belongs to a post office. The `thana` of a post office is a postal area: it often has the name of an upazila, but not
always the same borders. So suggest a postcode to a user, and let them type another one.

```js
import { searchPostOffices } from 'deshkit';

console.log(searchPostOffices('Banani')[0].postOffice.postcode); // 1213
```

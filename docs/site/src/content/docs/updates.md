---
title: How the data stays right
description: Sources, updates, corrections and versions
---

## Where it comes from

Each record names its sources. The list with licences is in
[`data/sources.yaml`](https://github.com/iamaaasif/deshkit/blob/main/data/sources.yaml), and
[the sources report](https://github.com/iamaaasif/deshkit/blob/main/docs/sources-report.md) says what is missing or uncertain.

Some things are left out on purpose: anything from Google Maps, SWIFT or OpenStreetMap, and sites that do not allow it.

## Updates

- **Every month** a workflow downloads the sources and shows a person what is different. Nothing changes by itself.
- **Before each lunar holiday** a reminder asks for the announcement of the moon sighting committee.
- **In November** the holidays of the next year are entered from the gazette.
- **A record is never deleted.** When a source loses a place, it stays until an official document says that it ended.

## Versions

The data has a version of its own, such as `2026.12.0`: year, month and a number. Your package tells you which one it has.

```js
import { DATA_LICENSE, DATA_VERSION } from 'deshkit';

console.log(DATA_VERSION, DATA_LICENSE); // 2026.12.0 CC-BY-4.0
```

New data comes as a minor version of the packages, so `npm update`, `pip install -U` and `composer update` bring new holidays. Every
data release has a file `diff.json` that lists each change.

## Something is wrong?

Please [open a data correction](https://github.com/iamaaasif/deshkit/issues/new/choose) with a link to an official source, in Bangla or
English. Do not write anyone's real phone number or NID there.

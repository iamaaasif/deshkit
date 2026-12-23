---
title: "Map boundaries"
description: "Draw maps, and find the upazila at a point"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

Map boundaries of Bangladesh's divisions, districts, upazilas and city corporations, and the upazila a point is in.

```sh
npm install @deshkit/boundaries deshkit
```

```js
import { geojson, placeAt } from '@deshkit/boundaries';
import { getPlace } from 'deshkit';

console.log(getPlace(placeAt(21.4272, 92.0058)).nameBn); // কক্সবাজার সদর
console.log(geojson('districts', 'small').features.length); // 64
```

There are two sizes, `small` for overviews and `medium` for closer maps. `topology(level, detail)` gives TopoJSON, and the files
are also at `@deshkit/boundaries/data/`. The lines are simplified and right to about 300 metres. Do not use them to settle where
a border is. Outer rings run clockwise, as D3 needs them; RFC 7946 asks for the other way, but map software reads both.

Code: MIT. Data: CC BY 4.0, from the Bangladesh Bureau of Statistics via OCHA. See `ATTRIBUTION.md`.

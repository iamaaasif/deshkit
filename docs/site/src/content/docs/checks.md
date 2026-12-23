---
title: Checks
description: The form of phone numbers, NID, birth registration, e-TIN, BIN and postcodes
---

A check looks at the form of a number. **It cannot say whether the number exists or whose it is.** Never use it to decide who someone
is, or whether a document is real. Deshkit sends nothing anywhere, and there is no open government service that it could ask.

```js
import { formatPhone, parsePhone, validateNid } from 'deshkit';

const phone = parsePhone('০১৭০০-০০০০০০');
console.log(phone.valid, phone.type, phone.e164); // true mobile +8801700000000
console.log(formatPhone('01700000000', { style: 'international' })); // +880 1700-000000

const nid = validateNid('123 456');
console.log(nid.valid, nid.reason); // false length
```

| Check | Form |
| --- | --- |
| `parsePhone` | Mobile, landline and IP telephony numbers, with or without +880 |
| `validateNid` | 10 digits (smart card), or 13 or 17 digits (older cards) |
| `validateBirthRegistration` | 17 digits that begin with the birth year |
| `validateEtin` | 12 digits |
| `validateBin` | 13 digits, written `NNNNNNNNN-NNNN` |
| `validatePostcode` | 4 digits, and a post office has it |

All of them accept Bangla digits, and never throw an error for a text. All but `validatePostcode` also accept spaces and dashes. The
clean form comes back in `normalized`, or for `parsePhone` in `e164`.

## What to store and show

- **Store** the clean form: `e164` for phones, `normalized` for the others.
- **The operator** in `originalOperator` is the one that the prefix was first given to. People can keep their number when they change
  operator, so do not use it to send money or choose a price.
- **An NID is personal data.** Ask for it only when a law requires it, and do not write it to logs.

Bank routing numbers are not included, because no official source allows it.

---
title: Money and numbers
description: Lakh and crore commas, words for cheques, and Bangla digits
---

```js
import { amountToWords, formatMoney, formatNumber, numberToWords, parseNumber } from 'deshkit';

console.log(formatMoney(1234567.5)); // ৳12,34,567.50
console.log(formatMoney(1234567.5, { digits: 'bangla' })); // ৳১২,৩৪,৫৬৭.৫০
console.log(formatMoney(1234567.5, { style: 'tk' })); // Tk 12,34,567.50
console.log(formatNumber(1234567, { system: 'international' })); // 1,234,567
console.log(numberToWords(12345678)); // One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight
console.log(amountToWords(1250.5)); // Taka One Thousand Two Hundred Fifty and Fifty Poisha Only
console.log(amountToWords(1250.5, { lang: 'bn' })); // এক হাজার দুইশত পঞ্চাশ টাকা পঞ্চাশ পয়সা মাত্র
console.log(parseNumber('১২,৩৪,৫৬৭.৫')); // 1234567.5
```

## Exact amounts

Numbers in JavaScript and floats in Python and PHP hold about 15 digits. For larger amounts, or to be sure of every poisha, give the
amount as text: `formatMoney('12345678901234567.89')`. Python also takes `Decimal`.

`parseNumber` gives such a number back, so it has the same limit. It refuses a number above 9,007,199,254,740,991, and rounds a
fraction to the nearest one that can be held.

Amounts are rounded to two decimals, and a half goes up.

## Digits

`toBanglaDigits` and `toLatinDigits` change only the digits and leave the rest alone. Use `toLatinDigits` on what people type:
many write ০১৭ and not 017. The functions of Deshkit already accept both.

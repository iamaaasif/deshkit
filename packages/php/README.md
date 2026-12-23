# deshkit/deshkit

Bangladesh reference data and helpers for PHP: places, postcodes, holidays, the Bangla calendar, taka, and the form of phone
numbers and IDs. Offline, without dependencies. For Laravel, see `deshkit/laravel`.

```sh
composer require deshkit/deshkit
```

```php
use Deshkit\Deshkit;

echo Deshkit::searchPlaces('Comilla')[0]->place->nameEn; // Cumilla
echo Deshkit::lookupPostcode('1207')->postOffices[0]->thana; // Mohammadpur
echo Deshkit::formatMoney(1234567.5); // ৳12,34,567.50
echo Deshkit::formatBanglaDate('2026-04-14'); // ১ বৈশাখ ১৪৩৩
echo var_export(Deshkit::isWorkingDay('2026-12-16'), true); // false
echo Deshkit::parsePhone('01700-000000')->e164; // +8801700000000
```

Mistakes throw a `Deshkit\DeshkitException` with a `kind`, such as `not_found` or `year_not_covered`. The checks (`parsePhone`,
`validateNid` and the others) never throw: they return `valid` and a `reason`. They check only the form of a number, not whether
it exists.

A date is a calendar day without a time zone. For today in Bangladesh on a server that runs on another time, give
`new DateTimeImmutable('now', new DateTimeZone('Asia/Dhaka'))`.

Code: MIT. Data: CC BY 4.0, so show the text of `Deshkit::attribution()` somewhere.

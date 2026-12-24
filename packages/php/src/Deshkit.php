<?php

declare(strict_types=1);

namespace Deshkit;

/** Every function of the library in one place. */
final class Deshkit
{
    /** Version of the data, as year.month.patch. */
    public static function dataVersion(): string
    {
        return self::meta('data_version');
    }

    public static function dataLicense(): string
    {
        return self::meta('data_license');
    }

    /** The text to show when you pass the data on, as its sources' licences ask. */
    public static function attribution(): string
    {
        return self::meta('attribution');
    }

    /** Codes, time zone and weekend of Bangladesh. */
    public static function country(): Country
    {
        // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
        return new Country(...Data::camelKeys(Data::load('meta')['country']));
    }

    /** Codes and names of the taka. */
    public static function currency(): Currency
    {
        // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
        return new Currency(...Data::camelKeys(Data::load('meta')['currency']));
    }

    // Calendar

    public static function toBanglaDate(string|\DateTimeInterface $date): BanglaDate
    {
        return Calendar::toBanglaDate($date);
    }

    /** Convert a Bangla date to a Gregorian `YYYY-MM-DD` string. */
    public static function fromBanglaDate(int $year, int $month, int $day): string
    {
        return Calendar::fromBanglaDate($year, $month, $day);
    }

    /**
     * `১ পৌষ ১৪৩৩`, or `1 Poush 1433` in English. `$weekday` puts the day of the week in front.
     *
     * @param 'bn'|'en' $lang
     */
    public static function formatBanglaDate(
        string|\DateTimeInterface $date,
        string $lang = 'bn',
        bool $weekday = false,
    ): string {
        return Calendar::formatBanglaDate($date, $lang, $weekday);
    }

    /** The season of a Bangla month, 1 (Boishakh) to 12 (Chaitra). */
    public static function season(int $month): Season
    {
        return Calendar::season($month);
    }

    // Numbers and taka

    /**
     * `formatNumber(1234567.5)` is `12,34,567.5`.
     *
     * @param ?int                          $decimals 0 to 20, or null for as many as the number has
     * @param 'latin'|'bangla'              $digits
     * @param 'south_asian'|'international' $system
     * @param 'half_up'|'half_even'         $rounding what to do with an exact half: away from zero, or to the even digit
     */
    public static function formatNumber(
        int|float|string $value,
        ?int $decimals = null,
        string $digits = 'latin',
        string $system = 'south_asian',
        string $rounding = 'half_up',
    ): string {
        return Numbers::formatNumber($value, $decimals, $digits, $system, $rounding);
    }

    /**
     * `formatMoney(1234.5)` is `৳1,234.50`. The style `tk` gives `Tk 1,234.50` and `code` gives `BDT 1,234.50`.
     *
     * @param 'symbol'|'tk'|'code'          $style
     * @param 'latin'|'bangla'              $digits
     * @param 'south_asian'|'international' $system
     * @param 'half_up'|'half_even'         $rounding
     */
    public static function formatMoney(
        int|float|string $amount,
        string $style = 'symbol',
        int $decimals = 2,
        string $digits = 'latin',
        string $system = 'south_asian',
        string $rounding = 'half_up',
    ): string {
        return Numbers::formatMoney($amount, $style, $decimals, $digits, $system, $rounding);
    }

    /** Read a number written with Latin or Bangla digits, with or without commas. */
    public static function parseNumber(string $value): int|float
    {
        return Numbers::parseNumber($value);
    }

    /**
     * `numberToWords(1234567)` is `Twelve Lakh Thirty-Four Thousand Five Hundred Sixty-Seven`.
     *
     * @param 'en'|'bn'                     $lang
     * @param 'south_asian'|'international' $system
     * @param 'formal'|'common'             $style  for Bangla: শত and লক্ষ, or শো and লাখ
     */
    public static function numberToWords(
        int|float|string $n,
        string $lang = 'en',
        string $system = 'south_asian',
        string $style = 'formal',
    ): string {
        return Numbers::numberToWords($n, $lang, $system, $style);
    }

    /**
     * An amount as a cheque needs it: `Taka One Hundred and Fifty Poisha Only`. More than two decimals are rounded.
     *
     * @param 'en'|'bn'         $lang
     * @param 'formal'|'common' $style
     */
    public static function amountToWords(int|float|string $amount, string $lang = 'en', string $style = 'formal'): string
    {
        return Numbers::amountToWords($amount, $lang, $style);
    }

    // Text

    public static function toBanglaDigits(string|int|float $value): string
    {
        return Text::toBanglaDigits($value);
    }

    public static function toLatinDigits(string|int|float $value): string
    {
        return Text::toLatinDigits($value);
    }

    /** Give Bangla text one spelling for what looks the same. */
    public static function normalizeBangla(string $value): string
    {
        return Text::normalizeBangla($value);
    }

    /** Whether most letters are Bangla. */
    public static function isBangla(string $value): bool
    {
        return Text::isBangla($value);
    }

    /** A key that is the same for spellings of the same sound, such as Kushtia and Kustia. */
    public static function searchKey(string $value): string
    {
        return Text::searchKey($value);
    }

    // Places

    /** Find a place by its Deshkit id, BBS code or ISO 3166-2 code: `ds-2019`, `2019` or `BD-08`. */
    public static function getPlace(string $code): Place
    {
        return Geo::getPlace($code);
    }

    /**
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union' $level
     *
     * @return list<Place> every current place of one level; with `$includeFormer` also those that no longer exist
     */
    public static function listPlaces(string $level, bool $includeFormer = false): array
    {
        return Geo::listPlaces($level, $includeFormer);
    }

    /**
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union'|null $level
     *
     * @return list<Place> the places directly below, or all of one level below when `$level` is given
     */
    public static function children(string $id, ?string $level = null): array
    {
        return Geo::children($id, $level);
    }

    /** @return list<Place> the places above, nearest first */
    public static function parents(string $id): array
    {
        return Geo::parents($id);
    }

    /**
     * Search by name in Bangla or English. Former names, other spellings and small mistakes are found too.
     *
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union'|null $level
     * @param ?string                                                         $withinId only places inside this one
     * @param int                                                             $limit    1 to 100
     *
     * @return list<PlaceMatch>
     */
    public static function searchPlaces(
        string $query,
        ?string $level = null,
        ?string $withinId = null,
        int $limit = 10,
    ): array {
        return Geo::searchPlaces($query, $level, $withinId, $limit);
    }

    /**
     * The upazila or city corporation whose centre point is nearest, or the nearest place of `$level`.
     *
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union'|null $level
     */
    public static function nearestPlace(float $lat, float $lon, ?string $level = null): NearestPlace
    {
        return Geo::nearestPlace($lat, $lon, $level);
    }

    // Post

    /** The post offices of a postcode, such as `1000` or `১০০০`. */
    public static function lookupPostcode(string $code): PostcodeResult
    {
        return Postal::lookupPostcode($code);
    }

    /** @return list<PostOffice> every post office, or those of one district */
    public static function postOffices(?string $districtId = null): array
    {
        return Postal::postOffices($districtId);
    }

    /**
     * Search by post office, postal thana, upazila, city or district, or by the first digits of a postcode.
     *
     * @return list<PostOfficeMatch>
     */
    public static function searchPostOffices(string $query, ?string $districtId = null, int $limit = 10): array
    {
        return Postal::searchPostOffices($query, $districtId, $limit);
    }

    // Phones

    /** Check a phone number and return it in standard forms. Never throws for a string. */
    public static function parsePhone(string $value): PhoneResult
    {
        return Phone::parse($value);
    }

    /** @param 'national'|'international'|'e164' $style */
    public static function formatPhone(string $value, string $style = 'national'): string
    {
        return Phone::format($value, $style);
    }

    /** @return list<MobilePrefix> */
    public static function mobilePrefixes(): array
    {
        return Phone::mobilePrefixes();
    }

    /** @return list<AreaCode> */
    public static function areaCodes(): array
    {
        return Phone::areaCodes();
    }

    // ID formats

    /** National ID: 10, 13 or 17 digits. */
    public static function validateNid(string $value): ValidationResult
    {
        return Validate::nid($value);
    }

    /** Birth registration number: 17 digits. */
    public static function validateBirthRegistration(string $value): ValidationResult
    {
        return Validate::birthRegistration($value);
    }

    /** Electronic taxpayer number (e-TIN): 12 digits. */
    public static function validateEtin(string $value): ValidationResult
    {
        return Validate::etin($value);
    }

    /** VAT number (BIN): 13 digits, written `NNNNNNNNN-NNNN`. */
    public static function validateBin(string $value): ValidationResult
    {
        return Validate::bin($value);
    }

    /** Postcode: 4 digits, and in use. */
    public static function validatePostcode(string $value): ValidationResult
    {
        return Validate::postcode($value);
    }

    // Holidays

    /** @return list<int> the years with holiday data */
    public static function holidayYears(): array
    {
        return Holidays::years();
    }

    /**
     * Holidays of a year, by date. `$regionId` is a district or a place inside one, and leaves out the holidays of
     * other districts.
     *
     * @param 'general'|'executive_order'|'optional'|'bank'|'special'|null $category
     *
     * @return list<Holiday>
     */
    public static function holidays(
        int $year,
        ?string $category = null,
        ?string $regionId = null,
        string|\DateTimeInterface|null $start = null,
        string|\DateTimeInterface|null $end = null,
        bool $includeCancelled = false,
    ): array {
        return Holidays::list($year, $category, $regionId, $start, $end, $includeCancelled);
    }

    /**
     * Whether offices or banks are closed for a holiday. Weekends are not holidays.
     *
     * @param 'government'|'bank' $kind
     */
    public static function isHoliday(
        string|\DateTimeInterface $date,
        string $kind = 'government',
        ?string $regionId = null,
    ): bool {
        return Holidays::isHoliday($date, $kind, $regionId);
    }

    /**
     * Whether government offices or banks are open: not Friday, Saturday or a holiday.
     *
     * @param 'government'|'bank' $kind
     */
    public static function isWorkingDay(
        string|\DateTimeInterface $date,
        string $kind = 'government',
        ?string $regionId = null,
    ): bool {
        return Holidays::isWorkingDay($date, $kind, $regionId);
    }

    /**
     * The first working day after a date, as `YYYY-MM-DD`.
     *
     * @param 'government'|'bank' $kind
     */
    public static function nextWorkingDay(
        string|\DateTimeInterface $date,
        string $kind = 'government',
        ?string $regionId = null,
    ): string {
        return Holidays::addWorkingDays($date, 1, $kind, $regionId);
    }

    /**
     * Move by a number of working days, forward or back. 0 gives the same date.
     *
     * @param 'government'|'bank' $kind
     */
    public static function addWorkingDays(
        string|\DateTimeInterface $date,
        int $days,
        string $kind = 'government',
        ?string $regionId = null,
    ): string {
        return Holidays::addWorkingDays($date, $days, $kind, $regionId);
    }

    // Population, universities, railway stations and airports

    /**
     * The population of a division, district, upazila or city corporation, as counted in the 2022 census. Null for a
     * place that is newer than the census. The figure of an upazila includes the part of a city corporation that lies
     * in it.
     */
    public static function population(string $id): ?Population
    {
        $place = Geo::getPlace($id);
        if ($place->level === 'union') {
            throw new DeshkitException('not_found', 'there are no figures for unions');
        }
        foreach (Data::rows(Data::load('population')) as $row) {
            if ($row['placeId'] === $place->id) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                return new Population(...$row);
            }
        }

        return null;
    }

    /**
     * @param 'public'|'private'|'international'|null $type
     *
     * @return list<University> the universities on the lists of the University Grants Commission, without those that it
     *                          says are closed
     */
    public static function universities(?string $type = null, ?string $districtId = null): array
    {
        if ($type !== null) {
            Check::oneOf('type', $type, ['public', 'private', 'international']);
        }
        $district = Geo::readDistrict($districtId);
        $out = [];
        foreach (Data::rows(Data::load('universities')) as $row) {
            if (($type === null || $row['type'] === $type) && ($district === null || $row['districtId'] === $district)) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                $out[] = new University(...$row);
            }
        }

        return $out;
    }

    /** @return list<RailwayStation> the railway and metro stations in use, or those of one district */
    public static function railwayStations(?string $districtId = null): array
    {
        $district = Geo::readDistrict($districtId);
        $out = [];
        foreach (Data::rows(Data::load('railway_stations')) as $row) {
            if ($district === null || $row['districtId'] === $district) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                $out[] = new RailwayStation(...$row);
            }
        }

        return $out;
    }

    /** @return list<Airport> the airports with an ICAO code, also those that no airline uses */
    public static function airports(): array
    {
        $out = [];
        foreach (Data::rows(Data::load('airports')) as $row) {
            // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
            $out[] = new Airport(...$row);
        }

        return $out;
    }

    // Banks

    /**
     * @param 'state'|'specialised'|'private'|'islamic'|'foreign'|'digital'|null $type
     *
     * @return list<Bank> the scheduled banks on Bangladesh Bank's list
     */
    public static function banks(?string $type = null): array
    {
        if ($type !== null) {
            Check::oneOf('type', $type, ['state', 'specialised', 'private', 'islamic', 'foreign', 'digital']);
        }
        $out = [];
        foreach (Data::rows(Data::load('banks')) as $row) {
            if ($type === null || $row['type'] === $type) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                $out[] = new Bank(...$row);
            }
        }

        return $out;
    }

    private static function meta(string $key): string
    {
        $value = Data::load('meta')[$key];
        \assert(is_string($value));

        return $value;
    }
}

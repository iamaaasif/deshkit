<?php

declare(strict_types=1);

namespace Deshkit;

/** The Bangla calendar used in Bangladesh. The rules and eras are in docs/decisions/0004. */
final class Calendar
{
    /** Bangabda 1 began in 594, so 1 Boishakh of year Y is 14 April of Y + 593. */
    private const YEAR_OFFSET = 593;
    private const FIRST_YEAR = 1;
    private const LAST_YEAR = 9999 - self::YEAR_OFFSET - 1;

    /** Check a date and return it at midnight UTC. A date object keeps its own calendar date. */
    public static function parseDate(string|\DateTimeInterface $date): \DateTimeImmutable
    {
        $text = is_string($date) ? $date : $date->format('Y-m-d');
        if (preg_match('/\A([0-9]{4})-([0-9]{2})-([0-9]{2})\z/', $text, $m) === 1
            && checkdate((int) $m[2], (int) $m[3], (int) $m[1])
        ) {
            return self::day((int) $m[1], (int) $m[2], (int) $m[3]);
        }
        throw new DeshkitException('invalid_date', 'expected a real calendar date as YYYY-MM-DD or a date object');
    }

    public static function toBanglaDate(string|\DateTimeInterface $date): BanglaDate
    {
        $value = self::parseDate($date);
        $gregorian = (int) $value->format('Y');
        $startYear = $value >= self::day($gregorian, 4, 14) ? $gregorian : $gregorian - 1;
        $year = $startYear - self::YEAR_OFFSET;
        if ($year < self::FIRST_YEAR || $year > self::LAST_YEAR) {
            throw new DeshkitException('out_of_range', 'the date is outside the Bangla years 1 to 9405');
        }
        $day = (int) self::day($startYear, 4, 14)->diff($value)->days + 1;
        $month = 1;
        foreach (self::monthLengths($year) as $length) {
            if ($day <= $length) {
                break;
            }
            $day -= $length;
            ++$month;
        }
        $era = self::era($year);

        return new BanglaDate($year, $month, $day, $era, $era !== 'proleptic');
    }

    /** Convert a Bangla date to a Gregorian `YYYY-MM-DD` string. */
    public static function fromBanglaDate(int $year, int $month, int $day): string
    {
        if ($year < self::FIRST_YEAR || $year > self::LAST_YEAR) {
            throw new DeshkitException('out_of_range', 'the year must be from 1 to 9405');
        }
        $lengths = self::monthLengths($year);
        if ($month < 1 || $month > 12 || $day < 1 || $day > $lengths[$month - 1]) {
            throw new DeshkitException('invalid_date', 'no such day in that Bangla month');
        }
        $offset = array_sum(array_slice($lengths, 0, $month - 1)) + $day - 1;

        return self::day($year + self::YEAR_OFFSET, 4, 14)->modify("+{$offset} days")->format('Y-m-d');
    }

    /** `১ পৌষ ১৪৩৩`, or `1 Poush 1433` in English. `$weekday` puts the day of the week in front. */
    public static function formatBanglaDate(
        string|\DateTimeInterface $date,
        string $lang = 'bn',
        bool $weekday = false,
    ): string {
        Check::oneOf('lang', $lang, ['bn', 'en']);
        $bangla = self::toBanglaDate($date);
        $names = self::names();
        $out = "{$bangla->day} {$names['months'][$bangla->month - 1][$lang]} {$bangla->year}";
        if ($weekday) {
            $out = $names['weekdays'][(int) self::parseDate($date)->format('N') - 1][$lang] . ", {$out}";
        }

        return $lang === 'bn' ? Text::toBanglaDigits($out) : $out;
    }

    /** The season of a Bangla month, 1 (Boishakh) to 12 (Chaitra). */
    public static function season(int $month): Season
    {
        Check::whole('month', $month, 1, 12);
        $names = self::names();

        return new Season(...$names['seasons'][$names['months'][$month - 1]['season'] - 1]);
    }

    /**
     * @return array{
     *     months: list<array{number: int, bn: string, en: string, season: int}>,
     *     seasons: list<array{number: int, bn: string, en: string, meaning: string}>,
     *     weekdays: list<array{number: int, bn: string, en: string}>,
     * }
     */
    private static function names(): array
    {
        // @phpstan-ignore return.type (the pipeline checks this file against its schema)
        return Data::load('bangla_calendar');
    }

    private static function day(int $year, int $month, int $day): \DateTimeImmutable
    {
        return new \DateTimeImmutable(sprintf('%04d-%02d-%02d', $year, $month, $day), new \DateTimeZone('UTC'));
    }

    /** @return 'bd-2019'|'bd-1987'|'proleptic' */
    private static function era(int $year): string
    {
        if ($year >= 1426) {
            return 'bd-2019';
        }

        return $year >= 1394 ? 'bd-1987' : 'proleptic';
    }

    /** @return non-empty-list<int> Falgun and Chaitra fall in the next Gregorian year. */
    private static function monthLengths(int $year): array
    {
        $next = $year + self::YEAR_OFFSET + 1;
        $leap = ($next % 4 === 0 && $next % 100 !== 0) || $next % 400 === 0 ? 1 : 0;

        return self::era($year) === 'bd-1987'
            ? [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30 + $leap, 30]
            : [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 29 + $leap, 30];
    }
}

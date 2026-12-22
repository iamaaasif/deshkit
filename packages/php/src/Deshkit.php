<?php

declare(strict_types=1);

namespace Deshkit;

/** Every function of the library in one place. */
final class Deshkit
{
    public static function toBanglaDate(string|\DateTimeInterface $date): BanglaDate
    {
        return Calendar::toBanglaDate($date);
    }

    /** Convert a Bangla date to a Gregorian `YYYY-MM-DD` string. */
    public static function fromBanglaDate(int $year, int $month, int $day): string
    {
        return Calendar::fromBanglaDate($year, $month, $day);
    }
}

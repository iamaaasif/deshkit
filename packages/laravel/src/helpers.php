<?php

declare(strict_types=1);

use Deshkit\Deshkit;

if (!function_exists('taka')) {
    /**
     * `taka(150000)` is `৳1,50,000.00`, and `৳১,৫০,০০০.০০` when the app's language is Bangla.
     *
     * @param 'symbol'|'tk'|'code'|'words' $style
     * @param 'en'|'bn'|null               $lang  the app's language when left out
     */
    function taka(int|float|string $amount, string $style = 'symbol', ?string $lang = null): string
    {
        $lang ??= preg_match('/\Abn(?:[_-]|\z)/i', app()->getLocale()) === 1 ? 'bn' : 'en';
        if ($style === 'words') {
            return Deshkit::amountToWords($amount, $lang);
        }

        return Deshkit::formatMoney($amount, $style, digits: $lang === 'bn' ? 'bangla' : 'latin');
    }
}

if (!function_exists('bangla_date')) {
    /**
     * `bangla_date('2026-12-16')` is `১ পৌষ ১৪৩৩`.
     *
     * @param 'bn'|'en' $lang
     */
    function bangla_date(string|DateTimeInterface $date, string $lang = 'bn', bool $weekday = false): string
    {
        return Deshkit::formatBanglaDate($date, $lang, $weekday);
    }
}

if (!function_exists('bangla_digits')) {
    /** `bangla_digits('Road 27')` is `Road ২৭`. */
    function bangla_digits(int|float|string $value): string
    {
        return Deshkit::toBanglaDigits($value);
    }
}

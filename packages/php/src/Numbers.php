<?php

declare(strict_types=1);

namespace Deshkit;

/** Numbers and taka: grouping, rounding, reading, and words. */
final class Numbers
{
    private const PREFIX = ['symbol' => '৳', 'tk' => 'Tk ', 'code' => 'BDT '];
    private const MAX_SAFE = 9007199254740991;
    private const ONES = [
        'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
        'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
    ];
    private const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    private const SOUTH_ASIAN = [' Crore' => 10_000_000, ' Lakh' => 100_000, ' Thousand' => 1000, ' Hundred' => 100];
    private const INTERNATIONAL = [
        ' Quadrillion' => 10 ** 15, ' Trillion' => 10 ** 12, ' Billion' => 10 ** 9, ' Million' => 10 ** 6,
        ' Thousand' => 1000, ' Hundred' => 100,
    ];
    private const FORMAL = [' কোটি' => 10_000_000, ' লক্ষ' => 100_000, ' হাজার' => 1000, 'শত' => 100];
    private const COMMON = [' কোটি' => 10_000_000, ' লাখ' => 100_000, ' হাজার' => 1000, 'শো' => 100];

    public static function formatNumber(
        int|float|string $value,
        ?int $decimals = null,
        string $digits = 'latin',
        string $system = 'south_asian',
        string $rounding = 'half_up',
    ): string {
        return self::format(Decimal::of($value), '', $decimals, $digits, $system, $rounding);
    }

    public static function formatMoney(
        int|float|string $amount,
        string $style = 'symbol',
        int $decimals = 2,
        string $digits = 'latin',
        string $system = 'south_asian',
        string $rounding = 'half_up',
    ): string {
        $value = Decimal::of($amount);
        Check::oneOf('style', $style, array_keys(self::PREFIX));

        return self::format($value, self::PREFIX[$style], $decimals, $digits, $system, $rounding);
    }

    /** Read a number written with Latin or Bangla digits, with or without commas. */
    public static function parseNumber(string $value): int|float
    {
        $exact = Decimal::parse($value);
        $number = (float) ($exact->whole . '.' . ($exact->fraction === '' ? '0' : $exact->fraction));
        if ($number > self::MAX_SAFE) {
            throw new DeshkitException('out_of_range', 'the number is too large to hold exactly; keep it as text');
        }
        $signed = $exact->negative ? -$number : $number;

        return floor($signed) === $signed ? (int) $signed : $signed;
    }

    public static function numberToWords(
        int|float|string $n,
        string $lang = 'en',
        string $system = 'south_asian',
        string $style = 'formal',
    ): string {
        self::checkWords($lang, $style);
        Check::oneOf('system', $system, ['south_asian', 'international']);
        if ($lang === 'bn' && $system === 'international') {
            throw new DeshkitException('invalid_argument', 'Bangla words always use lakh and crore');
        }
        $value = Decimal::of($n);
        if (trim($value->fraction, '0') !== '') {
            throw new DeshkitException('invalid_number', 'expected a whole number');
        }
        $minus = $lang === 'en' ? 'Minus ' : 'ঋণাত্মক ';

        return ($value->negative ? $minus : '') . self::spell($value->whole, $lang, $system, $style);
    }

    /** An amount as a cheque needs it. More than two decimals are rounded, with a half going up. */
    public static function amountToWords(int|float|string $amount, string $lang = 'en', string $style = 'formal'): string
    {
        self::checkWords($lang, $style);
        $value = Decimal::of($amount)->round(2);
        if ($value->negative) {
            throw new DeshkitException('out_of_range', 'an amount in words cannot be negative');
        }
        $taka = self::spell($value->whole, $lang, 'south_asian', $style);
        $poisha = $value->fraction === '00' ? '' : self::spell($value->fraction, $lang, 'south_asian', $style);
        if ($lang === 'bn') {
            return "{$taka} টাকা " . ($poisha === '' ? '' : "{$poisha} পয়সা ") . 'মাত্র';
        }

        return "Taka {$taka}" . ($poisha === '' ? '' : " and {$poisha} Poisha") . ' Only';
    }

    private static function checkWords(string $lang, string $style): void
    {
        Check::oneOf('lang', $lang, ['en', 'bn']);
        Check::oneOf('style', $style, ['formal', 'common']);
    }

    private static function format(
        Decimal $value,
        string $prefix,
        ?int $decimals,
        string $digits,
        string $system,
        string $rounding,
    ): string {
        Check::oneOf('digits', $digits, ['latin', 'bangla']);
        Check::oneOf('system', $system, ['south_asian', 'international']);
        Check::oneOf('rounding', $rounding, ['half_up', 'half_even']);
        if ($decimals !== null) {
            Check::whole('decimals', $decimals, 0, 20);
            $value = $value->round($decimals, $rounding);
        }
        $number = self::group($value->whole, $system) . ($value->fraction === '' ? '' : ".{$value->fraction}");

        return ($value->negative ? '-' : '') . $prefix . ($digits === 'bangla' ? Text::toBanglaDigits($number) : $number);
    }

    private static function group(string $whole, string $system): string
    {
        if ($system === 'international') {
            return (string) preg_replace('/\B(?=(?:[0-9]{3})+\z)/', ',', $whole);
        }
        $head = substr($whole, 0, -3);

        return $head === '' ? $whole : preg_replace('/\B(?=(?:[0-9]{2})+\z)/', ',', $head) . ',' . substr($whole, -3);
    }

    private static function spell(string $digits, string $lang, string $system, string $style): string
    {
        if (strlen($digits) > 18) {
            throw new DeshkitException('out_of_range', 'words are available below 10^18');
        }
        if ($lang === 'bn') {
            /** @var list<string> $words */
            $words = Data::load('language')['number_words'];

            return self::join((int) $digits, $style === 'formal' ? self::FORMAL : self::COMMON, $words);
        }
        $words = self::ONES;
        for ($n = 20; $n < 100; ++$n) {
            $words[] = self::TENS[intdiv($n, 10)] . ($n % 10 === 0 ? '' : '-' . self::ONES[$n % 10]);
        }

        return self::join((int) $digits, $system === 'international' ? self::INTERNATIONAL : self::SOUTH_ASIAN, $words);
    }

    /**
     * @param array<string, int> $sizes largest first
     * @param list<string>       $words 0 to 99
     */
    private static function join(int $n, array $sizes, array $words): string
    {
        $parts = [];
        foreach ($sizes as $name => $size) {
            if ($n >= $size) {
                $parts[] = self::join(intdiv($n, $size), $sizes, $words) . $name;
                $n %= $size;
            }
        }
        if ($n > 0 || $parts === []) {
            $parts[] = $words[$n];
        }

        return implode(' ', $parts);
    }
}

<?php

declare(strict_types=1);

namespace Deshkit;

/** Bangla text: digits, one spelling for what looks the same, and keys for search. */
final class Text
{
    private const NUKTA = "\u{09bc}";
    /** Zero-width characters, direction marks, the byte order mark and the soft hyphen. */
    private const INVISIBLE = '/[\x{00ad}\x{200b}-\x{200f}\x{202a}-\x{202e}\x{2060}-\x{2064}\x{2066}-\x{2069}\x{feff}]/u';
    /** Written out because \s and trim() differ between JavaScript, Python and PHP. */
    private const SPACES = '/[\t-\r \x{0085}\x{00a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}]+/u';
    private const LATIN = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    private const BANGLA = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    private const ONE_SPELLING = [
        "\u{09dc}" => "\u{09a1}" . self::NUKTA,
        "\u{09dd}" => "\u{09a2}" . self::NUKTA,
        "\u{09df}" => "\u{09af}" . self::NUKTA,
        "\u{09ac}" . self::NUKTA => "\u{09b0}",
        "\u{09c7}\u{09be}" => "\u{09cb}",
        "\u{09c7}\u{09d7}" => "\u{09cc}",
        "\u{0985}\u{09be}" => "\u{0986}",
    ];

    /** A number with all its digits: 1e21 is 1 and 21 zeros. */
    private static function written(string|int|float $value): string
    {
        if (is_string($value)) {
            return $value;
        }
        $number = Decimal::of($value);

        return ($number->negative ? '-' : '') . $number->whole . ($number->fraction === '' ? '' : ".{$number->fraction}");
    }

    /** Change Bangla digits to 0-9. Everything else stays. */
    public static function toLatinDigits(string|int|float $value): string
    {
        return str_replace(self::BANGLA, self::LATIN, self::written($value));
    }

    /** Change 0-9 to Bangla digits. Everything else stays. */
    public static function toBanglaDigits(string|int|float $value): string
    {
        return str_replace(self::LATIN, self::BANGLA, self::written($value));
    }

    /**
     * Latin digits, no invisible characters, and single plain spaces between words.
     *
     * @internal
     */
    public static function clean(string $value): string
    {
        return self::toLatinDigits(trim(self::replace(self::SPACES, ' ', self::replace(self::INVISIBLE, '', self::utf8($value))), ' '));
    }

    /**
     * Give Bangla text one spelling for what looks the same: Unicode NFC forms, no invisible characters, the modern
     * khanda ta, and single spaces.
     */
    public static function normalizeBangla(string $value): string
    {
        $out = str_replace("\u{09a4}\u{09cd}\u{200d}", "\u{09ce}", self::utf8($value));
        $out = self::replace(self::INVISIBLE, '', $out);
        $out = str_replace(array_keys(self::ONE_SPELLING), array_values(self::ONE_SPELLING), $out);

        return trim(self::replace(self::SPACES, ' ', $out), ' ');
    }

    /** Whether most letters are Bangla. */
    public static function isBangla(string $value): bool
    {
        $text = self::utf8($value);

        return preg_match_all('/[\x{0980}-\x{09ff}]/u', $text) > preg_match_all('/[A-Za-z\x{00c0}-\x{024f}]/u', $text);
    }

    /**
     * Lower-case letters and digits only, without accents. Two names with the same key are the same name.
     *
     * @internal
     */
    public static function nameKey(string $value): string
    {
        /** @var array<string, string> $accents */
        $accents = Data::load('language')['accents'];
        $plain = strtolower(strtr(self::toLatinDigits(self::normalizeBangla($value)), $accents));

        return self::replace('/[^a-z0-9\x{0980}-\x{09ff}]/u', '', $plain);
    }

    /** A looser key that also joins spellings of the same sound, such as Kushtia and Kustia. */
    public static function searchKey(string $value): string
    {
        $out = self::nameKey($value);
        /** @var array{latin: list<array{string, string}>, bangla: list<array{string, string}>} $folds */
        $folds = Data::load('language');
        foreach ([...$folds['latin'], ...$folds['bangla']] as [$from, $to]) {
            $out = str_replace($from, $to, $out);
        }

        return self::replace('/([a-z])\1+/', '$1', $out);
    }

    /**
     * Number of characters. The mbstring extension is not needed for this.
     *
     * @internal
     */
    public static function length(string $value): int
    {
        return (int) preg_match_all('/./su', self::utf8($value));
    }

    /** Replace bytes that are not valid UTF-8, so that no pattern fails on them. */
    private static function utf8(string $value): string
    {
        if (preg_match('//u', $value) === 1) {
            return $value;
        }
        $clean = json_decode((string) json_encode($value, JSON_INVALID_UTF8_SUBSTITUTE));

        return is_string($clean) ? $clean : '';
    }

    private static function replace(string $pattern, string $to, string $value): string
    {
        return (string) preg_replace($pattern, $to, $value);
    }
}

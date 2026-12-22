<?php

declare(strict_types=1);

namespace Deshkit;

/** Checks the form of ID numbers. None of these say whether a number exists, or whose it is. */
final class Validate
{
    /** National ID: 10 digits (smart card), or 13 or 17 digits (older cards). */
    public static function nid(string $value): ValidationResult
    {
        [$digits, $reason] = self::digits($value);
        if ($reason !== null) {
            return self::fail($reason);
        }

        return match (strlen($digits)) {
            10 => $digits[0] === '0'
                ? self::fail('leading_zero')
                : new ValidationResult(true, $digits, null, ['format_only', 'checksum_not_checked']),
            13 => new ValidationResult(true, $digits, null, ['format_only']),
            17 => self::withBirthYear($digits),
            default => self::fail('length'),
        };
    }

    /** Birth registration number: 17 digits. */
    public static function birthRegistration(string $value): ValidationResult
    {
        [$digits, $reason] = self::digits($value, 17);

        return $reason === null ? self::withBirthYear($digits) : self::fail($reason);
    }

    /** Electronic taxpayer number (e-TIN): 12 digits. */
    public static function etin(string $value): ValidationResult
    {
        [$digits, $reason] = self::digits($value, 12);

        return $reason === null ? new ValidationResult(true, $digits, null, ['format_only']) : self::fail($reason);
    }

    /** VAT number (BIN): 13 digits, written `NNNNNNNNN-NNNN`. */
    public static function bin(string $value): ValidationResult
    {
        [$digits, $reason] = self::digits($value, 13);
        if ($reason !== null) {
            return self::fail($reason);
        }
        $bin = substr($digits, 0, 9) . '-' . substr($digits, 9);

        return new ValidationResult(true, $bin, null, ['format_only', 'checksum_not_checked']);
    }

    /** Postcode: 4 digits, and in use. */
    public static function postcode(string $value): ValidationResult
    {
        $code = Text::clean($value);

        return match (true) {
            $code === '' => self::fail('empty'),
            preg_match('/\A[0-9]+\z/', $code) !== 1 => self::fail('characters'),
            strlen($code) !== 4 => self::fail('length'),
            !Postal::exists($code) => self::fail('not_found'),
            default => new ValidationResult(true, $code, null, []),
        };
    }

    private static function withBirthYear(string $digits): ValidationResult
    {
        $year = (int) substr($digits, 0, 4);

        return $year >= 1900 && $year <= (int) date('Y')
            ? new ValidationResult(true, $digits, null, ['format_only', 'birth_year_unconfirmed'])
            : self::fail('birth_year_out_of_range');
    }

    /** @param 'empty'|'characters'|'length'|'leading_zero'|'birth_year_out_of_range'|'not_found' $reason */
    private static function fail(string $reason): ValidationResult
    {
        return new ValidationResult(false, null, $reason, []);
    }

    /**
     * The digits of a number written with spaces or dashes, or the reason it has none.
     *
     * @return array{string, 'empty'|'characters'|'length'|null}
     */
    private static function digits(string $value, ?int $length = null): array
    {
        $text = Text::clean($value);
        if ($text === '') {
            return ['', 'empty'];
        }
        if (preg_match('/\A[0-9](?:[ \x{2010}-\x{2015}-]*[0-9])*\z/u', $text) !== 1) {
            return ['', 'characters'];
        }
        $digits = (string) preg_replace('/[^0-9]/', '', $text);

        return $length === null || strlen($digits) === $length ? [$digits, null] : ['', 'length'];
    }
}

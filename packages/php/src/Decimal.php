<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * An exact decimal number. Digits are kept as text, so nothing is lost to binary floating point.
 *
 * @internal
 */
final readonly class Decimal
{
    /** Commas are allowed only where a South Asian or an international number has them. */
    private const NUMBER = '/\A([+-]?)([0-9]+|[0-9]{1,2}(?:,[0-9]{2})*,[0-9]{3}|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.([0-9]+))?\z/';
    /** The longest number the library writes itself, 1.8e308 with commas, has 463 characters. */
    private const MAX_LENGTH = 500;

    private function __construct(public bool $negative, public string $whole, public string $fraction) {}

    private static function make(bool $negative, string $whole, string $fraction): self
    {
        $digits = ltrim($whole, '0');

        return new self($negative && trim($whole . $fraction, '0') !== '', $digits === '' ? '0' : $digits, $fraction);
    }

    public static function parse(string $value): self
    {
        // A character takes at most 4 bytes.
        $text = strlen($value) <= 4 * self::MAX_LENGTH ? Text::clean($value) : '';
        $text = (string) preg_replace('/\x{2212}/u', '-', $text, 1);
        if (Text::length($value) > self::MAX_LENGTH || preg_match(self::NUMBER, $text, $m) !== 1) {
            throw new DeshkitException('invalid_number', 'expected a number such as 1234567.5, 12,34,567.50 or ১২৩');
        }

        return self::make($m[1] === '-', str_replace(',', '', $m[2]), $m[3] ?? '');
    }

    /** Write out a number the way it prints, so 1.005 is 1.005 and not 1.00499999999999989. */
    public static function of(int|float|string $value): self
    {
        if (is_string($value)) {
            return self::parse($value);
        }
        if (is_int($value)) {
            return self::make($value < 0, ltrim((string) $value, '-'), '');
        }
        if (!is_finite($value)) {
            throw new DeshkitException('invalid_number', 'expected a finite number');
        }
        // var_export gives the shortest text that reads back as the same number, whatever the precision setting is.
        [$digits, $power] = [...explode('E', ltrim(var_export($value, true), '-')), '0'];
        [$whole, $fraction] = [...explode('.', $digits), ''];
        $fraction = $fraction === '0' ? '' : $fraction;
        $point = strlen($whole) + (int) $power;
        $all = $whole . $fraction;

        return $point <= 0
            ? self::make($value < 0, '0', str_repeat('0', -$point) . $all)
            : self::make($value < 0, str_pad(substr($all, 0, $point), $point, '0'), substr($all, $point));
    }

    public function round(int $decimals, string $rounding = 'half_up'): self
    {
        if (strlen($this->fraction) <= $decimals) {
            return self::make($this->negative, $this->whole, str_pad($this->fraction, $decimals, '0'));
        }
        $kept = $this->whole . substr($this->fraction, 0, $decimals);
        $next = $this->fraction[$decimals];
        $tie = $next === '5' && trim(substr($this->fraction, $decimals + 1), '0') === '';
        $up = $tie && $rounding === 'half_even' ? (int) substr($kept, -1) % 2 === 1 : $next >= '5';
        $digits = $up ? self::addOne($kept) : $kept;
        $point = strlen($digits) - $decimals;

        return self::make($this->negative, substr($digits, 0, $point), substr($digits, $point));
    }

    private static function addOne(string $digits): string
    {
        $kept = rtrim($digits, '9');
        $zeros = str_repeat('0', strlen($digits) - strlen($kept));

        return $kept === '' ? "1{$zeros}" : substr($kept, 0, -1) . ((int) substr($kept, -1) + 1) . $zeros;
    }
}

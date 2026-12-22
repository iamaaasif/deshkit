<?php

declare(strict_types=1);

namespace Deshkit;

/** Phone numbers. */
final class Phone
{
    /** @var ?list<MobilePrefix> */
    private static ?array $prefixes = null;
    /** @var ?list<AreaCode> */
    private static ?array $codes = null;

    /** @return list<MobilePrefix> the prefixes 010 to 019 and the operator each was given to */
    public static function mobilePrefixes(): array
    {
        if (self::$prefixes === null) {
            self::$prefixes = [];
            foreach (Data::rows(Data::load('telecom')['mobile_prefixes']) as $row) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                self::$prefixes[] = new MobilePrefix(...$row);
            }
        }

        return self::$prefixes;
    }

    /** @return list<AreaCode> fixed-line area codes, zones, private operators and IP telephony codes */
    public static function areaCodes(): array
    {
        if (self::$codes === null) {
            self::$codes = [];
            foreach (Data::rows(Data::load('telecom')['area_codes']) as $row) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                self::$codes[] = new AreaCode(...$row);
            }
        }

        return self::$codes;
    }

    /** Check a phone number and return it in standard forms. Never throws for a string. */
    public static function parse(string $value): PhoneResult
    {
        $text = Text::clean($value);
        if ($text === '') {
            return new PhoneResult(false, 'empty');
        }
        if (preg_match('/\A[( ]*\+?[0-9 ().\x{2010}-\x{2015}-]+\z/u', $text) !== 1 || preg_match('/[0-9]/', $text) !== 1) {
            return new PhoneResult(false, 'characters');
        }
        $digits = (string) preg_replace('/[^0-9]/', '', $text);
        if (str_contains($text, '+') || str_starts_with($digits, '00')) {
            $digits = (string) preg_replace('/\A00/', '', $digits);
            if (!str_starts_with($digits, '880')) {
                return new PhoneResult(false, 'country_code');
            }
        }
        // 880 1..., 0880 1... and +880 01... are all written.
        $digits = (string) preg_replace('/\A0?880(?=[0-9])/', '', $digits);
        if (!str_starts_with($digits, '0')) {
            $digits = "0{$digits}";
        }
        $length = strlen($digits);
        if (str_starts_with($digits, '01')) {
            if ($length !== 11) {
                return new PhoneResult(false, 'length');
            }
            foreach (self::mobilePrefixes() as $prefix) {
                if ($prefix->status === 'active' && str_starts_with($digits, $prefix->prefix)) {
                    return self::found($digits, 'mobile', $prefix->operator, null);
                }
            }

            return new PhoneResult(false, 'prefix');
        }
        $known = array_filter(self::areaCodes(), static fn(AreaCode $c): bool => str_starts_with($digits, $c->code));
        // Every 096 number is IP telephony, but the list of providers is not complete.
        if ($known === [] && str_starts_with($digits, '096')) {
            return $length === 11 ? self::found($digits, 'ip_telephony', null, null) : new PhoneResult(false, 'length');
        }
        if ($known === []) {
            return new PhoneResult(false, $length < 8 || $length > 11 ? 'length' : 'prefix');
        }
        usort($known, static fn(AreaCode $a, AreaCode $b): int => strlen($b->code) <=> strlen($a->code));
        foreach ($known as $code) {
            if (self::lengthFits($code, $length)) {
                return $code->type === 'ip_telephony'
                    ? self::found($digits, 'ip_telephony', $code->name, $code)
                    : self::found($digits, 'landline', null, $code);
            }
        }

        return new PhoneResult(false, 'length');
    }

    /** `01700-000000`, `+880 1700-000000` in the style `international`, or `+8801700000000` in `e164`. */
    public static function format(string $value, string $style = 'national'): string
    {
        Check::oneOf('style', $style, ['national', 'international', 'e164']);
        $phone = self::parse($value);
        if ($phone->national === null || $phone->e164 === null) {
            throw new DeshkitException('invalid_argument', 'not a valid Bangladeshi phone number');
        }
        if ($style === 'e164') {
            return $phone->e164;
        }
        $split = $phone->type === 'landline' && $phone->area !== null ? strlen($phone->area->code) : 5;
        [$head, $tail] = [substr($phone->national, 0, $split), substr($phone->national, $split)];

        return $style === 'national' ? "{$head}-{$tail}" : '+880 ' . substr($head, 1) . "-{$tail}";
    }

    /** @param 'mobile'|'landline'|'ip_telephony' $type */
    private static function found(string $digits, string $type, ?string $operator, ?AreaCode $area): PhoneResult
    {
        return new PhoneResult(true, null, $type, "+88{$digits}", $digits, $operator, $area);
    }

    /** Lengths a national number (with its leading 0) can have for each kind of code. */
    private static function lengthFits(AreaCode $code, int $length): bool
    {
        if ($code->type !== 'area') {
            return $length === 11;
        }

        return $code->code === '02' ? $length === 9 || $length === 10 : $length >= 8 && $length <= 11;
    }
}

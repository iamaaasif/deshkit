<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * The notes say what was not checked:
 *
 * - `format_only`: only the form was checked. The number may not exist, and nothing says whose it is.
 * - `checksum_not_checked`: the number has a check digit, but its rule is not public.
 * - `birth_year_unconfirmed`: the first four digits are read as a birth year, which no official page confirms.
 */
final readonly class ValidationResult
{
    /**
     * @param ?string                                                                                     $normalized the number without spaces or dashes, in Latin digits; a BIN keeps its one dash
     * @param 'empty'|'characters'|'length'|'leading_zero'|'birth_year_out_of_range'|'not_found'|null     $reason
     * @param list<'format_only'|'checksum_not_checked'|'birth_year_unconfirmed'>                         $notes
     */
    public function __construct(
        public bool $valid,
        public ?string $normalized,
        public ?string $reason,
        public array $notes,
    ) {}
}

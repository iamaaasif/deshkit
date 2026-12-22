<?php

declare(strict_types=1);

namespace Deshkit;

/** Raised for bad input. `kind` is the same in all languages. */
final class DeshkitException extends \InvalidArgumentException
{
    /**
     * @param 'invalid_date'|'invalid_number'|'out_of_range'|'not_found'|'year_not_covered'|'invalid_argument' $kind
     */
    public function __construct(public readonly string $kind, string $message)
    {
        parent::__construct($message);
    }
}

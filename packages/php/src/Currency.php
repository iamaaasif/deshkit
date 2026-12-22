<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Currency
{
    /** @param int $minorUnits poisha in a taka */
    public function __construct(
        public string $code,
        public string $numericCode,
        public string $symbol,
        public string $shortEn,
        public string $nameEn,
        public string $nameBn,
        public string $unitEn,
        public string $unitBn,
        public string $minorUnitEn,
        public string $minorUnitBn,
        public int $minorUnits,
        public int $decimals,
    ) {}
}

<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Country
{
    /** @param list<string> $weekend days when government offices and banks are closed */
    public function __construct(
        public string $nameEn,
        public string $nameBn,
        public string $isoAlpha2,
        public string $isoAlpha3,
        public string $isoNumeric,
        public string $callingCode,
        public string $timeZone,
        public string $utcOffset,
        public bool $daylightSaving,
        public array $weekend,
    ) {}
}

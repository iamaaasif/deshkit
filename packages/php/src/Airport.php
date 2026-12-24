<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Airport
{
    /**
     * @param ?string $iata             null when the airport has no IATA code
     * @param bool    $scheduledService whether airlines fly there on a schedule
     */
    public function __construct(
        public string $id,
        public ?string $iata,
        public string $icao,
        public string $nameEn,
        public string $nameBn,
        public bool $scheduledService,
        public string $districtId,
        public ?string $upazilaId,
        public ?string $cityCorporationId,
        public float $lat,
        public float $lon,
    ) {}
}

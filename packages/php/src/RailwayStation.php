<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class RailwayStation
{
    /** @param 'rail'|'metro' $type `metro` is a station of the Dhaka Metro Rail */
    public function __construct(
        public string $id,
        public string $nameEn,
        public string $nameBn,
        public string $type,
        public string $districtId,
        public ?string $upazilaId,
        public ?string $cityCorporationId,
        public float $lat,
        public float $lon,
    ) {}
}

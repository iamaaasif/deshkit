<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class PostOffice
{
    /**
     * @param string                                                         $thana      postal thana: a postal area, not always an upazila
     * @param 'thana_name'|'metro_thana'|'coordinates'|'manual'|'district'   $linkMethod how the upazila or city corporation
     *                                                                                   was found; `district` means neither is known
     */
    public function __construct(
        public string $postcode,
        public string $nameEn,
        public string $thana,
        public string $districtId,
        public ?string $upazilaId,
        public ?string $cityCorporationId,
        public string $linkMethod,
        public float $lat,
        public float $lon,
    ) {}
}

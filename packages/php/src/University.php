<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class University
{
    /**
     * @param 'public'|'private'|'international' $type
     * @param ?string                            $districtId the district of the address on the list; null when it has none
     */
    public function __construct(
        public string $id,
        public string $nameEn,
        public string $nameBn,
        public string $type,
        public ?string $districtId,
        public ?int $established,
        public ?string $website,
    ) {}
}

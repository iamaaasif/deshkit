<?php

declare(strict_types=1);

namespace Deshkit;

/** A division, district, city corporation, upazila or union. */
final readonly class Place
{
    /**
     * @param string                                                     $id         Deshkit's own id, such as `ds-2019`. It never changes.
     * @param ?string                                                    $bbsCode    code of the Bangladesh Bureau of Statistics
     * @param ?string                                                    $isoCode    ISO 3166-2 code, for divisions and districts
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union' $level
     * @param list<Alias>                                                $aliases
     * @param ?float                                                     $lat        centre point; a few unions have none
     * @param ?string                                                    $replacedBy set when the unit no longer exists, such as a union that a city corporation took over
     */
    public function __construct(
        public string $id,
        public ?string $bbsCode,
        public string $nameEn,
        public string $nameBn,
        public ?string $parentId,
        public ?float $lat,
        public ?float $lon,
        public ?string $website,
        public ?string $validFrom,
        public ?string $validTo,
        public ?string $replacedBy,
        public ?string $isoCode = null,
        public string $level = 'union',
        public ?float $areaSqkm = null,
        public array $aliases = [],
    ) {}

    public function isCurrent(): bool
    {
        return $this->validTo === null && $this->replacedBy === null;
    }
}

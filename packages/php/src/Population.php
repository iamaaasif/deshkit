<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Population
{
    /**
     * @param ?int $male   male, female and hijra are known for divisions and districts only
     * @param ?int $female
     * @param ?int $hijra
     */
    public function __construct(
        public string $placeId,
        public int $population,
        public ?int $male,
        public ?int $female,
        public ?int $hijra,
        public int $censusYear,
    ) {}
}

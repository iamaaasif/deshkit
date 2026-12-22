<?php

declare(strict_types=1);

namespace Deshkit;

/** The place whose centre point is nearest to a point. */
final readonly class NearestPlace
{
    /** @param list<Place> $parents the place above it, then the one above that */
    public function __construct(public Place $place, public array $parents, public float $distanceKm) {}
}

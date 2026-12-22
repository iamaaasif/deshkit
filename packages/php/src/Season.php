<?php

declare(strict_types=1);

namespace Deshkit;

/** One of the six seasons. `meaning` is the nearest English word, such as `monsoon`. */
final readonly class Season
{
    public function __construct(public int $number, public string $bn, public string $en, public string $meaning) {}
}

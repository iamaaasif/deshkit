<?php

declare(strict_types=1);

namespace Deshkit;

/** A Bangla date. `month` runs from 1 (Boishakh) to 12 (Chaitra). */
final readonly class BanglaDate
{
    /**
     * @param 'bd-2019'|'bd-1987'|'proleptic' $era   which rules apply, see docs/decisions/0004
     * @param bool                            $exact false before 1394 BS, when the printed date could differ
     */
    public function __construct(
        public int $year,
        public int $month,
        public int $day,
        public string $era,
        public bool $exact,
    ) {}
}

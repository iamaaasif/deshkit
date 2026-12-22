<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class MobilePrefix
{
    /** @param 'active'|'spare'|'closed' $status */
    public function __construct(
        public string $prefix,
        public ?string $operator,
        public ?string $brand,
        public string $status,
        public ?string $note,
    ) {}
}

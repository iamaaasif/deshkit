<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Bank
{
    /**
     * @param 'state'|'specialised'|'private'|'islamic'|'foreign'|'digital' $type
     * @param 'active'|'merging'|'not_operating'                            $status
     */
    public function __construct(
        public string $id,
        public string $nameEn,
        public string $nameBn,
        public string $shortName,
        public string $type,
        public ?string $website,
        public string $status,
        public ?string $note,
    ) {}
}

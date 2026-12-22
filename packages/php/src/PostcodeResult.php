<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class PostcodeResult
{
    /** @param non-empty-list<PostOffice> $postOffices */
    public function __construct(public string $postcode, public array $postOffices) {}
}

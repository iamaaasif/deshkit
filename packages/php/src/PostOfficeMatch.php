<?php

declare(strict_types=1);

namespace Deshkit;

/** A search result. The kinds of match are described at PlaceMatch. */
final readonly class PostOfficeMatch
{
    /** @param 'exact'|'alias'|'prefix'|'fuzzy' $match */
    public function __construct(public PostOffice $postOffice, public string $match, public string $name) {}
}

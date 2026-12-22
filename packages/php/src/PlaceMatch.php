<?php

declare(strict_types=1);

namespace Deshkit;

/** A search result. */
final readonly class PlaceMatch
{
    /**
     * @param list<Place>                        $parents the place above it, then the one above that
     * @param 'exact'|'alias'|'prefix'|'fuzzy'   $match   `exact` is the official name, `alias` another known name, `prefix`
     *                                                    the start of a name or of a word in it, and `fuzzy` a name that
     *                                                    sounds or is spelled almost the same
     * @param string                             $name    the name that matched, in the spelling Deshkit has
     */
    public function __construct(
        public Place $place,
        public array $parents,
        public string $match,
        public string $name,
    ) {}
}

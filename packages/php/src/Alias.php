<?php

declare(strict_types=1);

namespace Deshkit;

/** Another name of a place. */
final readonly class Alias
{
    /**
     * @param 'en'|'bn'                                    $lang
     * @param 'former'|'alternative'|'short'|'misspelling' $kind
     */
    public function __construct(public string $name, public string $lang, public string $kind) {}
}

<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * Checks for arguments.
 *
 * @internal
 */
final class Check
{
    /** @param list<string> $allowed */
    public static function oneOf(string $name, string $value, array $allowed): void
    {
        if (!in_array($value, $allowed, true)) {
            throw new DeshkitException('invalid_argument', "{$name} must be " . implode(', ', $allowed));
        }
    }

    public static function whole(string $name, int $value, int $min, int $max): void
    {
        if ($value < $min || $value > $max) {
            throw new DeshkitException('invalid_argument', "{$name} must be from {$min} to {$max}");
        }
    }
}

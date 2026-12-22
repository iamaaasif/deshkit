<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * Reads the bundled data files. Each is read once, on first use.
 *
 * @internal
 */
final class Data
{
    /** @var array<string, array<mixed>> */
    private static array $files = [];

    /** @return array<mixed> */
    public static function load(string $name): array
    {
        if (!isset(self::$files[$name])) {
            $json = (string) file_get_contents(__DIR__ . "/../data/{$name}.json");
            $data = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
            \assert(is_array($data));
            self::$files[$name] = $data;
        }

        return self::$files[$name];
    }

    /**
     * The rows of a stored table, with camelCase keys that match the constructors.
     *
     * @param mixed $table
     *
     * @return iterable<array<string, mixed>>
     */
    public static function rows(mixed $table): iterable
    {
        /** @var array{columns: list<string>, rows: list<list<mixed>>} $table */
        $keys = array_map(self::camel(...), $table['columns']);
        foreach ($table['rows'] as $row) {
            yield array_combine($keys, $row);
        }
    }

    /**
     * One object as camelCase keys and values.
     *
     * @return array<string, mixed>
     */
    public static function camelKeys(mixed $object): array
    {
        /** @var array<string, mixed> $object */
        return array_combine(array_map(self::camel(...), array_keys($object)), $object);
    }

    private static function camel(string $name): string
    {
        return lcfirst(str_replace('_', '', ucwords($name, '_')));
    }
}

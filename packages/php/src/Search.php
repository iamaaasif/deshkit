<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * Finds names. Places and post offices share these rules.
 *
 * @internal
 *
 * @phpstan-type Name array{text: string, official: bool, exact: string, bytes: string, tails: list<string>}
 * @phpstan-type Entry array{id: string, rank: int, names: list<Name>}
 */
final class Search
{
    private const MAX_QUERY = 100;
    private const KINDS = ['exact', 'alias', 'prefix', 'prefix', 'fuzzy'];

    /** @return array{exact: string, loose: string} */
    public static function query(string $query): array
    {
        if (Text::length($query) > self::MAX_QUERY) {
            throw new DeshkitException('invalid_argument', 'query must be at most ' . self::MAX_QUERY . ' characters');
        }

        return ['exact' => Text::nameKey($query), 'loose' => Text::searchKey($query)];
    }

    /**
     * @param list<string> $official
     * @param list<string> $others
     *
     * @return Entry
     */
    public static function entry(string $id, int $rank, array $official, array $others): array
    {
        $names = [];
        foreach ([...$official, ...$others] as $i => $name) {
            $words = preg_split('/[ (-]+/', $name) ?: [];
            $tails = [];
            for ($from = 1; $from < count($words); ++$from) {
                $tails[] = Text::nameKey(implode('', array_slice($words, $from)));
            }
            $names[] = [
                'text' => $name,
                'official' => $i < count($official),
                'exact' => Text::nameKey($name),
                'bytes' => self::bytes(Text::searchKey($name)),
                'tails' => $tails,
            ];
        }

        return ['id' => $id, 'rank' => $rank, 'names' => $names];
    }

    /**
     * Best matches first: by kind, then by number of edits, then by rank, then by id.
     *
     * @param iterable<Entry>                     $entries
     * @param array{exact: string, loose: string} $query
     *
     * @return list<array{id: string, match: 'exact'|'alias'|'prefix'|'fuzzy', name: string}>
     */
    public static function match(iterable $entries, array $query, int $limit): array
    {
        if ($query['exact'] === '') {
            return [];
        }
        $found = [];
        $rest = [];
        $whole = false;
        foreach ($entries as $entry) {
            $hit = self::hit($entry['names'], $query['exact']);
            if ($hit === null) {
                $rest[] = $entry;
                continue;
            }
            $whole = $whole || $hit[0] < 2;
            $found[] = [$hit[0], 0, $entry['rank'], $entry['id'], $hit[1]];
        }
        // Fuzzy matches are given only when no name is exactly the query.
        if ($query['loose'] !== '' && !$whole && count($found) < $limit) {
            $loose = self::bytes($query['loose']);
            foreach ($rest as $entry) {
                $best = self::closest($entry['names'], $loose);
                if ($best !== null) {
                    $found[] = [4, $best[0], $entry['rank'], $entry['id'], $best[1]];
                }
            }
        }
        usort($found, static fn(array $a, array $b): int => $a[0] <=> $b[0]
            ?: $a[1] <=> $b[1]
            ?: $a[2] <=> $b[2]
            ?: strcmp($a[3], $b[3]));

        return array_map(
            static fn(array $f): array => ['id' => $f[3], 'match' => self::KINDS[$f[0]], 'name' => $f[4]],
            array_slice($found, 0, $limit),
        );
    }

    /**
     * @param list<Name> $names
     *
     * @return ?array{int<0, 3>, string}
     */
    private static function hit(array $names, string $query): ?array
    {
        $best = null;
        foreach ($names as $name) {
            if (str_starts_with($name['exact'], $query)) {
                $tier = $name['exact'] !== $query ? 2 : ($name['official'] ? 0 : 1);
            } else {
                $tier = 4;
                foreach ($name['tails'] as $tail) {
                    if (str_starts_with($tail, $query)) {
                        $tier = 3;
                        break;
                    }
                }
                if ($tier === 4) {
                    continue;
                }
            }
            if ($best === null || $tier < $best[0]) {
                $best = [$tier, $name['text']];
            }
        }

        return $best;
    }

    /**
     * @param list<Name> $names
     *
     * @return ?array{int, string} number of edits and the name
     */
    private static function closest(array $names, string $query): ?array
    {
        $length = strlen($query);
        $max = $length < 4 ? 0 : ($length < 8 ? 1 : 2);
        $best = null;
        foreach ($names as $name) {
            if (abs(strlen($name['bytes']) - $length) > $max) {
                continue;
            }
            $edits = levenshtein($query, $name['bytes']);
            if ($edits <= $max && ($best === null || $edits < $best[0])) {
                $best = [$edits, $name['text']];
            }
        }

        return $best;
    }

    /** One byte for each character, because levenshtein() compares bytes. Keys have only a-z, 0-9 and Bangla. */
    private static function bytes(string $key): string
    {
        // The Bangla block, U+0980 to U+09FF, is E0 A6 80 to E0 A7 BF. The result is one byte from 80 to FF.
        return (string) preg_replace_callback(
            '/\xe0([\xa6\xa7])([\x80-\xbf])/',
            static fn(array $m): string => chr(ord($m[2]) + ($m[1] === "\xa7" ? 64 : 0)),
            $key,
        );
    }
}

<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * Divisions, districts, upazilas, city corporations and unions.
 *
 * @phpstan-import-type Entry from Search
 */
final class Geo
{
    public const LEVELS = ['division', 'district', 'city_corporation', 'upazila', 'union'];
    private const EARTH_KM = 6371.0088;

    /** @var array<string, array<string, Place>> by file, then by id */
    private static array $places = [];
    /** @var array<string, array<string, Place>> by file, then by BBS or ISO code */
    private static array $codes = [];
    /** @var array<string, array<string, list<Place>>> by file, then by id of the parent */
    private static array $children = [];
    /** @var ?list<Entry> */
    private static ?array $entries = null;

    /** Find a place by its Deshkit id, BBS code or ISO 3166-2 code: `ds-2019`, `2019` or `BD-08`. */
    public static function getPlace(string $code): Place
    {
        $key = Text::clean($code);
        // Unions are read only when they are needed: they are most of the data.
        foreach (['places', 'unions'] as $file) {
            $found = self::places($file)[strtolower($key)] ?? self::$codes[$file][strtoupper($key)] ?? null;
            if ($found !== null) {
                return $found;
            }
        }
        throw new DeshkitException('not_found', 'no place has the id or code given');
    }

    /**
     * The id of the district that a filter names, or null when there is no filter.
     *
     * @internal
     */
    public static function readDistrict(?string $id): ?string
    {
        if ($id === null) {
            return null;
        }
        $place = self::getPlace($id);
        if ($place->level !== 'district') {
            throw new DeshkitException('invalid_argument', 'district_id must be a district');
        }

        return $place->id;
    }

    /** @return list<Place> every current place of one level; with `$includeFormer` also those that no longer exist */
    public static function listPlaces(string $level, bool $includeFormer = false): array
    {
        Check::oneOf('level', $level, self::LEVELS);
        $places = self::places($level === 'union' ? 'unions' : 'places');

        return array_values(array_filter(
            $places,
            static fn(Place $p): bool => $p->level === $level && ($includeFormer || $p->isCurrent()),
        ));
    }

    /** @return list<Place> the places directly below, or all of one level below when `$level` is given */
    public static function children(string $id, ?string $level = null): array
    {
        $place = self::getPlace($id);
        if ($level !== null) {
            Check::oneOf('level', $level, self::LEVELS);
        }
        $own = self::$children['places'][$place->id] ?? [];
        if ($place->level === 'upazila') {
            self::places('unions');
            $own = [...$own, ...self::$children['unions'][$place->id] ?? []];
        }
        if ($level === null) {
            return $own;
        }
        $out = [];
        foreach ($own as $child) {
            array_push($out, ...($child->level === $level ? [$child] : self::children($child->id, $level)));
        }

        return $out;
    }

    /** @return list<Place> the places above, nearest first */
    public static function parents(string $id): array
    {
        $out = [];
        $above = self::getPlace($id)->parentId;
        while ($above !== null) {
            $place = self::getPlace($above);
            $out[] = $place;
            $above = $place->parentId;
        }

        return $out;
    }

    /**
     * Search by name in Bangla or English. Former names, other spellings and small mistakes are found too.
     *
     * @return list<PlaceMatch>
     */
    public static function searchPlaces(
        string $query,
        ?string $level = null,
        ?string $withinId = null,
        int $limit = 10,
    ): array {
        if ($level !== null) {
            Check::oneOf('level', $level, self::LEVELS);
        }
        Check::whole('limit', $limit, 1, 100);
        $keys = Search::query($query);
        $entries = self::entries();
        if ($level !== null) {
            $rank = array_search($level, self::LEVELS, true);
            $entries = array_filter($entries, static fn(array $e): bool => $e['rank'] === $rank);
        }
        if ($withinId !== null) {
            $inside = self::getPlace($withinId)->id;
            $entries = array_filter($entries, static fn(array $e): bool => in_array(
                $inside,
                array_map(static fn(Place $p): string => $p->id, self::parents($e['id'])),
                true,
            ));
        }

        return array_map(
            static fn(array $m): PlaceMatch => new PlaceMatch(
                self::getPlace($m['id']),
                self::parents($m['id']),
                $m['match'],
                $m['name'],
            ),
            Search::match($entries, $keys, $limit),
        );
    }

    /**
     * The upazila or city corporation whose centre point is nearest, or the nearest place of `$level`. Near a border
     * this can be the neighbour of the place the point is in; use the boundaries when that matters.
     */
    public static function nearestPlace(float $lat, float $lon, ?string $level = null): NearestPlace
    {
        if ($level !== null) {
            Check::oneOf('level', $level, self::LEVELS);
        }
        // A box around Bangladesh, with a little room for the coast and the border.
        if (!($lat >= 20.3 && $lat <= 26.9 && $lon >= 87.8 && $lon <= 92.9)) {
            throw new DeshkitException('out_of_range', 'the point is not in Bangladesh');
        }
        $best = null;
        $least = INF;
        // Cities are not in an upazila, so upazilas and city corporations together cover the country.
        foreach ($level === null ? ['upazila', 'city_corporation'] : [$level] as $name) {
            foreach (self::listPlaces($name) as $place) {
                if ($place->lat === null || $place->lon === null) {
                    continue;
                }
                $km = self::distanceKm($lat, $lon, $place->lat, $place->lon);
                if ($km < $least) {
                    [$best, $least] = [$place, $km];
                }
            }
        }
        \assert($best !== null);

        return new NearestPlace($best, self::parents($best->id), floor($least * 10 + 0.5) / 10);
    }

    private static function distanceKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $a = sin(deg2rad($lat2 - $lat1) / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin(deg2rad($lon2 - $lon1) / 2) ** 2;

        return 2 * self::EARTH_KM * asin(sqrt($a));
    }

    /** @return array<string, Place> */
    private static function places(string $file): array
    {
        if (!isset(self::$places[$file])) {
            $aliases = [];
            foreach (Data::rows(Data::load('aliases')) as ['id' => $id, 'name' => $name, 'lang' => $lang, 'kind' => $kind]) {
                // @phpstan-ignore argument.type, argument.type, argument.type, offsetAccess.invalidOffset
                $aliases[$id][] = new Alias($name, $lang, $kind);
            }
            self::$places[$file] = self::$codes[$file] = self::$children[$file] = [];
            foreach (Data::rows(Data::load($file)) as $row) {
                \assert(is_string($row['id']));
                $row['aliases'] = $aliases[$row['id']] ?? [];
                // @phpstan-ignore argument.type (the pipeline checks these files against their schemas)
                $place = new Place(...$row);
                self::$places[$file][$place->id] = $place;
                foreach ([$place->bbsCode, $place->isoCode] as $code) {
                    if ($code !== null) {
                        self::$codes[$file][$code] = $place;
                    }
                }
                if ($place->parentId !== null && $place->isCurrent()) {
                    self::$children[$file][$place->parentId][] = $place;
                }
            }
        }

        return self::$places[$file];
    }

    /** @return list<Entry> */
    private static function entries(): array
    {
        if (self::$entries === null) {
            self::$entries = [];
            foreach ([...self::places('places'), ...self::places('unions')] as $place) {
                if ($place->isCurrent()) {
                    self::$entries[] = Search::entry(
                        $place->id,
                        (int) array_search($place->level, self::LEVELS, true),
                        [$place->nameEn, $place->nameBn],
                        array_map(static fn(Alias $a): string => $a->name, $place->aliases),
                    );
                }
            }
        }

        return self::$entries;
    }
}

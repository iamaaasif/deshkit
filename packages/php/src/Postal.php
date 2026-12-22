<?php

declare(strict_types=1);

namespace Deshkit;

/**
 * Postcodes and post offices.
 *
 * @phpstan-import-type Entry from Search
 */
final class Postal
{
    /** @var ?array<string, non-empty-list<PostOffice>> by postcode */
    private static ?array $offices = null;
    /** @var ?list<Entry> */
    private static ?array $entries = null;

    /** The post offices of a postcode, such as `1000` or `১০০০`. */
    public static function lookupPostcode(string $code): PostcodeResult
    {
        $postcode = Text::clean($code);
        if (preg_match('/\A[0-9]{4}\z/', $postcode) !== 1) {
            throw new DeshkitException('invalid_argument', 'a postcode has 4 digits');
        }
        $offices = self::offices()[$postcode] ?? null;
        if ($offices === null) {
            throw new DeshkitException('not_found', "no post office has the postcode {$postcode}");
        }

        return new PostcodeResult($postcode, $offices);
    }

    /** @return list<PostOffice> every post office, or those of one district */
    public static function postOffices(?string $districtId = null): array
    {
        $district = self::district($districtId);
        $offices = array_merge(...array_values(self::offices()));

        return array_values(array_filter(
            $offices,
            static fn(PostOffice $o): bool => $district === null || $o->districtId === $district,
        ));
    }

    private static function district(?string $id): ?string
    {
        if ($id === null) {
            return null;
        }
        $place = Geo::getPlace($id);
        if ($place->level !== 'district') {
            throw new DeshkitException('invalid_argument', 'district_id must be a district');
        }

        return $place->id;
    }

    /** @internal */
    public static function exists(string $postcode): bool
    {
        return isset(self::offices()[$postcode]);
    }

    /**
     * Search by post office, postal thana, upazila, city or district, or by the first digits of a postcode.
     *
     * @return list<PostOfficeMatch>
     */
    public static function searchPostOffices(string $query, ?string $districtId = null, int $limit = 10): array
    {
        Check::whole('limit', $limit, 1, 100);
        $keys = Search::query($query);
        $entries = self::entries();
        $district = self::district($districtId);
        if ($district !== null) {
            $entries = array_filter(
                $entries,
                static fn(array $e): bool => self::offices()[$e['id']][0]->districtId === $district,
            );
        }
        $digits = $keys['exact'];
        if (preg_match('/\A[0-9]+\z/', $digits) === 1) {
            $found = array_filter($entries, static fn(array $e): bool => str_starts_with($e['id'], $digits));

            return array_map(
                static fn(array $e): PostOfficeMatch => new PostOfficeMatch(
                    self::offices()[$e['id']][0],
                    $e['id'] === $digits ? 'exact' : 'prefix',
                    $e['id'],
                ),
                array_slice($found, 0, $limit),
            );
        }

        return array_map(
            static fn(array $m): PostOfficeMatch => new PostOfficeMatch(self::offices()[$m['id']][0], $m['match'], $m['name']),
            Search::match($entries, $keys, $limit),
        );
    }

    /** @return array<string, non-empty-list<PostOffice>> */
    private static function offices(): array
    {
        if (self::$offices === null) {
            self::$offices = [];
            foreach (Data::rows(Data::load('post_offices')) as $row) {
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                $office = new PostOffice(...$row);
                self::$offices[$office->postcode][] = $office;
            }
        }

        return self::$offices;
    }

    /** @return list<Entry> */
    private static function entries(): array
    {
        if (self::$entries === null) {
            self::$entries = [];
            foreach (self::offices() as $postcode => [$office]) {
                // The offices have English names only. The names of the upazila or city and of the district help to
                // find them in Bangla, and by both old and new names.
                $area = Geo::getPlace($office->upazilaId ?? $office->cityCorporationId ?? $office->districtId);
                $others = [$office->thana];
                foreach ([$area, ...Geo::parents($area->id)] as $place) {
                    if ($place->level !== 'division') {
                        $aliases = array_map(static fn(Alias $a): string => $a->name, $place->aliases);
                        array_push($others, $place->nameEn, $place->nameBn, ...$aliases);
                    }
                }
                self::$entries[] = Search::entry((string) $postcode, 0, [$office->nameEn], $others);
            }
        }

        return self::$entries;
    }
}

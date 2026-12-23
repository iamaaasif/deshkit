<?php

declare(strict_types=1);

namespace Deshkit;

/** Public and bank holidays, and working days. */
final class Holidays
{
    private const CATEGORIES = ['general', 'executive_order', 'optional', 'bank', 'special'];
    private const KINDS = ['government', 'bank'];

    /** @var ?array<int, array<string, list<Holiday>>> by year, then by date */
    private static ?array $years = null;

    /** @return list<int> the years with holiday data */
    public static function years(): array
    {
        return array_keys(self::load());
    }

    /**
     * Holidays of a year, by date. `$regionId` is the id of a district or of a place inside one, and leaves out the holidays of
     * other districts. Without it the list includes those of single districts; see `regions`.
     *
     * @return list<Holiday>
     */
    public static function list(
        int $year,
        ?string $category = null,
        ?string $regionId = null,
        string|\DateTimeInterface|null $start = null,
        string|\DateTimeInterface|null $end = null,
        bool $includeCancelled = false,
    ): array {
        Check::whole('year', $year, 1, 9999);
        if ($category !== null) {
            Check::oneOf('category', $category, self::CATEGORIES);
        }
        $district = self::districtOf($regionId);
        $first = $start === null ? '' : Calendar::parseDate($start)->format('Y-m-d');
        $last = $end === null ? '9999-12-31' : Calendar::parseDate($end)->format('Y-m-d');

        return array_values(array_filter(
            array_merge(...array_values(self::ofYear($year))),
            static fn(Holiday $h): bool => ($category === null || $h->category === $category)
                && ($district === null || $h->appliesTo($district))
                && $h->date >= $first
                && $h->date <= $last
                && ($includeCancelled || $h->status !== 'cancelled'),
        ));
    }

    /** Whether offices or banks are closed for a holiday. Weekends are not holidays. */
    public static function isHoliday(
        string|\DateTimeInterface $date,
        string $kind = 'government',
        ?string $regionId = null,
    ): bool {
        Check::oneOf('kind', $kind, self::KINDS);
        $district = self::districtOf($regionId);

        return self::closed(Calendar::parseDate($date), $kind, $district);
    }

    /** Whether government offices or banks are open: not Friday, Saturday or a holiday. */
    public static function isWorkingDay(
        string|\DateTimeInterface $date,
        string $kind = 'government',
        ?string $regionId = null,
    ): bool {
        Check::oneOf('kind', $kind, self::KINDS);
        $district = self::districtOf($regionId);

        return self::works(Calendar::parseDate($date), $kind, $district);
    }

    /** Move by a number of working days, forward or back. 0 gives the same date. */
    public static function addWorkingDays(
        string|\DateTimeInterface $date,
        int $days,
        string $kind = 'government',
        ?string $regionId = null,
    ): string {
        Check::oneOf('kind', $kind, self::KINDS);
        $district = self::districtOf($regionId);
        $day = Calendar::parseDate($date);
        Check::whole('days', $days, -5000, 5000);
        for ($left = abs($days); $left > 0;) {
            $day = $day->modify($days < 0 ? '-1 day' : '+1 day');
            $left -= (int) self::works($day, $kind, $district);
        }

        return $day->format('Y-m-d');
    }

    private static function works(\DateTimeImmutable $day, string $kind, ?string $district): bool
    {
        $closed = self::closed($day, $kind, $district);
        /** @var list<array{string, list<string>, list<string>}> $extra */
        $extra = Data::load('holidays')['working_days'];
        foreach ($extra as [$date, $opens]) {
            if ($date === $day->format('Y-m-d') && in_array($kind, $opens, true)) {
                return true;
            }
        }

        return !in_array($day->format('N'), ['5', '6'], true) && !$closed;
    }

    private static function closed(\DateTimeImmutable $day, string $kind, ?string $district): bool
    {
        foreach (self::ofYear((int) $day->format('Y'))[$day->format('Y-m-d')] ?? [] as $holiday) {
            if (in_array($kind, $holiday->closes, true) && $holiday->appliesTo($district)) {
                return true;
            }
        }

        return false;
    }

    /** The district a region is in. The id of a place inside one starts with its code; the rest is not looked up. */
    private static function districtOf(?string $regionId): ?string
    {
        if ($regionId === null) {
            return null;
        }
        /** @var array{districts: list<string>, uncoded: array<string, string>} $data */
        $data = Data::load('holidays');
        $id = strtolower(Text::clean($regionId));
        $coded = preg_match('/\A(?|ds-([0-9]{4})|(?:up|cc|un)-([0-9]{4})[0-9]{4})\z/', $id, $m) === 1;
        $district = $coded ? "ds-{$m[1]}" : $data['uncoded'][$id] ?? null;
        if (in_array($district, $data['districts'], true)) {
            return $district;
        }
        if (str_starts_with($id, 'dv-')) {
            throw new DeshkitException('invalid_argument', 'region_id must be a district or a place inside one');
        }
        throw new DeshkitException('not_found', 'no place has the region_id given');
    }

    /** @return array<string, list<Holiday>> by date */
    private static function ofYear(int $year): array
    {
        $years = self::load();
        if (!isset($years[$year])) {
            $covered = array_key_first($years) . ' to ' . array_key_last($years);
            throw new DeshkitException('year_not_covered', "there is no holiday data for {$year}; it covers {$covered}");
        }

        return $years[$year];
    }

    /** @return array<int, array<string, list<Holiday>>> */
    private static function load(): array
    {
        if (self::$years === null) {
            /** @var array{years: list<int>, names: array<string, array{string, string}>} $data */
            $data = Data::load('holidays');
            self::$years = array_fill_keys($data['years'], []);
            foreach (Data::rows($data) as $row) {
                \assert(is_string($row['key']));
                [$en, $bn] = $data['names'][$row['key']];
                $row += ['nameEn' => $en, 'nameBn' => $bn];
                // @phpstan-ignore argument.type (the pipeline checks this file against its schema)
                $holiday = new Holiday(...$row);
                self::$years[(int) substr($holiday->date, 0, 4)][$holiday->date][] = $holiday;
            }
        }

        return self::$years;
    }
}

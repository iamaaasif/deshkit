<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class Holiday
{
    /**
     * @param string                                                                     $date          `YYYY-MM-DD`
     * @param string                                                                     $key           the same for a holiday every year, such as `victory_day`
     * @param 'general'|'executive_order'|'optional'|'bank'|'special'                    $category
     * @param 'muslim'|'hindu'|'christian'|'buddhist'|'ethnic_minorities'|null           $community     for optional holidays: whose holiday it is
     * @param list<string>                                                               $regions       districts it applies to; empty for the whole country
     * @param list<'government'|'bank'>                                                  $closes        who closes; empty for optional and cancelled holidays
     * @param bool                                                                       $lunar         the date depends on the moon and can still move while the status is `scheduled`
     * @param 'scheduled'|'confirmed'|'changed'|'cancelled'                              $status
     * @param ?string                                                                    $scheduledDate the date first announced, when it was changed
     * @param bool                                                                       $verified      false: known only from news reports
     * @param list<string>                                                               $documents     the official notices behind it
     */
    public function __construct(
        public string $date,
        public string $key,
        public string $nameEn,
        public string $nameBn,
        public string $category,
        public ?string $community,
        public array $regions,
        public array $closes,
        public bool $lunar,
        public string $status,
        public ?string $scheduledDate,
        public bool $verified,
        public array $documents,
    ) {}

    public function appliesTo(?string $districtId): bool
    {
        return $this->regions === [] || in_array($districtId, $this->regions, true);
    }
}

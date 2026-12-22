<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class AreaCode
{
    /**
     * @param 'area'|'zone'|'pstn'|'ip_telephony' $type        an old area code, one of the zones that replaced them, a
     *                                                         private operator, or an IP telephony provider
     * @param list<string>                        $districtIds
     * @param 'active'|'old'|'unconfirmed'        $status
     */
    public function __construct(
        public string $code,
        public string $type,
        public string $name,
        public array $districtIds,
        public ?string $upazilaId,
        public string $status,
    ) {}
}

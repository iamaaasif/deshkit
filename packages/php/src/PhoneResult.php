<?php

declare(strict_types=1);

namespace Deshkit;

final readonly class PhoneResult
{
    /**
     * @param bool                                                             $valid            the number has the right form; it says nothing about whether it is in use
     * @param 'empty'|'characters'|'country_code'|'length'|'prefix'|null       $reason           why it is not valid
     * @param 'mobile'|'landline'|'ip_telephony'|null                          $type
     * @param ?string                                                          $originalOperator the operator the prefix was given to; people can keep a number when they change operator
     */
    public function __construct(
        public bool $valid,
        public ?string $reason = null,
        public ?string $type = null,
        public ?string $e164 = null,
        public ?string $national = null,
        public ?string $originalOperator = null,
        public ?AreaCode $area = null,
    ) {}
}

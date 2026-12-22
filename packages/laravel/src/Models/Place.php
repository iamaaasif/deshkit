<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A division, district, city corporation, upazila or union.
 *
 * @property string  $id
 * @property ?string $bbs_code
 * @property ?string $iso_code
 * @property string  $level
 * @property string  $name_en
 * @property string  $name_bn
 * @property ?string $parent_id
 * @property ?float  $lat
 * @property ?float  $lon
 * @property ?float  $area_sqkm
 * @property ?string $website
 * @property ?string $valid_from
 * @property ?string $valid_to
 * @property ?string $replaced_by
 */
class Place extends Model
{
    public $incrementing = false;
    public $timestamps = false;
    protected $keyType = 'string';
    protected $guarded = [];

    public function getTable(): string
    {
        return config()->string('deshkit.tables.places');
    }

    /** @return BelongsTo<self, $this> */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /** @return HasMany<self, $this> */
    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    /** @return HasMany<Alias, $this> */
    public function aliases(): HasMany
    {
        return $this->hasMany(Alias::class, 'place_id');
    }

    /**
     * Only places that still exist.
     *
     * @param Builder<self> $query
     */
    public function scopeCurrent(Builder $query): void
    {
        $query->whereNull('valid_to')->whereNull('replaced_by');
    }

    /**
     * @param Builder<self>                                              $query
     * @param 'division'|'district'|'city_corporation'|'upazila'|'union' $level
     */
    public function scopeLevel(Builder $query, string $level): void
    {
        $query->where('level', $level);
    }
}

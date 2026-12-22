<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string  $postcode
 * @property string  $name_en
 * @property string  $thana               a postal area, not always an upazila
 * @property string  $district_id
 * @property ?string $upazila_id
 * @property ?string $city_corporation_id
 * @property string  $link_method
 * @property float   $lat
 * @property float   $lon
 */
class PostOffice extends Model
{
    public $timestamps = false;
    protected $guarded = [];

    public function getTable(): string
    {
        return config()->string('deshkit.tables.post_offices');
    }

    /** @return BelongsTo<Place, $this> */
    public function district(): BelongsTo
    {
        return $this->belongsTo(Place::class, 'district_id');
    }

    /** @return BelongsTo<Place, $this> */
    public function upazila(): BelongsTo
    {
        return $this->belongsTo(Place::class, 'upazila_id');
    }

    /** @return BelongsTo<Place, $this> */
    public function cityCorporation(): BelongsTo
    {
        return $this->belongsTo(Place::class, 'city_corporation_id');
    }
}

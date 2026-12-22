<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Another name of a place, such as a former one.
 *
 * @property string $place_id
 * @property string $name
 * @property string $lang
 * @property string $kind
 */
class Alias extends Model
{
    public $timestamps = false;
    protected $guarded = [];

    public function getTable(): string
    {
        return config()->string('deshkit.tables.aliases');
    }

    /** @return BelongsTo<Place, $this> */
    public function place(): BelongsTo
    {
        return $this->belongsTo(Place::class, 'place_id');
    }
}

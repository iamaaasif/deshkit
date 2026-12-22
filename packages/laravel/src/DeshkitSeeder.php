<?php

declare(strict_types=1);

namespace Deshkit\Laravel;

use Deshkit\Deshkit;
use Deshkit\Laravel\Models\Alias;
use Deshkit\Laravel\Models\Place;
use Deshkit\Laravel\Models\PostOffice;
use Deshkit\Place as PlaceData;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;

/**
 * Fill the tables: `php artisan db:seed --class="Deshkit\Laravel\DeshkitSeeder"`. Run it again after an update of
 * Deshkit. It updates rows and adds new ones, and never deletes any, so your own foreign keys stay valid.
 */
final class DeshkitSeeder extends Seeder
{
    public function run(): void
    {
        Place::query()->getConnection()->transaction(function (): void {
            // Parents first, for the foreign keys.
            foreach (['division', 'district', 'city_corporation', 'upazila', 'union'] as $level) {
                $places = Deshkit::listPlaces($level, includeFormer: true);
                $this->save(new Place(), array_map(self::place(...), $places), ['id']);
                $this->save(new Alias(), array_merge(...array_map(self::aliases(...), $places)), ['place_id', 'name']);
            }
            $offices = array_map(static fn(\Deshkit\PostOffice $o): array => [
                'postcode' => $o->postcode,
                'name_en' => $o->nameEn,
                'thana' => $o->thana,
                'district_id' => $o->districtId,
                'upazila_id' => $o->upazilaId,
                'city_corporation_id' => $o->cityCorporationId,
                'link_method' => $o->linkMethod,
                'lat' => $o->lat,
                'lon' => $o->lon,
            ], Deshkit::postOffices());
            $this->save(new PostOffice(), $offices, ['postcode', 'name_en']);
        });
    }

    /**
     * @param list<array<string, string|float|null>> $rows
     * @param list<string>                           $key
     */
    private function save(Model $model, array $rows, array $key): void
    {
        foreach (array_chunk($rows, 200) as $chunk) {
            $model->newQuery()->upsert($chunk, $key);
        }
    }

    /** @return array<string, string|float|null> */
    private static function place(PlaceData $p): array
    {
        return [
            'id' => $p->id,
            'bbs_code' => $p->bbsCode,
            'iso_code' => $p->isoCode,
            'level' => $p->level,
            'name_en' => $p->nameEn,
            'name_bn' => $p->nameBn,
            'parent_id' => $p->parentId,
            'lat' => $p->lat,
            'lon' => $p->lon,
            'area_sqkm' => $p->areaSqkm,
            'website' => $p->website,
            'valid_from' => $p->validFrom,
            'valid_to' => $p->validTo,
            'replaced_by' => $p->replacedBy,
        ];
    }

    /** @return list<array<string, string>> */
    private static function aliases(PlaceData $p): array
    {
        return array_map(static fn(\Deshkit\Alias $a): array => [
            'place_id' => $p->id,
            'name' => $a->name,
            'lang' => $a->lang,
            'kind' => $a->kind,
        ], $p->aliases);
    }
}

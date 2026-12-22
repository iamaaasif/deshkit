<?php

declare(strict_types=1);

namespace Deshkit\Laravel\Tests;

use Deshkit\Laravel\DeshkitSeeder;
use Deshkit\Laravel\Models\Alias;
use Deshkit\Laravel\Models\Place;
use Deshkit\Laravel\Models\PostOffice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;

final class DatabaseTest extends TestCase
{
    use RefreshDatabase;

    protected function defineDatabaseMigrations(): void
    {
        $this->loadMigrationsFrom(__DIR__ . '/../database/migrations');
    }

    public function test_seeding_twice_gives_the_same_rows(): void
    {
        $this->seed(DeshkitSeeder::class);
        $counts = [Place::count(), Alias::count(), PostOffice::count()];
        self::assertSame(8, Place::level('division')->count());
        self::assertSame(64, Place::level('district')->count());
        self::assertSame(1349, $counts[2]);

        Place::whereKey('ds-2019')->update(['name_en' => 'Old name']);
        $this->seed(DeshkitSeeder::class);
        self::assertSame($counts, [Place::count(), Alias::count(), PostOffice::count()]);
        self::assertSame('Cumilla', Place::findOrFail('ds-2019')->name_en);
    }

    public function test_models_lead_to_each_other(): void
    {
        $this->seed(DeshkitSeeder::class);
        $cumilla = Place::findOrFail('ds-2019');
        self::assertSame('Chattogram', $cumilla->parent?->name_en);
        self::assertSame(['Comilla'], $cumilla->aliases->pluck('name')->all());
        self::assertGreaterThan(10, $cumilla->children()->level('upazila')->count());
        self::assertSame('Dhaka', PostOffice::where('postcode', '1207')->firstOrFail()->district?->name_en);
        self::assertSame(15, Place::level('union')->count() - Place::current()->level('union')->count());
    }

    public function test_the_migration_can_be_undone_and_uses_the_names_in_the_config(): void
    {
        $migration = require __DIR__ . '/../database/migrations/2026_01_01_000000_create_deshkit_tables.php';
        $migration->down();
        self::assertFalse(Schema::hasTable('bd_places'));
        config()->set('deshkit.tables.places', 'my_places');
        $migration->up();
        self::assertTrue(Schema::hasTable('my_places'));
        self::assertSame('my_places', (new Place())->getTable());
    }
}

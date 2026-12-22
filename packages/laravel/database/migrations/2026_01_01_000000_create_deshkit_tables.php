<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        $places = config()->string('deshkit.tables.places');
        Schema::create($places, static function (Blueprint $table) use ($places): void {
            $table->string('id', 16)->primary();
            $table->string('bbs_code', 8)->nullable()->index();
            $table->string('iso_code', 8)->nullable()->index();
            $table->string('level', 20)->index();
            $table->string('name_en', 100)->index();
            $table->string('name_bn', 100)->index();
            $table->string('parent_id', 16)->nullable()->index();
            $table->double('lat')->nullable();
            $table->double('lon')->nullable();
            $table->double('area_sqkm')->nullable();
            $table->string('website')->nullable();
            $table->date('valid_from')->nullable();
            $table->date('valid_to')->nullable();
            $table->string('replaced_by', 16)->nullable();
            $table->foreign('parent_id')->references('id')->on($places);
        });
        Schema::create(config()->string('deshkit.tables.aliases'), static function (Blueprint $table) use ($places): void {
            $table->id();
            $table->string('place_id', 16);
            $table->string('name', 100)->index();
            $table->string('lang', 2);
            $table->string('kind', 20);
            $table->unique(['place_id', 'name']);
            $table->foreign('place_id')->references('id')->on($places);
        });
        Schema::create(config()->string('deshkit.tables.post_offices'), static function (Blueprint $table) use ($places): void {
            $table->id();
            $table->string('postcode', 4);
            $table->string('name_en', 100);
            $table->string('thana', 100);
            $table->string('district_id', 16);
            $table->string('upazila_id', 16)->nullable();
            $table->string('city_corporation_id', 16)->nullable();
            $table->string('link_method', 20);
            $table->double('lat');
            $table->double('lon');
            $table->unique(['postcode', 'name_en']);
            $table->foreign('district_id')->references('id')->on($places);
            $table->foreign('upazila_id')->references('id')->on($places);
            $table->foreign('city_corporation_id')->references('id')->on($places);
        });
    }

    public function down(): void
    {
        foreach (['post_offices', 'aliases', 'places'] as $table) {
            Schema::dropIfExists(config()->string("deshkit.tables.{$table}"));
        }
    }
};

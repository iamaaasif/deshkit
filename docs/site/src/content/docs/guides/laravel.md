---
title: "Laravel"
description: "Validation rules, Blade directives and tables for Laravel"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

Bangladesh for Laravel 12 and 13: validation rules, Blade directives, and tables of places and post offices.

```sh
composer require deshkit/laravel
```

## Validation

<!-- not run: needs a Laravel app; packages/laravel/tests covers it -->
```php
$request->validate([
    'phone' => ['required', 'bd_phone:mobile'],
    'nid' => ['nullable', 'bd_nid'],
    'postcode' => ['required', 'bd_postcode'],
]);
```

The rules are `bd_phone` (with `mobile`, `landline` or `ip_telephony`), `bd_nid`, `bd_birth_registration`, `bd_etin`, `bd_bin` and
`bd_postcode`. They have messages in English and Bangla, and accept Bangla digits. They check the form, not whether a number exists.

## Blade

```blade
@taka($order->total)          {{-- ৳12,34,567.50 --}}
@banglaDate($order->date)     {{-- ১ বৈশাখ ১৪৩৩ --}}
@banglaDigits($order->number) {{-- ১২৩ --}}
```

`taka()`, `bangla_date()` and `bangla_digits()` do the same in PHP code. For today, give `now('Asia/Dhaka')`: a
server on UTC is a day behind until 6 in the morning.

## Tables

```sh
php artisan migrate
php artisan db:seed --class="Deshkit\Laravel\DeshkitSeeder"
```

This fills `bd_places`, `bd_place_aliases` and `bd_post_offices`. Run the seeder again after each update of `deshkit/deshkit`: it
changes what is there and deletes nothing. To use other table names, publish the settings first:
`php artisan vendor:publish --tag=deshkit-config`.

A list of districts and upazilas for a form:

<!-- not run: needs a Laravel app; packages/laravel/tests covers it -->
```php
use Deshkit\Laravel\Models\Place;

$districts = Place::where('level', 'district')->orderBy('name_en')->get();
$upazilas = Place::where('level', 'upazila')->where('parent_id', $request->district_id)->get();
```

Everything else is in `Deshkit\Deshkit`. Code: MIT. Data: CC BY 4.0.

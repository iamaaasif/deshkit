<?php

// Add these lines to routes/web.php.

use App\Http\Controllers\AddressController;
use Illuminate\Support\Facades\Route;

Route::get('/address', [AddressController::class, 'create'])->name('address.create');
Route::post('/address', [AddressController::class, 'store'])->name('address.store');
Route::get('/districts/{district}/upazilas', [AddressController::class, 'upazilas'])->name('districts.upazilas');

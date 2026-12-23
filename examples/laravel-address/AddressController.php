<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use Deshkit\Laravel\Models\Place;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** An address form for Bangladesh. Needs the tables of deshkit/laravel: see "Tables" in its README. */
final class AddressController
{
    public function create(): View
    {
        return view('address', [
            'districts' => Place::query()->current()->level('district')->orderBy('name_en')->get(),
            // After a mistake in the form, the second list must be there again.
            'upazilas' => $this->below((string) old('district_id')),
        ]);
    }

    public function upazilas(string $district): JsonResponse
    {
        return response()->json($this->below($district))->setPublic()->setMaxAge(86400);
    }

    public function store(Request $request): RedirectResponse
    {
        $address = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'bd_phone:mobile'],
            'district_id' => ['required', Rule::exists(Place::class, 'id')->where('level', 'district')],
            // The browser may send anything, so check that the second choice belongs to the first.
            'upazila_id' => ['required', Rule::in($this->below((string) $request->string('district_id'))->pluck('id'))],
            'postcode' => ['nullable', 'bd_postcode'],
        ]);

        // Save $address here. Keep the ids: they stay the same when a name changes.
        return redirect()->route('address.create')->with('saved', $address);
    }

    /** @return \Illuminate\Support\Collection<int, Place> The upazilas and city corporations of a district. */
    private function below(string $district): \Illuminate\Support\Collection
    {
        return Place::query()->current()->where('parent_id', $district)
            ->whereIn('level', ['upazila', 'city_corporation'])
            ->orderBy('name_en')->get(['id', 'name_en', 'name_bn'])->toBase();
    }
}

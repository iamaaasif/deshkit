<form method="post" action="{{ route('address.store') }}">
    @csrf
    <label>Name <input name="name" value="{{ old('name') }}" required></label>
    @error('name') <p role="alert">{{ $message }}</p> @enderror

    <label>Mobile <input name="phone" value="{{ old('phone') }}" inputmode="tel" required></label>
    @error('phone') <p role="alert">{{ $message }}</p> @enderror

    <label>District
        <select name="district_id" id="district" data-url="{{ route('districts.upazilas', 'DISTRICT') }}" required>
            <option value="">—</option>
            @foreach ($districts as $district)
                <option value="{{ $district->id }}" @selected(old('district_id') === $district->id)>{{ $district->name_en }} · {{ $district->name_bn }}</option>
            @endforeach
        </select>
    </label>
    @error('district_id') <p role="alert">{{ $message }}</p> @enderror

    <label>Upazila or city corporation
        <select name="upazila_id" id="upazila" required>
            <option value="">—</option>
            @foreach ($upazilas as $upazila)
                <option value="{{ $upazila->id }}" @selected(old('upazila_id') === $upazila->id)>{{ $upazila->name_en }} · {{ $upazila->name_bn }}</option>
            @endforeach
        </select>
    </label>
    @error('upazila_id') <p role="alert">{{ $message }}</p> @enderror

    <label>Postcode <input name="postcode" value="{{ old('postcode') }}" inputmode="numeric"></label>
    @error('postcode') <p role="alert">{{ $message }}</p> @enderror

    <button>Save</button>
</form>
<script>
    const district = document.getElementById('district');
    const upazila = document.getElementById('upazila');
    district.addEventListener('change', async () => {
        const chosen = district.value;
        upazila.length = 1; // keep only the empty choice
        if (!chosen) return;
        const places = await (await fetch(district.dataset.url.replace('DISTRICT', chosen))).json();
        if (chosen !== district.value) return; // another district was chosen while this one loaded
        for (const place of places) upazila.add(new Option(`${place.name_en} · ${place.name_bn}`, place.id));
    });
</script>

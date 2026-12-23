'use client'; // for Next.js

import { children, listPlaces, type Place } from 'deshkit/geo';
import { useId, useState } from 'react';

const districts = listPlaces('district').sort((a, b) => a.nameEn.localeCompare(b.nameEn));

const label = (place: Place, lang: 'en' | 'bn'): string => (lang === 'bn' ? place.nameBn : null) || place.nameEn;

/**
 * Two lists: the district, and the upazilas and city corporations in it. The form sends their Deshkit ids as
 * `district_id` and `upazila_id`. Store these ids: they stay the same when a name changes.
 */
export function AddressSelect({ lang = 'en' }: { lang?: 'en' | 'bn' }): React.JSX.Element {
  const id = useId();
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const below = district ? children(district) : [];
  return (
    <>
      <label htmlFor={`${id}-district`}>{lang === 'bn' ? 'জেলা' : 'District'}</label>
      <select
        id={`${id}-district`}
        name="district_id"
        required
        value={district}
        onChange={(event) => {
          setDistrict(event.target.value);
          setUpazila(''); // the old upazila is not in the new district
        }}
      >
        <option value="">—</option>
        {districts.map((place) => (
          <option key={place.id} value={place.id}>
            {label(place, lang)}
          </option>
        ))}
      </select>
      <label htmlFor={`${id}-upazila`}>{lang === 'bn' ? 'উপজেলা বা সিটি কর্পোরেশন' : 'Upazila or city corporation'}</label>
      <select
        id={`${id}-upazila`}
        name="upazila_id"
        required
        disabled={!district}
        value={upazila}
        onChange={(event) => setUpazila(event.target.value)}
      >
        <option value="">—</option>
        {below.map((place) => (
          <option key={place.id} value={place.id}>
            {label(place, lang)}
          </option>
        ))}
      </select>
    </>
  );
}

import { listPlaces } from 'deshkit';
import { describe, expect, it } from 'vitest';
import { geojson, type MapLevel, placeAt, topology } from '../src/index.ts';

describe('files', () => {
  it.each([
    ['divisions', 8],
    ['districts', 64],
    ['upazilas', 507],
  ] as [MapLevel, number][])('%s', (level, count) => {
    for (const detail of ['small', 'medium'] as const) {
      const { features } = geojson(level, detail);
      expect(features).toHaveLength(count);
      expect(topology(level, detail).objects[level]?.geometries.map((g) => g.id)).toEqual(features.map((f) => f.id));
      for (const ring of features.flatMap((f) => f.geometry.coordinates.flat())) {
        expect(ring.length).toBeGreaterThan(3);
        expect(ring[0]).toEqual(ring.at(-1));
      }
    }
  });

  it('gives a copy, so that a change does not reach the next caller', () => {
    topology('divisions').arcs.length = 0;
    expect(topology('divisions').arcs.length).toBeGreaterThan(0);
  });

  it('refuses unknown names', () => {
    expect(() => topology('unions' as MapLevel)).toThrow(RangeError);
    expect(() => topology('toString' as MapLevel)).toThrow(RangeError);
    expect(() => topology('divisions', 'large' as 'small')).toThrow(RangeError);
  });
});

describe('placeAt', () => {
  it('finds each upazila and city corporation from its own centre', () => {
    const mapped = new Set(geojson('upazilas').features.map((f) => f.id));
    const places = [...listPlaces('upazila'), ...listPlaces('city_corporation')].filter((p) => mapped.has(p.id));
    expect(places).toHaveLength(507);
    const wrong = places.filter((p) => placeAt(p.lat as number, p.lon as number) !== p.id).map((p) => p.id);
    expect(wrong).toEqual([]);
  });

  it('answers null outside the country', () => {
    expect(placeAt(22.57, 88.36)).toBeNull(); // Kolkata
    expect(placeAt(0, 0)).toBeNull();
    expect(placeAt(-91, 500)).toBeNull();
  });

  it('refuses what is not a number', () => {
    expect(() => placeAt(Number.NaN, 90)).toThrow(RangeError);
    expect(() => placeAt(23, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

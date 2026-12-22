import districtsMedium from '../data/districts.medium.json' with { type: 'json' };
import districtsSmall from '../data/districts.small.json' with { type: 'json' };
import divisionsMedium from '../data/divisions.medium.json' with { type: 'json' };
import divisionsSmall from '../data/divisions.small.json' with { type: 'json' };
import upazilasMedium from '../data/upazilas.medium.json' with { type: 'json' };
import upazilasSmall from '../data/upazilas.small.json' with { type: 'json' };

export type MapLevel = 'divisions' | 'districts' | 'upazilas';
/** `medium` is within about 300 m of the source, `small` within about 1 km. */
export type Detail = 'small' | 'medium';
export type Point = [lon: number, lat: number];

export interface Properties {
  /** The same id as in `deshkit`. */
  id: string;
  name_en: string;
  name_bn: string;
}

export interface Feature {
  type: 'Feature';
  id: string;
  properties: Properties;
  geometry: { type: 'MultiPolygon'; coordinates: Point[][][] };
}

export interface FeatureCollection {
  type: 'FeatureCollection';
  features: Feature[];
}

/** A TopoJSON file, for d3-geo, ECharts and other map libraries. */
export interface Topology {
  type: 'Topology';
  bbox?: number[];
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: [number, number][][];
  objects: Record<
    string,
    {
      type: 'GeometryCollection';
      geometries: ({ id: string; properties: Properties } & (
        | { type: 'Polygon'; arcs: number[][] }
        | { type: 'MultiPolygon'; arcs: number[][][] }
      ))[];
    }
  >;
}

const FILES: Record<MapLevel, Record<Detail, unknown>> = {
  divisions: { small: divisionsSmall, medium: divisionsMedium },
  districts: { small: districtsSmall, medium: districtsMedium },
  upazilas: { small: upazilasSmall, medium: upazilasMedium },
};

/** Boundaries as TopoJSON. The level `upazilas` has the city corporations too, as areas of their own. */
export function topology(level: MapLevel, detail: Detail = 'small'): Topology {
  const file = Object.hasOwn(FILES, level) ? FILES[level][detail] : undefined;
  if (!file) throw new RangeError('level must be divisions, districts or upazilas, and detail small or medium');
  // In the built package a file is a function that parses its text; see tools/json-text.ts.
  return structuredClone(typeof file === 'function' ? file() : file) as Topology;
}

/** Boundaries as GeoJSON, for Leaflet, MapLibre and others. Every shape is a MultiPolygon, also one with a single part. */
export function geojson(level: MapLevel, detail: Detail = 'small'): FeatureCollection {
  const { arcs, objects, transform } = topology(level, detail);
  const { scale, translate } = transform;
  const lines = arcs.map((arc) => {
    let [x, y] = [0, 0];
    return arc.map(([dx, dy]): Point => {
      x += dx;
      y += dy;
      return [round(x * scale[0] + translate[0]), round(y * scale[1] + translate[1])];
    });
  });
  // A ring is a list of lines. A negative number is a line drawn backwards. Each starts where the last one ended.
  const ring = (numbers: number[]): Point[] =>
    numbers.flatMap((n, i) => {
      const line = n < 0 ? (lines[~n] as Point[]).toReversed() : (lines[n] as Point[]);
      return i ? line.slice(1) : line;
    });
  return {
    type: 'FeatureCollection',
    features: (objects[level] as Topology['objects'][string]).geometries.map((shape) => ({
      type: 'Feature',
      id: shape.id,
      properties: shape.properties,
      geometry: {
        type: 'MultiPolygon',
        coordinates: (shape.type === 'Polygon' ? [shape.arcs] : shape.arcs).map((polygon) => polygon.map(ring)),
      },
    })),
  };
}

const round = (n: number): number => Math.round(n * 1e5) / 1e5;

interface Area {
  id: string;
  polygon: Point[][];
  box: [west: number, south: number, east: number, north: number];
}

let areas: Area[] | undefined;

function allAreas(): Area[] {
  return geojson('upazilas', 'medium').features.flatMap(({ id, geometry }) =>
    geometry.coordinates.map((polygon): Area => {
      const [lons, lats] = [0, 1].map((i) => (polygon[0] as Point[]).map((p) => p[i] as number)) as [
        number[],
        number[],
      ];
      return { id, polygon, box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
    }),
  );
}

/** Count the borders that a line going east from the point crosses. An odd count means inside; holes work the same. */
function inside(polygon: Point[][], lat: number, lon: number): boolean {
  let odd = false;
  for (const ring of polygon) {
    for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1] as Point;
      const [x2, y2] = ring[i] as Point;
      if (y1 > lat !== y2 > lat && lon < x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1)) odd = !odd;
    }
  }
  return odd;
}

/**
 * The id of the upazila or city corporation a point is in, or null outside Bangladesh and on some water.
 * Within about 300 m of a border the answer can be the neighbour. Not for legal or land questions.
 */
export function placeAt(lat: number, lon: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new RangeError('lat and lon must be numbers');
  areas ??= allAreas();
  const found = areas.find(
    ({ box: [west, south, east, north], polygon }) =>
      lon >= west && lon <= east && lat >= south && lat <= north && inside(polygon, lat, lon),
  );
  return found?.id ?? null;
}

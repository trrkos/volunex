// OSRM — free routing engine, no API key required
export type TransportMode = 'driving' | 'walking' | 'cycling';

export const MODE_LABELS: Record<TransportMode, string> = {
  driving: 'На авто',
  walking: 'Пешком',
  cycling: 'На велосипеде',
};

export const MODE_SPEEDS: Record<TransportMode, string> = {
  driving: '~50 км/ч',
  walking: '~5 км/ч',
  cycling: '~15 км/ч',
};

// Separate base URLs per profile (OSRM uses foot/bike, not walking/cycling)
const OSRM_BASES: Record<TransportMode, string> = {
  driving: 'https://router.project-osrm.org/route/v1/driving',
  walking: 'https://router.project-osrm.org/route/v1/foot',
  cycling: 'https://router.project-osrm.org/route/v1/bike',
};

export interface LineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface RouteResult {
  geometry: LineString;
  distance: number; // meters
  duration: number; // seconds
  steps: RouteStep[];
}

export interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  maneuver: string;
}

export interface Coordinate {
  lng: number;
  lat: number;
}

export async function buildRoute(
  from: Coordinate,
  to: Coordinate,
  mode: TransportMode = 'driving'
): Promise<RouteResult | null> {
  try {
    const base = OSRM_BASES[mode];
    const url =
      `${base}/${from.lng},${from.lat};${to.lng},${to.lat}` +
      `?overview=full&geometries=geojson&steps=true`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) throw new Error(`OSRM error: ${res.status}`);

    const data = (await res.json()) as {
      code: string;
      routes?: Array<{
        geometry: LineString;
        distance: number;
        duration: number;
        legs?: Array<{
          steps?: Array<{
            distance: number;
            duration: number;
            maneuver?: { instruction?: string; type?: string };
          }>;
        }>;
      }>;
    };

    if (data.code !== 'Ok' || !data.routes?.length) return null;

    const route = data.routes[0];
    const leg = route.legs?.[0];
    const steps: RouteStep[] = (leg?.steps ?? []).map((s) => ({
      instruction: s.maneuver?.instruction ?? '',
      distance: s.distance,
      duration: s.duration,
      maneuver: s.maneuver?.type ?? '',
    }));

    return {
      geometry: route.geometry,
      distance: route.distance,
      duration: route.duration,
      steps,
    };
  } catch (err) {
    console.warn('Routing failed:', err);
    return null;
  }
}

/** Format distance: "1.2 км" or "350 м" */
export function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} км`;
  return `${Math.round(meters)} м`;
}

/** Format duration: "12 мин" or "1 ч 5 мин" */
export function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} мин`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`;
}

// Free map styles — no API key required.
// OpenFreeMap: works with MapLibre GL v5+, OpenMapTiles schema.
export const MAP_STYLES = {
  voyager: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

export const DEFAULT_MAP_STYLE: MapStyleKey = 'voyager';

// Map config
export const MAP_CONFIG = {
  defaultCenter: { lng: 37.6173, lat: 55.7558 }, // Moscow
  defaultZoom: 10,
  minZoom: 3,
  maxZoom: 18,
  clusterRadius: 60,
  clusterMaxZoom: 14,
} as const;

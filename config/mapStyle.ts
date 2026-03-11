// Free beautiful map styles — no API key required

export const MAP_STYLES = {
  voyager:
    'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

// Default: voyager (clean, modern, colorful but not noisy)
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

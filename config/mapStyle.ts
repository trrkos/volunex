const customStyleUrl = import.meta.env.VITE_MAP_STYLE_URL?.trim();
const mapTilerKey = import.meta.env.VITE_MAPTILER_KEY?.trim();

const withMapTilerKey = (style: string) =>
  `https://api.maptiler.com/maps/${style}/style.json?key=${mapTilerKey}`;

const openFreeMapStyles = {
  voyager: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
} as const;

const mapTilerStyles = mapTilerKey
  ? {
      voyager: withMapTilerKey('streets-v2'),
      dark: withMapTilerKey('dataviz-dark'),
      light: withMapTilerKey('dataviz-light'),
    }
  : null;

// OpenFreeMap keeps local/demo runs free. For production, set VITE_MAPTILER_KEY
// or VITE_MAP_STYLE_URL to use a dedicated tile provider.
export const MAP_STYLES = {
  voyager: customStyleUrl || mapTilerStyles?.voyager || openFreeMapStyles.voyager,
  dark: mapTilerStyles?.dark || openFreeMapStyles.dark,
  light: mapTilerStyles?.light || openFreeMapStyles.light,
} as const;

export const MAP_PROVIDER =
  customStyleUrl ? 'custom' : mapTilerStyles ? 'maptiler' : 'openfreemap';

export type MapStyleKey = keyof typeof MAP_STYLES;

export const DEFAULT_MAP_STYLE: MapStyleKey = 'voyager';

export const MAP_CONFIG = {
  defaultCenter: { lng: 37.6173, lat: 55.7558 },
  defaultZoom: 11,
  minZoom: 3,
  maxZoom: 18,
  clusterRadius: 60,
  clusterMaxZoom: 14,
} as const;

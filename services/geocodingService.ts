// Nominatim — free OpenStreetMap geocoder, no API key needed
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';

export interface GeocodingResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

export async function searchAddress(query: string): Promise<GeocodingResult[]> {
  if (!query.trim() || query.length < 3) return [];

  try {
    const params = new URLSearchParams({
      q: query.trim(),
      format: 'json',
      limit: '5',
      countrycodes: 'ru',
      'accept-language': 'ru',
    });

    const res = await fetch(`${NOMINATIM_BASE}?${params}`, {
      headers: { 'User-Agent': 'Volunex/1.0' },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return [];

    const data = (await res.json()) as Array<{
      name?: string;
      display_name: string;
      lat: string;
      lon: string;
    }>;

    return data.map((item) => ({
      name: item.name ?? item.display_name.split(',')[0]?.trim() ?? '',
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch {
    return [];
  }
}

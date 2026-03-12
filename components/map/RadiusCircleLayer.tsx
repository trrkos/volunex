import React, { useMemo } from 'react';
import { Source, Layer } from 'react-map-gl/maplibre';

interface RadiusCircleLayerProps {
  center: { lat: number; lng: number };
  radiusKm: number;
  color?: string;
}

interface PolygonFeature {
  type: 'Feature';
  properties: Record<string, never>;
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

function createGeoJSONCircle(
  center: [number, number],
  radiusKm: number,
  points = 64
): PolygonFeature {
  const coords: [number, number][] = [];
  const distanceX =
    radiusKm / (111.32 * Math.cos((center[1] * Math.PI) / 180));
  const distanceY = radiusKm / 110.574;

  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * 2 * Math.PI;
    coords.push([
      center[0] + distanceX * Math.cos(theta),
      center[1] + distanceY * Math.sin(theta),
    ]);
  }
  coords.push(coords[0]);

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}

export function RadiusCircleLayer({
  center,
  radiusKm,
  color = '#6366f1',
}: RadiusCircleLayerProps) {
  const geojson = useMemo(
    () => createGeoJSONCircle([center.lng, center.lat], radiusKm),
    [center.lat, center.lng, radiusKm]
  );

  return (
    <Source id="radius-circle" type="geojson" data={geojson}>
      <Layer
        id="radius-fill"
        type="fill"
        paint={{
          'fill-color': color,
          'fill-opacity': 0.06,
        }}
      />
      <Layer
        id="radius-border"
        type="line"
        paint={{
          'line-color': color,
          'line-width': 2,
          'line-opacity': 0.5,
          'line-dasharray': [4, 3],
        }}
      />
    </Source>
  );
}

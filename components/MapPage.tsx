import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MapView, { MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import Supercluster from 'supercluster';
import { useTranslation } from 'react-i18next';
import { MapPin, Loader2, ArrowRight, Search } from 'lucide-react';

import { useAppStore } from '../store';
import type { GeocodingResult } from '../services/geocodingService';
import { Button, EmptyState, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { Opportunity, OpportunityType } from '../types';
import {
  MAP_STYLES,
  MAP_CONFIG,
  DEFAULT_MAP_STYLE,
  type MapStyleKey,
} from '../config/mapStyle';
import { CATEGORY_COLORS, getCategoryColor } from '../config/markerConfig';
import { haversineKm } from '../utils/geo';
import { OpportunityMarker } from './map/OpportunityMarker';
import { ClusterMarker } from './map/ClusterMarker';
import { OpportunityPopup } from './map/OpportunityPopup';
import { MapControls } from './map/MapControls';
import { FakeLocationPicker } from './map/FakeLocationPicker';
import { UserLocationMarker } from './map/UserLocationMarker';
import { AddressSearch } from './map/AddressSearch';
import { RadiusFilter } from './map/RadiusFilter';
import { RadiusCircleLayer } from './map/RadiusCircleLayer';
import { MapStats } from './map/MapStats';
import { getCategoryLabel } from '../utils/categoryLabels';

interface ClusterPoint {
  type: 'Feature';
  properties: { opportunityId: string; cluster?: false; category: string };
  geometry: { type: 'Point'; coordinates: [number, number] };
}
interface ClusterFeature {
  type: 'Feature';
  properties: { cluster: true; cluster_id: number; point_count: number };
  geometry: { type: 'Point'; coordinates: [number, number] };
}
type MapClusterItem = ClusterPoint | ClusterFeature;

const MAP_LOADING_FALLBACK_MS = 4500;

function isClusterFeature(
  item: MapClusterItem
): item is ClusterFeature {
  return (
    'cluster' in item.properties &&
    (item.properties as ClusterFeature['properties']).cluster === true
  );
}

function dominantCategoryFromLeaves(
  leaves: Array<{ properties?: { category?: string } }>
): string {
  const counts = new Map<string, number>();
  for (const leaf of leaves) {
    const raw = leaf.properties?.category?.trim();
    const key = raw ? raw.toLowerCase() : 'default';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = 'default';
  let max = -1;
  for (const [k, v] of counts) {
    if (v > max) {
      max = v;
      best = k;
    }
  }
  return best;
}

const categoriesFromOpportunities = (items: Opportunity[]): string[] => {
  const set = new Set<string>();
  items.forEach((o) => {
    if (o.category) set.add(o.category);
  });
  return ['all', ...Array.from(set).sort()];
};

const MapLoadingOverlay: React.FC<{ visible: boolean; label: string }> = ({
  visible,
  label,
}) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        key="map-loading-overlay"
        className="pointer-events-none absolute inset-0 z-[8] overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-stone-100/35 backdrop-blur-[1px]" />
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(rgba(120, 113, 108, 0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(120, 113, 108, 0.16) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        />
        <div className="absolute left-1/2 top-5 -translate-x-1/2 rounded-full border border-white/80 bg-white/90 px-4 py-2 text-sm font-medium text-stone-700 shadow-lg shadow-stone-900/10 backdrop-blur">
          <span className="inline-flex items-center gap-2">
            <Loader2 size={14} className="animate-spin text-stone-500" />
            {label}
          </span>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const MapPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { listOpportunities } = useAppStore();
  const mapRef = useRef<MapRef>(null);
  const mapLoadingFallbackRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  /** После клика в сайдбаре — показываем попап только когда карта долетит (moveend). */
  const pendingSelectionIdRef = useRef<string | null>(null);
  const clearSearchInAreaBtnAfterLoadRef = useRef(false);
  const userMapPanRef = useRef(false);
  const programmaticCameraRef = useRef(false);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Попап показываем только после завершения перелёта при выборе из сайдбара. */
  const [showPopupAfterFly, setShowPopupAfterFly] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('all');
  const [mapStyle, setMapStyle] = useState<MapStyleKey>(DEFAULT_MAP_STYLE);
  const [mapVisualLoading, setMapVisualLoading] = useState(true);
  const [canMountMap, setCanMountMap] = useState(false);
  const [viewState, setViewState] = useState({
    longitude: MAP_CONFIG.defaultCenter.lng,
    latitude: MAP_CONFIG.defaultCenter.lat,
    zoom: MAP_CONFIG.defaultZoom,
  });
  const [clusters, setClusters] = useState<MapClusterItem[]>([]);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    name: string;
  } | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [radiusCenter, setRadiusCenter] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [mapBbox, setMapBbox] = useState<{
    bboxNorth: number;
    bboxSouth: number;
    bboxEast: number;
    bboxWest: number;
  } | null>(null);
  const [showSearchInAreaButton, setShowSearchInAreaButton] = useState(false);

  const clearMapLoadingFallback = useCallback(() => {
    if (mapLoadingFallbackRef.current) {
      window.clearTimeout(mapLoadingFallbackRef.current);
      mapLoadingFallbackRef.current = null;
    }
  }, []);

  const startMapVisualLoading = useCallback(() => {
    clearMapLoadingFallback();
    setMapVisualLoading(true);
    mapLoadingFallbackRef.current = window.setTimeout(() => {
      setMapVisualLoading(false);
      mapLoadingFallbackRef.current = null;
    }, MAP_LOADING_FALLBACK_MS);
  }, [clearMapLoadingFallback]);

  const finishMapVisualLoading = useCallback(() => {
    clearMapLoadingFallback();
    setMapVisualLoading(false);
  }, [clearMapLoadingFallback]);

  useEffect(() => clearMapLoadingFallback, [clearMapLoadingFallback]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setCanMountMap(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    const res = await listOpportunities({
      category: filterCategory || undefined,
      type: filterType === 'all' ? undefined : (filterType as OpportunityType),
      page: { limit: 100, cursor: null },
      ...(mapBbox
        ? {
            bboxNorth: mapBbox.bboxNorth,
            bboxSouth: mapBbox.bboxSouth,
            bboxEast: mapBbox.bboxEast,
            bboxWest: mapBbox.bboxWest,
          }
        : {}),
    });
    if (res.ok === false) {
      toast.error(getApiErrorMessage(t, res.error));
      setItems([]);
    } else {
      setItems(res.page.items);
    }
    setLoading(false);
    if (clearSearchInAreaBtnAfterLoadRef.current) {
      setShowSearchInAreaButton(false);
      clearSearchInAreaBtnAfterLoadRef.current = false;
    }
  }, [filterCategory, filterType, listOpportunities, t, mapBbox]);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  const _categories = useMemo(
    () => categoriesFromOpportunities(items),
    [items]
  );
  const filtered = useMemo(() => {
    return items.filter((o) => {
      if (o.isHidden) return false;
      const matchCat = !filterCategory || o.category === filterCategory;
      const matchType = filterType === 'all' || o.type === filterType;
      return matchCat && matchType;
    });
  }, [items, filterCategory, filterType]);

  const withGeo = useMemo(
    () =>
      filtered.filter(
        (o) => o.geo?.lat != null && o.geo?.lng != null
      ),
    [filtered]
  );

  /** С учётом радиуса: если заданы radiusKm и radiusCenter — только точки в радиусе. */
  const displayedWithGeo = useMemo(() => {
    if (radiusKm == null || !radiusCenter) return withGeo;
    return withGeo.filter((o) => {
      const dist = haversineKm(radiusCenter, {
        lat: o.geo!.lat,
        lng: o.geo!.lng,
      });
      return dist <= radiusKm;
    });
  }, [withGeo, radiusKm, radiusCenter]);

  const _withoutGeo = useMemo(
    () => filtered.filter((o) => !o.geo?.lat || !o.geo?.lng),
    [filtered]
  );

  const points: ClusterPoint[] = useMemo(
    () =>
      displayedWithGeo.map((opp) => ({
        type: 'Feature' as const,
        properties: {
          opportunityId: opp.id,
          cluster: false as const,
          category: opp.category?.trim() || 'default',
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [opp.geo!.lng, opp.geo!.lat] as [number, number],
        },
      })),
    [displayedWithGeo]
  );

  const supercluster = useMemo(() => {
    const sc = new Supercluster<
      { opportunityId: string; cluster?: false; category: string },
      { cluster: true; cluster_id: number; point_count: number }
    >({
      radius: MAP_CONFIG.clusterRadius,
      maxZoom: MAP_CONFIG.clusterMaxZoom,
    });
    sc.load(points);
    return sc;
  }, [points]);

  const updateClusters = useCallback(() => {
    if (!mapRef.current) return;
    const map = mapRef.current.getMap();
    if (!map) return;
    const bounds = map.getBounds();
    if (!bounds) return;
    const bbox: [number, number, number, number] = [
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth(),
    ];
    const zoom = Math.floor(viewState.zoom);
    const result = supercluster.getClusters(bbox, zoom);
    setClusters(result as MapClusterItem[]);
  }, [supercluster, viewState.zoom]);

  const handleMoveStart = useCallback(
    (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) userMapPanRef.current = true;
      if (!e.originalEvent || programmaticCameraRef.current) {
        startMapVisualLoading();
      }
    },
    [startMapVisualLoading]
  );

  /** По завершении перелёта (moveend) показываем попап, если выбор был из сайдбара. */
  const handleMoveEnd = useCallback(() => {
    updateClusters();
    if (programmaticCameraRef.current) {
      programmaticCameraRef.current = false;
      return;
    }
    if (userMapPanRef.current) {
      setShowSearchInAreaButton(true);
      userMapPanRef.current = false;
      startMapVisualLoading();
    }
  }, [startMapVisualLoading, updateClusters]);

  const handleMapIdle = useCallback(() => {
    updateClusters();
    finishMapVisualLoading();
    if (pendingSelectionIdRef.current !== null) {
      setShowPopupAfterFly(true);
      pendingSelectionIdRef.current = null;
    }
  }, [finishMapVisualLoading, updateClusters]);

  const handleSearchInArea = useCallback(() => {
    const map = mapRef.current?.getMap();
    const bounds = map?.getBounds();
    if (!bounds) return;
    clearSearchInAreaBtnAfterLoadRef.current = true;
    setMapBbox({
      bboxNorth: bounds.getNorth(),
      bboxSouth: bounds.getSouth(),
      bboxEast: bounds.getEast(),
      bboxWest: bounds.getWest(),
    });
  }, []);

  /** Клик по маркеру на карте — сразу показываем попап (без ожидания перелёта). */
  const handleMarkerClick = useCallback((id: string) => {
    pendingSelectionIdRef.current = null;
    setShowPopupAfterFly(true);
    setSelectedId(id);
  }, []);

  const handleLocationSelect = useCallback(
    (loc: { lat: number; lng: number; name: string }) => {
      setUserLocation(loc);
      setShowLocationPicker(false);
      setRadiusCenter({ lat: loc.lat, lng: loc.lng });

      programmaticCameraRef.current = true;
      startMapVisualLoading();
      mapRef.current?.flyTo({
        center: [loc.lng, loc.lat],
        zoom: 12,
        duration: 800,
      });
    },
    [startMapVisualLoading]
  );

  const handleUseRealLocation = useCallback(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        handleLocationSelect({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          name: 'Вы здесь',
        });
      },
      () => {
        handleLocationSelect({
          lat: 55.7558,
          lng: 37.6173,
          name: 'Москва (центр)',
        });
      },
      { enableHighAccuracy: true }
    );
    setShowLocationPicker(false);
  }, [handleLocationSelect]);

  /** Подогнать карту так, чтобы были видны все инициативы. */
  const handleFitAll = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || displayedWithGeo.length === 0) return;
    programmaticCameraRef.current = true;
    startMapVisualLoading();
    if (displayedWithGeo.length === 1) {
      const o = displayedWithGeo[0];
      map.flyTo({
        center: [o.geo!.lng, o.geo!.lat],
        zoom: 12,
        duration: 1000,
      });
      return;
    }
    const lngs = displayedWithGeo.map((o) => o.geo!.lng);
    const lats = displayedWithGeo.map((o) => o.geo!.lat);
    const west = Math.min(...lngs);
    const east = Math.max(...lngs);
    const south = Math.min(...lats);
    const north = Math.max(...lats);
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 48, duration: 1000, maxZoom: 14 }
    );
  }, [displayedWithGeo, startMapVisualLoading]);

  const mapCenter = useMemo(
    () => ({ lat: viewState.latitude, lng: viewState.longitude }),
    [viewState.latitude, viewState.longitude]
  );

  const handleSetRadiusCenter = useCallback(() => {
    if (userLocation) {
      setRadiusCenter({ lat: userLocation.lat, lng: userLocation.lng });
    } else {
      setShowLocationPicker(true);
    }
  }, [userLocation]);

  const handleAddressSelect = useCallback(
    (result: GeocodingResult) => {
      programmaticCameraRef.current = true;
      startMapVisualLoading();
      mapRef.current?.flyTo({
        center: [result.lng, result.lat],
        zoom: 14,
        duration: 1000,
      });
    },
    [startMapVisualLoading]
  );

  useEffect(() => {
    updateClusters();
  }, [updateClusters]);

  const selectedOpportunity = selectedId
    ? withGeo.find((o) => o.id === selectedId)
    : null;

  const handleClusterClick = useCallback(
    (clusterId: number, lng: number, lat: number) => {
      const expansionZoom = Math.min(
        supercluster.getClusterExpansionZoom(clusterId),
        MAP_CONFIG.maxZoom
      );
      programmaticCameraRef.current = true;
      startMapVisualLoading();
      mapRef.current?.flyTo({
        center: [lng, lat],
        zoom: expansionZoom,
        duration: 800,
      });
    },
    [startMapVisualLoading, supercluster]
  );

  const handleMapStyleChange = useCallback(
    (style: MapStyleKey) => {
      startMapVisualLoading();
      setMapStyle(style);
    },
    [startMapVisualLoading]
  );

  const toMarkerData = (opp: Opportunity) => ({
    id: opp.id,
    title: opp.title,
    latitude: opp.geo!.lat,
    longitude: opp.geo!.lng,
    categories: opp.category ? [opp.category] : [],
  });

  const toPopupData = (opp: Opportunity) => ({
    id: opp.id,
    title: opp.title,
    description: opp.description,
    city: opp.location,
    categories: opp.category ? [opp.category] : [],
    latitude: opp.geo!.lat,
    longitude: opp.geo!.lng,
    startDate: opp.date,
    capacity: opp.spotsTotal,
  });

  if (loading && items.length === 0) {
    return (
      <div className="flex h-[calc(100vh-4rem)] mt-16 items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-stone-400" />
          <p className="text-stone-500">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] mt-16 overflow-hidden">
      {/* Left sidebar — full height, title replaces page header */}
      <div className="w-80 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col h-full overflow-hidden">
        <div className="px-4 pt-4 pb-3 border-b border-gray-100 flex-shrink-0">
          <h2 className="text-base font-semibold text-gray-900 mb-3">
            {t('map.initiativesOnMap', 'Инициативы на карте')}
          </h2>
          <div className="mb-2">
            <AddressSearch onSelect={handleAddressSelect} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 appearance-none cursor-pointer"
              aria-label={t('map.filters.category')}
            >
              <option value="">{t('map.filters.all')}</option>
              {_categories
                .filter((k) => k !== 'default')
                .filter((k) => k !== 'all')
                .map((cat) => (
                  <option key={cat} value={cat} className="capitalize">
                    {getCategoryLabel(cat)}
                  </option>
                ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 appearance-none cursor-pointer"
              aria-label={t('map.filters.type')}
            >
              <option value="all">{t('map.filters.anyType')}</option>
              <option value={OpportunityType.EVENT}>
                {t('map.types.event')}
              </option>
              <option value={OpportunityType.REMOTE}>
                {t('map.types.remote')}
              </option>
              <option value={OpportunityType.LONG_TERM}>
                {t('map.types.longTerm')}
              </option>
            </select>
            <RadiusFilter
              radius={radiusKm}
              center={radiusCenter}
              onChange={setRadiusKm}
              onSetCenter={handleSetRadiusCenter}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {t('map.results', { count: displayedWithGeo.length })}{' '}
            <span className="font-medium text-gray-600">
                {t('map.initiatives', 'инициатив')}
              </span>
            </p>
        </div>
          <div className="flex-1 overflow-y-auto">
            {displayedWithGeo.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-gray-400 text-sm">
                <MapPin size={24} className="mb-2 opacity-40" />
                {t('map.emptyTitle')}
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {displayedWithGeo.map((opp) => {
                  const color = getCategoryColor(
                    opp.category ? [opp.category] : []
                  );
                  const isActive = selectedId === opp.id;
                  const spotsLeft = opp.spotsTotal - opp.spotsFilled;
                  return (
                    <motion.button
                      key={opp.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(opp.id);
                        setShowPopupAfterFly(false);
                        pendingSelectionIdRef.current = opp.id;
                        programmaticCameraRef.current = true;
                        startMapVisualLoading();
                        mapRef.current?.flyTo({
                          center: [opp.geo!.lng, opp.geo!.lat],
                          zoom: 14,
                          duration: 1200,
                          essential: true,
                        });
                      }}
                      className={`w-full text-left px-4 py-3 transition-all duration-150 hover:bg-gray-50 group ${
                        isActive ? 'bg-indigo-50' : ''
                      }`}
                      whileHover={{ x: 2 }}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-medium leading-tight truncate ${
                              isActive ? 'text-indigo-700' : 'text-gray-800'
                            }`}
                          >
                            {opp.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap min-w-0">
                            {opp.organization && (
                              <span className="text-xs text-gray-400 truncate min-w-0 flex-1">
                                {opp.organization}
                              </span>
                            )}
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              {haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }) < 1
                                ? `${Math.round(haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }) * 1000)} м`
                                : `${haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }).toFixed(1)} ${t('map.km')}`}
                            </span>
                            {spotsLeft >= 0 && (
                              <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-green-50 text-green-600 flex-shrink-0 min-w-[2.75rem] text-center">
                                {spotsLeft} {t('map.spotsShort', 'мест')}
                              </span>
                            )}
                          </div>
                          {opp.category && (
                            <span
                              className="inline-block text-xs px-2 py-0.5 rounded-full mt-1.5 font-medium capitalize"
                              style={{
                                backgroundColor: color + '15',
                                color,
                              }}
                            >
                              {getCategoryLabel(opp.category)}
                            </span>
                          )}
                        </div>
                        <ArrowRight
                          size={14}
                          className="text-gray-300 group-hover:text-indigo-400 transition-colors flex-shrink-0 mt-1"
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
          {selectedOpportunity && (
            <div className="p-3 border-t border-gray-100 bg-gray-50 flex-shrink-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {selectedOpportunity.title}
              </p>
              <p className="text-xs text-gray-500">
                {selectedOpportunity.organization}
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-1 w-full inline-flex items-center justify-center gap-2"
                onClick={() =>
                  navigate(`/opportunities/${selectedOpportunity.id}`)
                }
              >
                {t('map.openDetails')}
                <ArrowRight size={14} />
              </Button>
            </div>
          )}
        </div>

        {/* Map — fills remaining height */}
        <div className="flex-1 min-h-0 relative overflow-hidden">
          {displayedWithGeo.length === 0 && !loading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-stone-100">
              <EmptyState
                title={t('map.emptyTitle')}
                description={t('map.emptyDesc')}
                action={
                  <Link to="/opportunities">
                    <Button variant="primary">{t('map.toCatalog')}</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <>
            {!canMountMap ? (
              <div className="absolute inset-0 flex items-center justify-center bg-stone-100 text-sm font-medium text-stone-500">
                {t('map.loadingTiles', 'Карта догружается')}
              </div>
            ) : (
            <MapView
              ref={mapRef}
              {...viewState}
              onMove={(e) => setViewState(e.viewState)}
              onMoveStart={handleMoveStart}
              onMoveEnd={handleMoveEnd}
              onLoad={updateClusters}
              onIdle={handleMapIdle}
              mapStyle={MAP_STYLES[mapStyle]}
              style={{ width: '100%', height: '100%' }}
              minZoom={MAP_CONFIG.minZoom}
              maxZoom={MAP_CONFIG.maxZoom}
              onClick={() => setSelectedId(null)}
            >
              {radiusKm != null && radiusCenter && (
                <RadiusCircleLayer
                  center={radiusCenter}
                  radiusKm={radiusKm}
                  color="#6366f1"
                />
              )}

              {clusters.map((cluster) => {
                const [lng, lat] =
                  cluster.geometry.type === 'Point'
                    ? cluster.geometry.coordinates
                    : [0, 0];

                if (isClusterFeature(cluster)) {
                  const leaves = supercluster.getLeaves(
                    cluster.properties.cluster_id,
                    Infinity
                  );
                  const dominantCategory =
                    dominantCategoryFromLeaves(leaves);
                  return (
                    <ClusterMarker
                      key={`cluster-${cluster.properties.cluster_id}`}
                      longitude={lng}
                      latitude={lat}
                      count={cluster.properties.point_count}
                      dominantCategory={dominantCategory}
                      onClick={() =>
                        handleClusterClick(
                          cluster.properties.cluster_id,
                          lng,
                          lat
                        )
                      }
                    />
                  );
                }

                const opp = displayedWithGeo.find(
                  (o) => o.id === cluster.properties.opportunityId
                );
                if (!opp) return null;

                return (
                  <OpportunityMarker
                    key={opp.id}
                    opportunity={toMarkerData(opp)}
                    isSelected={selectedId === opp.id}
                    onClick={handleMarkerClick}
                  />
                );
              })}

              {userLocation && (
                <UserLocationMarker
                  longitude={userLocation.lng}
                  latitude={userLocation.lat}
                  name={userLocation.name}
                />
              )}

              <AnimatePresence>
                {selectedOpportunity && showPopupAfterFly && (
                  <OpportunityPopup
                    key={selectedOpportunity.id}
                    opportunity={toPopupData(selectedOpportunity)}
                    onClose={() => setSelectedId(null)}
                  />
                )}
              </AnimatePresence>

              <MapControls
                currentStyle={mapStyle}
                onStyleChange={handleMapStyleChange}
                onFitAll={displayedWithGeo.length > 0 ? handleFitAll : undefined}
                onLocateClick={() => setShowLocationPicker(true)}
              />
            </MapView>
            )}

            <MapLoadingOverlay
              visible={mapVisualLoading}
              label={t('map.loadingTiles', 'Карта догружается')}
            />

            <AnimatePresence>
              {showSearchInAreaButton && (
                <motion.div
                  key="search-in-area"
                  role="presentation"
                  className="absolute top-4 left-1/2 z-20 -translate-x-1/2 pointer-events-none"
                  initial={{ opacity: 0, y: -24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                >
                  <button
                    type="button"
                    onClick={() => void handleSearchInArea()}
                    className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-800 shadow-lg border border-gray-200 hover:bg-gray-50 hover:border-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    <Search size={14} />
                    {t('map.searchInArea', 'Искать в этой области')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {!showLocationPicker && (
              <MapStats
                opportunities={displayedWithGeo}
                radiusKm={radiusKm}
              />
            )}

            <AnimatePresence>
              {showLocationPicker && (
                <FakeLocationPicker
                  currentLocation={userLocation}
                  onSelect={handleLocationSelect}
                  onUseReal={handleUseRealLocation}
                />
              )}
            </AnimatePresence>

            {/* Legend — bottom left of map */}
            <div
              className="absolute bottom-6 left-4 bg-white/95 backdrop-blur-sm rounded-xl shadow-lg border border-gray-200 px-4 py-3 hidden md:block"
              role="group"
              aria-label={t('map.filters.category')}
            >
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t('map.legendCategories', 'Категории')}
              </p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                {Object.entries(CATEGORY_COLORS)
                  .filter(([k]) => k !== 'default')
                  .map(([key, color]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setFilterCategory(filterCategory === key ? '' : key)
                      }
                      className={`flex items-center gap-2 text-xs capitalize transition-opacity hover:opacity-100 ${
                        filterCategory && filterCategory !== key
                          ? 'opacity-30'
                          : 'opacity-100'
                      }`}
                    >
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-gray-600">{getCategoryLabel(key)}</span>
                    </button>
                  ))}
              </div>
            </div>
            </>
          )}
        </div>
    </div>
  );
};

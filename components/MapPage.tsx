import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Map, { MapRef, Marker } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import Supercluster from 'supercluster';
import { useTranslation } from 'react-i18next';
import { MapPin, Loader2, ArrowRight } from 'lucide-react';

import { useAppStore } from '../store';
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

interface ClusterPoint {
  type: 'Feature';
  properties: { opportunityId: string; cluster?: false };
  geometry: { type: 'Point'; coordinates: [number, number] };
}
interface ClusterFeature {
  type: 'Feature';
  properties: { cluster: true; cluster_id: number; point_count: number };
  geometry: { type: 'Point'; coordinates: [number, number] };
}
type MapClusterItem = ClusterPoint | ClusterFeature;

function isClusterFeature(
  item: MapClusterItem
): item is ClusterFeature {
  return (
    'cluster' in item.properties &&
    (item.properties as ClusterFeature['properties']).cluster === true
  );
}

const categoriesFromOpportunities = (items: Opportunity[]): string[] => {
  const set = new Set<string>();
  items.forEach((o) => {
    if (o.category) set.add(o.category);
  });
  return ['all', ...Array.from(set).sort()];
};

export const MapPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { listOpportunities } = useAppStore();
  const mapRef = useRef<MapRef>(null);
  /** После клика в сайдбаре — показываем попап только когда карта долетит (moveend). */
  const pendingSelectionIdRef = useRef<string | null>(null);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Попап показываем только после завершения перелёта при выборе из сайдбара. */
  const [showPopupAfterFly, setShowPopupAfterFly] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('all');
  const [mapStyle, setMapStyle] = useState<MapStyleKey>(DEFAULT_MAP_STYLE);
  const [viewState, setViewState] = useState({
    longitude: MAP_CONFIG.defaultCenter.lng,
    latitude: MAP_CONFIG.defaultCenter.lat,
    zoom: MAP_CONFIG.defaultZoom,
  });
  const [clusters, setClusters] = useState<MapClusterItem[]>([]);
  const [userLocation, setUserLocation] = useState<{ lng: number; lat: number } | null>(null);

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    const res = await listOpportunities({
      category: filterCategory || undefined,
      type: filterType === 'all' ? undefined : (filterType as OpportunityType),
      page: { limit: 200, cursor: null },
    });
    if (res.ok === false) {
      toast.error(getApiErrorMessage(t, res.error));
      setItems([]);
    } else {
      setItems(res.page.items);
    }
    setLoading(false);
  }, [filterCategory, filterType, listOpportunities, t]);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  const categories = useMemo(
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
  const withoutGeo = useMemo(
    () => filtered.filter((o) => !o.geo?.lat || !o.geo?.lng),
    [filtered]
  );

  const points: ClusterPoint[] = useMemo(
    () =>
      withGeo.map((opp) => ({
        type: 'Feature' as const,
        properties: {
          opportunityId: opp.id,
          cluster: false as const,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [opp.geo!.lng, opp.geo!.lat] as [number, number],
        },
      })),
    [withGeo]
  );

  const supercluster = useMemo(() => {
    const sc = new Supercluster<
      { opportunityId: string; cluster?: false },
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

  /** По завершении перелёта (moveend) показываем попап, если выбор был из сайдбара. */
  const handleMoveEnd = useCallback(() => {
    updateClusters();
    if (pendingSelectionIdRef.current !== null) {
      setShowPopupAfterFly(true);
      pendingSelectionIdRef.current = null;
    }
  }, [updateClusters]);

  /** Клик по маркеру на карте — сразу показываем попап (без ожидания перелёта). */
  const handleMarkerClick = useCallback((id: string) => {
    pendingSelectionIdRef.current = null;
    setShowPopupAfterFly(true);
    setSelectedId(id);
  }, []);

  /** Подогнать карту так, чтобы были видны все инициативы. */
  const handleFitAll = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || withGeo.length === 0) return;
    if (withGeo.length === 1) {
      const o = withGeo[0];
      map.flyTo({
        center: [o.geo!.lng, o.geo!.lat],
        zoom: 12,
        duration: 1000,
      });
      return;
    }
    const lngs = withGeo.map((o) => o.geo!.lng);
    const lats = withGeo.map((o) => o.geo!.lat);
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
  }, [withGeo]);

  const mapCenter = useMemo(
    () => ({ lat: viewState.latitude, lng: viewState.longitude }),
    [viewState.latitude, viewState.longitude]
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
      mapRef.current?.flyTo({
        center: [lng, lat],
        zoom: expansionZoom,
        duration: 800,
      });
    },
    [supercluster]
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
          <div className="flex gap-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 appearance-none cursor-pointer"
              aria-label={t('map.filters.category')}
            >
              <option value="">{t('map.filters.all')}</option>
              {Object.keys(CATEGORY_COLORS)
                .filter((k) => k !== 'default')
                .map((cat) => (
                  <option key={cat} value={cat} className="capitalize">
                    {cat}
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
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {t('map.results', { count: withGeo.length })}{' '}
            <span className="font-medium text-gray-600">
              {t('map.initiatives', 'инициатив')}
            </span>
          </p>
        </div>
          <div className="flex-1 overflow-y-auto">
            {withGeo.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-gray-400 text-sm">
                <MapPin size={24} className="mb-2 opacity-40" />
                {t('map.emptyTitle')}
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {withGeo.map((opp) => {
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
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {opp.organization && (
                              <span className="text-xs text-gray-400 truncate">
                                {opp.organization}
                              </span>
                            )}
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              {haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }) < 1
                                ? `${Math.round(haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }) * 1000)} м`
                                : `${haversineKm(mapCenter, { lat: opp.geo!.lat, lng: opp.geo!.lng }).toFixed(1)} ${t('map.km')}`}
                            </span>
                            {spotsLeft >= 0 && (
                              <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-green-50 text-green-600 flex-shrink-0">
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
                              {opp.category}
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
                className="mt-2 w-full inline-flex items-center justify-center gap-2"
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
        <div className="flex-1 min-h-0 relative">
          {withGeo.length === 0 && !loading ? (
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
            <Map
              ref={mapRef}
              {...viewState}
              onMove={(e) => setViewState(e.viewState)}
              onMoveEnd={handleMoveEnd}
              onLoad={updateClusters}
              mapStyle={MAP_STYLES[mapStyle]}
              style={{ width: '100%', height: '100%' }}
              minZoom={MAP_CONFIG.minZoom}
              maxZoom={MAP_CONFIG.maxZoom}
              onClick={() => setSelectedId(null)}
            >
              {clusters.map((cluster) => {
                const [lng, lat] =
                  cluster.geometry.type === 'Point'
                    ? cluster.geometry.coordinates
                    : [0, 0];

                if (isClusterFeature(cluster)) {
                  return (
                    <ClusterMarker
                      key={`cluster-${cluster.properties.cluster_id}`}
                      longitude={lng}
                      latitude={lat}
                      count={cluster.properties.point_count}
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

                const opp = withGeo.find(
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
                <Marker
                  longitude={userLocation.lng}
                  latitude={userLocation.lat}
                  anchor="center"
                >
                  <div className="relative flex items-center justify-center">
                    <span className="absolute w-4 h-4 rounded-full bg-indigo-500 border-2 border-white shadow-md animate-ping opacity-60" />
                    <span className="relative w-3 h-3 rounded-full bg-indigo-600 border-2 border-white shadow-md" />
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium text-indigo-600 whitespace-nowrap bg-white/90 px-1 rounded">
                      {t('map.geo.youAreHere')}
                    </span>
                  </div>
                </Marker>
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
                onStyleChange={setMapStyle}
                onFitAll={withGeo.length > 0 ? handleFitAll : undefined}
                onLocationFound={(lng, lat) => setUserLocation({ lng, lat })}
              />
            </Map>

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
                      <span className="text-gray-600">{key}</span>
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

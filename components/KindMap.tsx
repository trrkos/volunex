import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, LocateFixed, MapPin, Navigation, Search, SlidersHorizontal, Star } from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { ApplicationStatus, OpportunityType, ReviewTargetType, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, Input, PillTabs, SelectField, toast } from './ui';
import { haversineKm } from '../utils/geo';

type SortMode = 'distance' | 'spots' | 'newest';

const DEFAULT_CENTER = { lat: 55.751244, lng: 37.618423 }; // Moscow

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const AutoFitMap = ({ center, points }: { center: { lat: number; lng: number }; points: Array<{ lat: number; lng: number }> }) => {
  const map = useMap();
  useEffect(() => {
    if (!points.length) {
      map.setView([center.lat, center.lng], 11, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [center.lat, center.lng, map, points]);
  return null;
};

const MapAttributionPosition = ({ position }: { position: L.ControlPosition }) => {
  const map = useMap();
  useEffect(() => {
    if (!map.attributionControl) return;
    map.attributionControl.setPosition(position);
  }, [map, position]);
  return null;
};

const OpenStreetMap = ({
  center,
  points,
  selectedId,
  onSelect,
}: {
  center: { lat: number; lng: number };
  points: Array<{ id: string; lat: number; lng: number; label: string }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="h-[520px] rounded-[1.5rem] overflow-hidden border border-stone-200">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={11}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />
        <MapAttributionPosition position="bottomright" />
        <AutoFitMap center={center} points={points} />
        <Marker position={[center.lat, center.lng]}>
          <Popup>{t('map.geo.youAreHere')}</Popup>
        </Marker>
        {points.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            eventHandlers={{
              click: () => onSelect(p.id),
            }}
          >
            <Popup>
              <div className="text-sm font-semibold">{p.label}</div>
              {selectedId === p.id && (
                <div className="mt-1 text-xs text-stone-500">{t('map.selected')}</div>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export const KindMapPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { opportunities, currentUser, applications, reviews } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'ready' | 'denied' | 'error'>('idle');
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = searchParams.get('q') ?? '';
  const cat = searchParams.get('cat') ?? t('map.filters.all');
  const type = searchParams.get('type') ?? t('map.filters.anyType');
  const sort = (searchParams.get('sort') as SortMode) ?? 'distance';
  const radiusKm = Number(searchParams.get('r') ?? '50') || 50;
  const includeRemote = (searchParams.get('remote') ?? '1') === '1';
  const view = searchParams.get('view') ?? 'map';

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(opportunities.map((o) => o.category))).sort();
    return [t('map.filters.all'), ...uniq];
  }, [opportunities, t]);

  const types = useMemo(() => {
    return [t('map.filters.anyType'), t('map.types.event'), t('map.types.remote'), t('map.types.longTerm')];
  }, [t]);

  const myApplicationsByOppId = useMemo(() => {
    if (!currentUser || currentUser.role !== UserRole.VOLUNTEER) return new Map<string, ApplicationStatus>();
    return new Map(
      applications
        .filter((a) => a.volunteerId === currentUser.id)
        .map((a) => [a.opportunityId, a.status] as const)
    );
  }, [applications, currentUser]);

  const organizerRatings = useMemo(() => {
    const map = new Map<string, { avg: number; count: number }>();
    const grouped = reviews.filter((r) => r.targetType === ReviewTargetType.ORGANIZATION);
    const sums = new Map<string, { sum: number; count: number }>();
    grouped.forEach((r) => {
      const prev = sums.get(r.targetId) ?? { sum: 0, count: 0 };
      sums.set(r.targetId, { sum: prev.sum + r.rating, count: prev.count + 1 });
    });
    sums.forEach((v, id) => {
      map.set(id, { avg: Math.round((v.sum / v.count) * 10) / 10, count: v.count });
    });
    return map;
  }, [reviews]);

  const renderStars = (rating: number) => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} size={12} className={value <= rating ? 'text-amber-500' : 'text-stone-300'} />
      ))}
    </div>
  );

  const getStatusLabel = (status?: ApplicationStatus) => {
    if (!status) return null;
    return {
      [ApplicationStatus.PENDING]: t('opportunities.status.pending'),
      [ApplicationStatus.APPROVED]: t('opportunities.status.approved'),
      [ApplicationStatus.REJECTED]: t('opportunities.status.rejected'),
      [ApplicationStatus.COMPLETED]: t('opportunities.status.completed'),
    }[status];
  };

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const requestGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoState('error');
      toast.error(t('map.geo.notSupported'));
      return;
    }
    setGeoState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoState('ready');
        toast.success(t('map.geo.located'));
      },
      () => {
        setGeoState('denied');
        toast.error(t('map.geo.denied'));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 }
    );
  };

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    const filtered = opportunities.filter((o) => {
      const canSeeHidden = currentUser?.role === UserRole.ADMIN || currentUser?.id === o.organizerId;
      if (o.isHidden && !canSeeHidden) return false;
      if (cat !== t('map.filters.all') && o.category !== cat) return false;
      if (type !== t('map.filters.anyType')) {
        const want =
          type === t('map.types.event')
            ? OpportunityType.EVENT
            : type === t('map.types.remote')
            ? OpportunityType.REMOTE
            : OpportunityType.LONG_TERM;
        if (o.type !== want) return false;
      }

      if (!includeRemote && o.type === OpportunityType.REMOTE) return false;
      if (query) {
        const hay = `${o.title} ${o.organization} ${o.location} ${o.category} ${(o.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const withDistance = filtered.map((o) => {
      const dist = o.geo ? haversineKm(center, o.geo) : undefined;
      return { o, dist };
    });

    const within = withDistance.filter(({ o, dist }) => {
      if (o.type === OpportunityType.REMOTE) return true;
      if (dist == null) return true; // unknown location stays
      return dist <= radiusKm;
    });

    const sorted = within.sort((a, b) => {
      if (sort === 'spots') {
        const la = Math.max(0, a.o.spotsTotal - a.o.spotsFilled);
        const lb = Math.max(0, b.o.spotsTotal - b.o.spotsFilled);
        return lb - la; // больше свободных мест — выше
      }
      if (sort === 'newest') return (b.o.id > a.o.id ? 1 : -1); // demo ordering
      const da = a.dist ?? Number.POSITIVE_INFINITY;
      const db = b.dist ?? Number.POSITIVE_INFINITY;
      return da - db;
    });

    return sorted;
  }, [opportunities, q, cat, type, includeRemote, center, radiusKm, sort, t, currentUser]);

  useEffect(() => {
    if (!selectedId) return;
    if (!rows.some((r) => r.o.id === selectedId)) setSelectedId(null);
  }, [rows, selectedId]);

  const mapPoints = useMemo(() => {
    return rows
      .filter(({ o }) => !!o.geo && o.type !== OpportunityType.REMOTE)
      .map(({ o }) => ({ id: o.id, lat: o.geo!.lat, lng: o.geo!.lng, label: o.title }));
  }, [rows]);

  const selectedRow = useMemo(() => rows.find((r) => r.o.id === selectedId) ?? null, [rows, selectedId]);
  const selected = selectedRow?.o ?? null;
  const selectedStatus = selected ? myApplicationsByOppId.get(selected.id) : undefined;
  const selectedStatusLabel = getStatusLabel(selectedStatus);

  const selectFromList = (o: { id: string; type: OpportunityType; geo?: { lat: number; lng: number } }) => {
    // В режиме карты выбирать "удалёнку" или без координат — UX-ловушка: маркера не будет.
    if (view === 'map' && (o.type === OpportunityType.REMOTE || !o.geo)) {
      setParam('view', 'list');
      toast.info(t('map.switchedToListForSelection'));
    }
    setSelectedId(o.id);
  };

  const tabs = [
    { id: 'map', label: t('map.tabs.map') },
    { id: 'list', label: t('map.tabs.list') },
  ];

  return (
    <PageContainer className="pb-20">
      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">{t('pages.map.title')}</h1>
          <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">{t('map.subtitle')}</p>
        </div>

        <div className="flex gap-3">
          <Button variant="secondary" onClick={requestGeolocation} disabled={geoState === 'loading'}>
            <LocateFixed size={18} />
            {geoState === 'loading' ? t('map.geo.locating') : t('map.geo.useMyLocation')}
          </Button>
          <Link to="/opportunities">
            <Button variant="secondary">{t('pages.map.toCatalog')}</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 text-stone-700">
                <SlidersHorizontal size={18} />
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('map.filters.title')}</div>
              </div>
              <PillTabs tabs={tabs} value={view} onChange={(id) => setParam('view', id)} layoutId="mapView" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Input
                  aria-label={t('map.filters.searchAria')}
                  icon={Search}
                  value={q}
                  onChange={(e) => setParam('q', e.target.value)}
                  placeholder={t('map.filters.searchPlaceholder')}
                />
              </div>
              <SelectField
                label={t('map.filters.category')}
                options={categories}
                value={cat}
                onChange={(v) => setParam('cat', v === t('map.filters.all') ? '' : v)}
              />
              <SelectField
                label={t('map.filters.type')}
                options={types}
                value={type}
                onChange={(v) => setParam('type', v === t('map.filters.anyType') ? '' : v)}
              />
            </div>

            <div className="mt-5 bg-gradient-to-br from-stone-50/90 via-stone-100/80 to-stone-200/50 border border-stone-300/70 rounded-3xl p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('map.filters.radius')}</div>
                <div className="text-xs font-bold text-stone-900 tabular-nums">
                  {radiusKm} {t('map.km')}
                </div>
              </div>
              <input
                type="range"
                min={5}
                max={200}
                step={5}
                value={radiusKm}
                onChange={(e) => setParam('r', String(e.target.value))}
                className="range-slider w-full mt-4"
                aria-label={t('map.filters.radius')}
                style={{ ['--range-value' as any]: `${Math.round(((radiusKm - 5) / (200 - 5)) * 100)}%` }}
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-stone-300/70 bg-white/80 px-3 py-1.5 font-semibold text-stone-700 hover:bg-white"
                  onClick={() => setParam('remote', includeRemote ? '0' : '1')}
                >
                  <span className={`w-4 h-4 rounded-full border ${includeRemote ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'}`} />
                  {t('map.filters.includeRemote')}
                </button>
                <SelectField
                  label={t('map.filters.sort')}
                  options={[t('map.sort.distance'), t('map.sort.spots'), t('map.sort.newest')]}
                  value={sort === 'spots' ? t('map.sort.spots') : sort === 'newest' ? t('map.sort.newest') : t('map.sort.distance')}
                  onChange={(v) => {
                    const next: SortMode = v === t('map.sort.spots') ? 'spots' : v === t('map.sort.newest') ? 'newest' : 'distance';
                    setParam('sort', next);
                  }}
                  className="w-[220px]"
                />
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('map.results', { count: rows.length })}</div>
                <button
                  type="button"
                  className="text-xs font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900"
                  onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
                >
                  {t('map.filters.reset')}
                </button>
              </div>

              {rows.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50">
                  <div className="text-stone-900 font-serif text-xl">{t('map.emptyTitle')}</div>
                  <div className="mt-2 text-stone-500 text-sm">{t('map.emptyDesc')}</div>
                </div>
              ) : (
                <div className="space-y-3">
                  {rows.map(({ o, dist }) => {
                    const active = o.id === selectedId;
                    const left = Math.max(0, o.spotsTotal - o.spotsFilled);
                    const appStatus = myApplicationsByOppId.get(o.id);
                    const statusLabel = getStatusLabel(appStatus);
                    const rating = organizerRatings.get(o.organizerId);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => selectFromList(o)}
                        className={`w-full text-left bg-white border rounded-[1.5rem] p-5 transition-all ${
                          active ? 'border-stone-900 shadow-md' : 'border-stone-200 hover:border-stone-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-serif text-lg text-stone-900 truncate">{o.title}</div>
                            <div className="mt-1 text-sm text-stone-500 truncate">{o.location}</div>
                            <button
                              type="button"
                              className="mt-2 text-[10px] font-bold uppercase tracking-widest text-amber-700 hover:text-amber-800"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/profile/${o.organizerId}`);
                              }}
                            >
                              {t('nav.profile')}
                            </button>
                            {rating && (
                              <div className="mt-2 flex items-center gap-2 text-xs text-stone-500">
                                {renderStars(Math.round(rating.avg))}
                                <span className="font-semibold text-stone-700 tabular-nums">{rating.avg.toFixed(1)}</span>
                                <span>({rating.count})</span>
                              </div>
                            )}
                            {statusLabel && (
                              <div className="mt-2">
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                                    appStatus === ApplicationStatus.APPROVED
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                      : appStatus === ApplicationStatus.PENDING
                                        ? 'bg-amber-50 text-amber-700 border-amber-100'
                                        : appStatus === ApplicationStatus.REJECTED
                                          ? 'bg-stone-100 text-stone-600 border-stone-200'
                                          : 'bg-stone-50 text-stone-700 border-stone-200'
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            {o.type === OpportunityType.REMOTE ? (
                              <div className="text-xs font-bold uppercase tracking-widest text-amber-700 bg-amber-50 border border-amber-100 px-3 py-1.5 rounded-full">
                                {t('map.remote')}
                              </div>
                            ) : dist != null ? (
                              <div className="text-xs font-bold text-stone-900 tabular-nums">{dist.toFixed(1)} {t('map.km')}</div>
                            ) : (
                              <div className="text-xs text-stone-400">{t('map.unknownDistance')}</div>
                            )}
                            <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-stone-400">
                              {t('map.spotsLeft', { count: left })}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-2 text-stone-700">
                <MapPin size={18} />
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('map.mapTitle')}</div>
              </div>
              <div className="text-xs text-stone-500 flex items-center gap-2">
                <Navigation size={14} className="text-stone-400" />
                <span className="tabular-nums">{center.lat.toFixed(3)}, {center.lng.toFixed(3)}</span>
              </div>
            </div>

            {view === 'list' ? (
              <div className="h-[520px] rounded-[1.5rem] bg-white border border-stone-200 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-stone-100 bg-stone-50/60">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('map.listModeTitle')}</div>
                  <div className="mt-1 text-sm text-stone-600">{t('map.listModeDesc')}</div>
                </div>
                <div className="flex-grow overflow-y-auto custom-scrollbar p-4 space-y-3">
                  {rows.map(({ o, dist }) => {
                    const active = o.id === selectedId;
                    const appStatus = myApplicationsByOppId.get(o.id);
                    const statusLabel = getStatusLabel(appStatus);
                    const rating = organizerRatings.get(o.organizerId);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => selectFromList(o)}
                        className={`w-full text-left rounded-[1.25rem] border p-4 transition-all ${
                          active ? 'border-stone-900 shadow-md' : 'border-stone-200 hover:border-stone-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex gap-4 items-start">
                          <div className="w-20 h-20 rounded-xl overflow-hidden bg-stone-100 shrink-0">
                            <img src={o.imageUrl} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-grow">
                            <div className="font-serif text-lg text-stone-900 truncate">{o.title}</div>
                            <div className="mt-1 text-xs text-stone-500 truncate">{o.organization}</div>
                            <button
                              type="button"
                              className="mt-2 text-[10px] font-bold uppercase tracking-widest text-amber-700 hover:text-amber-800"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/profile/${o.organizerId}`);
                              }}
                            >
                              {t('nav.profile')}
                            </button>
                            {rating && (
                              <div className="mt-2 flex items-center gap-2 text-[10px] text-stone-500">
                                {renderStars(Math.round(rating.avg))}
                                <span className="font-semibold text-stone-700 tabular-nums">{rating.avg.toFixed(1)}</span>
                                <span>({rating.count})</span>
                              </div>
                            )}
                            <div className="mt-3 flex items-center gap-2 text-xs text-stone-500">
                              <MapPin size={12} className="text-stone-400" />
                              <span className="truncate">{o.location}</span>
                            </div>
                            {statusLabel && (
                              <div className="mt-3">
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                                    appStatus === ApplicationStatus.APPROVED
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                      : appStatus === ApplicationStatus.PENDING
                                        ? 'bg-amber-50 text-amber-700 border-amber-100'
                                        : appStatus === ApplicationStatus.REJECTED
                                          ? 'bg-stone-100 text-stone-600 border-stone-200'
                                          : 'bg-stone-50 text-stone-700 border-stone-200'
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0 text-xs text-stone-500">
                            {o.type === OpportunityType.REMOTE ? (
                              <span className="px-2 py-1 rounded-full bg-amber-50 border border-amber-100 text-amber-700 font-bold uppercase text-[10px] tracking-widest">
                                {t('map.remote')}
                              </span>
                            ) : dist != null ? (
                              <div className="font-semibold text-stone-900 tabular-nums">{dist.toFixed(1)} {t('map.km')}</div>
                            ) : (
                              <div className="text-stone-400">{t('map.unknownDistance')}</div>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <OpenStreetMap center={center} points={mapPoints} selectedId={selectedId} onSelect={setSelectedId} />
            )}

            {selected && (
              <div className="mt-5 bg-stone-50 border border-stone-200 rounded-[2rem] p-6">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('map.selected')}</div>
                <div className="mt-2 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-2xl text-stone-900 truncate">{selected.title}</div>
                    <div className="mt-2 text-sm text-stone-600 truncate">{selected.location}</div>
                    {selectedStatusLabel && (
                      <div className="mt-3">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                            selectedStatus === ApplicationStatus.APPROVED
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : selectedStatus === ApplicationStatus.PENDING
                                ? 'bg-amber-50 text-amber-700 border-amber-100'
                                : selectedStatus === ApplicationStatus.REJECTED
                                  ? 'bg-stone-100 text-stone-600 border-stone-200'
                                  : 'bg-stone-50 text-stone-700 border-stone-200'
                          }`}
                        >
                          {selectedStatusLabel}
                        </span>
                      </div>
                    )}
                  </div>
                  <Button onClick={() => navigate(`/opportunities/${selected.id}`)} className="rounded-2xl">
                    {t('map.openDetails')}
                    <ArrowRight size={18} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};


import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useTranslation } from 'react-i18next';
import { MapPin, List, Loader2, ArrowRight, Filter } from 'lucide-react';
import { useAppStore } from '../store';
import { Button, EmptyState, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { Opportunity, OpportunityType } from '../types';

const DEFAULT_CENTER: L.LatLngTuple = [55.7558, 37.6173];
const DEFAULT_ZOOM = 5;

const categoriesFromOpportunities = (items: Opportunity[]): string[] => {
  const set = new Set<string>();
  items.forEach((o) => {
    if (o.category) set.add(o.category);
  });
  return ['all', ...Array.from(set).sort()];
};

function FlyToSelected({ selectedId, withGeo }: { selectedId: string | null; withGeo: Opportunity[] }) {
  const map = useMap();
  const opp = useMemo(() => withGeo.find((o) => o.id === selectedId), [withGeo, selectedId]);
  useEffect(() => {
    if (!opp?.geo) return;
    map.flyTo([opp.geo.lat, opp.geo.lng], 14, { duration: 0.5 });
  }, [opp, map]);
  return null;
}

export const MapPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { listOpportunities } = useAppStore();
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  const loadOpportunities = async () => {
    setLoading(true);
    const res = await listOpportunities({
      category: filterCategory === 'all' ? undefined : filterCategory,
      type: filterType === 'all' ? undefined : (filterType as OpportunityType),
      page: { limit: 200, cursor: null },
    });
    if (!res.ok) {
      toast.error(getApiErrorMessage(t, res.error));
      setItems([]);
    } else {
      setItems(res.page.items);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadOpportunities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, filterType]);

  const categories = useMemo(() => categoriesFromOpportunities(items), [items]);
  const filtered = useMemo(() => {
    return items.filter((o) => {
      if (o.isHidden) return false;
      const matchCat = filterCategory === 'all' || o.category === filterCategory;
      const matchType = filterType === 'all' || o.type === filterType;
      return matchCat && matchType;
    });
  }, [items, filterCategory, filterType]);

  const withGeo = useMemo(() => filtered.filter((o) => o.geo?.lat != null && o.geo?.lng != null), [filtered]);
  const withoutGeo = useMemo(() => filtered.filter((o) => !o.geo?.lat || !o.geo?.lng), [filtered]);

  const selected = useMemo(() => filtered.find((o) => o.id === selectedId), [filtered, selectedId]);

  const icon = L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:#0c0a09;color:#fafaf9;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;border:2px solid #fafaf9;">📍</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

  if (loading && items.length === 0) {
    return (
      <div className="pt-24 min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-stone-400" />
          <p className="text-stone-500">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-16 flex flex-col h-[calc(100vh-4rem)]">
      <div className="px-4 py-2 border-b border-stone-200 bg-white/80 backdrop-blur-sm flex-shrink-0">
        <h1 className="text-xl font-serif text-stone-900">{t('map.mapTitle')}</h1>
        <p className="text-sm text-stone-500">{t('map.subtitle')}</p>
      </div>

      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Sidebar: filters + list */}
        <aside className="w-full md:w-80 lg:w-96 flex-shrink-0 border-b md:border-b-0 md:border-r border-stone-200 bg-white flex flex-col overflow-hidden">
          <div className="p-3 border-b border-stone-100 space-y-2 flex-shrink-0">
            <div className="flex items-center gap-2 text-stone-600 text-sm">
              <Filter size={16} />
              {t('map.filters.title')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                aria-label={t('map.filters.category')}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'all' ? t('map.filters.all') : c}
                  </option>
                ))}
              </select>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                aria-label={t('map.filters.type')}
              >
                <option value="all">{t('map.filters.anyType')}</option>
                <option value={OpportunityType.Event}>{t('map.types.event')}</option>
                <option value={OpportunityType.REMOTE}>{t('map.types.remote')}</option>
                <option value={OpportunityType.LONG_TERM}>{t('map.types.longTerm')}</option>
              </select>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            <p className="text-xs text-stone-500 px-2 mb-2">
              {t('map.results', { count: filtered.length })}
            </p>
            {filtered.length === 0 ? (
              <EmptyState
                title={t('map.emptyTitle')}
                description={t('map.emptyDesc')}
                action={
                  <Link to="/opportunities">
                    <Button variant="primary">{t('map.toCatalog')}</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-1">
                {withGeo.map((opp) => (
                  <li key={opp.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(opp.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                        selectedId === opp.id
                          ? 'bg-stone-100 border-stone-300'
                          : 'border-transparent hover:bg-stone-50'
                      }`}
                    >
                      <span className="font-medium text-stone-900 truncate block">{opp.title}</span>
                      <span className="text-xs text-stone-500">{opp.organization}</span>
                      <span className="text-xs text-stone-400 ml-1">
                        {t('map.spotsLeft', { count: opp.spotsTotal - opp.spotsFilled })}
                      </span>
                    </button>
                  </li>
                ))}
                {withoutGeo.length > 0 && (
                  <>
                    <li className="px-2 py-1 text-xs text-stone-400 flex items-center gap-1">
                      <List size={12} />
                      {t('map.listModeTitle')} ({withoutGeo.length})
                    </li>
                    {withoutGeo.map((opp) => (
                      <li key={opp.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(opp.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                            selectedId === opp.id
                              ? 'bg-stone-100 border-stone-300'
                              : 'border-transparent hover:bg-stone-50'
                          }`}
                        >
                          <span className="font-medium text-stone-900 truncate block">{opp.title}</span>
                          <span className="text-xs text-stone-500">{opp.organization}</span>
                        </button>
                      </li>
                    ))}
                  </>
                )}
              </ul>
            )}
          </div>
          {selected && (
            <div className="p-3 border-t border-stone-200 bg-stone-50 flex-shrink-0">
              <p className="text-sm font-medium text-stone-900 truncate">{selected.title}</p>
              <p className="text-xs text-stone-500">{selected.organization}</p>
              <Button
                variant="primary"
                size="sm"
                className="mt-2 w-full inline-flex items-center justify-center gap-2"
                onClick={() => navigate(`/opportunities/${selected.id}`)}
              >
                {t('map.openDetails')}
                <ArrowRight size={14} />
              </Button>
            </div>
          )}
        </aside>

        {/* Map */}
        <div className="flex-1 min-h-[300px] md:min-h-0 relative">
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
            <MapContainer
              center={DEFAULT_CENTER}
              zoom={DEFAULT_ZOOM}
              className="h-full w-full"
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FlyToSelected selectedId={selectedId} withGeo={withGeo} />
              {withGeo.map((opp) => (
                <Marker
                  key={opp.id}
                  position={[opp.geo!.lat, opp.geo!.lng]}
                  icon={icon}
                  eventHandlers={{
                    click: () => setSelectedId(opp.id),
                  }}
                >
                  <Popup>
                    <div className="min-w-[160px]">
                      <p className="font-medium text-stone-900">{opp.title}</p>
                      <p className="text-xs text-stone-500">{opp.organization}</p>
                      <Button
                        variant="primary"
                        size="sm"
                        className="mt-2"
                        onClick={() => navigate(`/opportunities/${opp.id}`)}
                      >
                        {t('map.openDetails')}
                      </Button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>
      </div>
    </div>
  );
};

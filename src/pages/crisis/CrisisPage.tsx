import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, MapPin, Users, Clock, Navigation } from 'lucide-react';
import { useCrisisSocket, type Crisis, type CrisisSeverity } from '../../hooks/useCrisisSocket';
import { haversineKm } from '../../../utils/geo';

// ─── Severity config ────────────────────────────────────────────────────────

const SEVERITY_CONFIG: Record<
  CrisisSeverity,
  { label: string; emoji: string; bg: string; text: string; border: string; order: number }
> = {
  CRITICAL: {
    label: 'CRITICAL',
    emoji: '🚨',
    bg: 'bg-red-100 dark:bg-red-900/30',
    text: 'text-red-700 dark:text-red-400',
    border: 'border-red-300 dark:border-red-700',
    order: 0,
  },
  HIGH: {
    label: 'HIGH',
    emoji: '🔴',
    bg: 'bg-orange-100 dark:bg-orange-900/30',
    text: 'text-orange-700 dark:text-orange-400',
    border: 'border-orange-300 dark:border-orange-700',
    order: 1,
  },
  MEDIUM: {
    label: 'MEDIUM',
    emoji: '🟠',
    bg: 'bg-yellow-100 dark:bg-yellow-900/30',
    text: 'text-yellow-700 dark:text-yellow-500',
    border: 'border-yellow-300 dark:border-yellow-700',
    order: 2,
  },
  LOW: {
    label: 'LOW',
    emoji: '🟡',
    bg: 'bg-green-100 dark:bg-green-900/30',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-300 dark:border-green-700',
    order: 3,
  },
};

// ─── Mock fallback data ───────────────────────────────────────────────────────

const MOCK_CRISES: Crisis[] = [
  {
    id: 'c1',
    title: 'Наводнение в Южном районе',
    description:
      'Сильные осадки привели к затоплению жилых кварталов. Необходима эвакуация пожилых жителей и доставка гуманитарной помощи.',
    severity: 'CRITICAL',
    organization: 'МЧС Добровольцы',
    organizationId: 'org_mchg',
    location: 'Южный район, ул. Речная, 12',
    geo: { lat: 55.6973, lng: 37.5817 },
    volunteersNeeded: 15,
    volunteersResponding: 8,
    skills: ['Физический труд', 'Медицина', 'Логистика'],
    volunteers: [],
    createdAt: new Date(Date.now() - 23 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    status: 'ACTIVE',
  },
  {
    id: 'c2',
    title: 'Пожар в приюте для животных',
    description:
      'Частичное возгорание в приюте. Животные эвакуированы, но нужна помощь с временным размещением.',
    severity: 'HIGH',
    organization: 'Зооволонтёры Москвы',
    organizationId: 'org_zoo',
    location: 'ул. Парковая, 5, Москва',
    geo: { lat: 55.7558, lng: 37.7173 },
    volunteersNeeded: 10,
    volunteersResponding: 4,
    skills: ['Уход за животными', 'Ветеринария'],
    volunteers: [],
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    status: 'ACTIVE',
  },
  {
    id: 'c3',
    title: 'Сбор помощи для пострадавших от урагана',
    description:
      'Ураган повредил крыши в нескольких деревнях. Собираем стройматериалы, одежду и продукты.',
    severity: 'MEDIUM',
    organization: 'Фонд Помощи',
    organizationId: 'org_fond',
    location: 'Склад, пр. Победы 88',
    geo: { lat: 55.7799, lng: 37.6236 },
    volunteersNeeded: 20,
    volunteersResponding: 18,
    skills: ['Сортировка', 'Упаковка'],
    volunteers: [],
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    status: 'ACTIVE',
  },
  {
    id: 'c4',
    title: 'Поиск пропавшего ребёнка',
    description: 'Ребёнок 8 лет не вернулся домой после прогулки. Нужна помощь в поиске.',
    severity: 'CRITICAL',
    organization: 'Лиза Алерт',
    organizationId: 'org_lisa',
    location: 'Лесопарк Битца, Москва',
    geo: { lat: 55.6131, lng: 37.5797 },
    volunteersNeeded: 30,
    volunteersResponding: 22,
    skills: ['Поиск и спасение', 'Ориентирование'],
    volunteers: [],
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    status: 'ACTIVE',
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── CrisisCard ──────────────────────────────────────────────────────────────

interface CrisisCardProps {
  crisis: Crisis;
  userLocation: { lat: number; lng: number } | null;
}

const CrisisCard: React.FC<CrisisCardProps> = ({ crisis, userLocation }) => {
  const cfg = SEVERITY_CONFIG[crisis.severity];
  const isFull = crisis.volunteersResponding >= crisis.volunteersNeeded;
  const isCritical = crisis.severity === 'CRITICAL';
  const distanceKm =
    userLocation
      ? haversineKm(userLocation, crisis.geo)
      : null;

  const progressPct = Math.min(
    100,
    Math.round((crisis.volunteersResponding / crisis.volunteersNeeded) * 100),
  );

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -32 }}
      animate={
        isCritical
          ? {
              opacity: 1,
              y: 0,
              boxShadow: [
                '0 0 0 0 rgba(239,68,68,0)',
                '0 0 0 8px rgba(239,68,68,0.18)',
                '0 0 0 0 rgba(239,68,68,0)',
              ],
            }
          : { opacity: 1, y: 0 }
      }
      transition={
        isCritical
          ? { duration: 0.4, boxShadow: { repeat: Infinity, duration: 2.2, ease: 'easeInOut' } }
          : { duration: 0.4 }
      }
      className={`relative bg-white dark:bg-gray-900 rounded-2xl border ${cfg.border} p-5 flex flex-col gap-3 hover:shadow-lg transition-shadow cursor-pointer`}
    >
      {/* Severity + time */}
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${cfg.bg} ${cfg.text}`}
        >
          <span>{cfg.emoji}</span>
          {cfg.label}
        </span>
        <span className="text-xs text-stone-400 dark:text-gray-500 flex items-center gap-1 shrink-0">
          <Clock size={12} />
          {formatTimeAgo(crisis.createdAt)}
        </span>
      </div>

      {/* Title & description */}
      <div>
        <h3 className="font-semibold text-stone-900 dark:text-gray-100 text-base leading-snug">
          {crisis.title}
        </h3>
        <p className="text-sm text-stone-500 dark:text-gray-400 mt-1 line-clamp-2">
          {crisis.description}
        </p>
      </div>

      {/* Meta row */}
      <div className="flex items-center gap-2 flex-wrap text-xs text-stone-500 dark:text-gray-400">
        <span className="font-medium text-stone-700 dark:text-gray-300 shrink-0">
          {crisis.organization}
        </span>
        {distanceKm !== null && (
          <span className="flex items-center gap-1 shrink-0">
            <Navigation size={11} />
            {distanceKm < 1
              ? `${Math.round(distanceKm * 1000)} m`
              : `${distanceKm.toFixed(1)} km`}
          </span>
        )}
        <span className="flex items-center gap-1 ml-auto">
          <MapPin size={11} />
          <span className="truncate max-w-[160px]">{crisis.location}</span>
        </span>
      </div>

      {/* Volunteer progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-gray-400">
          <span className="flex items-center gap-1">
            <Users size={12} />
            {crisis.volunteersResponding}/{crisis.volunteersNeeded} responding
          </span>
          <span className={isFull ? 'text-stone-400' : 'text-emerald-600 dark:text-emerald-400'}>
            {isFull ? 'Staffed' : `${crisis.volunteersNeeded - crisis.volunteersResponding} needed`}
          </span>
        </div>
        <div className="h-1.5 bg-stone-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              isFull
                ? 'bg-stone-400 dark:bg-gray-600'
                : isCritical
                  ? 'bg-red-500'
                  : 'bg-emerald-500'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* CTA */}
      <Link
        to={`/crisis/${crisis.id}`}
        className={`mt-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
          isFull
            ? 'bg-stone-100 dark:bg-gray-800 text-stone-400 dark:text-gray-500'
            : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-sm hover:shadow-md'
        }`}
        aria-disabled={isFull}
        onClick={isFull ? (e) => e.preventDefault() : undefined}
      >
        {isFull ? 'Full' : 'Respond →'}
      </Link>
    </motion.div>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

type Tab = 'all' | 'near';

export default function CrisisPage() {
  const [tab, setTab] = useState<Tab>('all');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationRequested, setLocationRequested] = useState(false);

  const { activeCrises: socketCrises, connected } = useCrisisSocket();

  const crises = socketCrises.length > 0 ? socketCrises : MOCK_CRISES;
  const hasCritical = crises.some((c) => c.severity === 'CRITICAL');

  useEffect(() => {
    if (tab === 'near' && !locationRequested) {
      setLocationRequested(true);
      navigator.geolocation?.getCurrentPosition(
        (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {},
      );
    }
  }, [tab, locationRequested]);

  const sorted = useMemo(() => {
    const withDist = crises.map((c) => ({
      ...c,
      distanceKm: userLocation ? haversineKm(userLocation, c.geo) : null,
    }));

    if (tab === 'near' && userLocation) {
      return [...withDist]
        .filter((c) => (c.distanceKm ?? Infinity) <= 50)
        .sort((a, b) => {
          const s = SEVERITY_CONFIG[a.severity].order - SEVERITY_CONFIG[b.severity].order;
          return s !== 0 ? s : (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
        });
    }

    return [...withDist].sort((a, b) => {
      const s = SEVERITY_CONFIG[a.severity].order - SEVERITY_CONFIG[b.severity].order;
      return s !== 0 ? s : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [crises, tab, userLocation]);

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-gray-950 pt-28 pb-16">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1 flex-wrap">
            <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-gray-100">
              Crisis Response 🚨
            </h1>
            {hasCritical && (
              <motion.span
                animate={{ scale: [1, 1.12, 1], opacity: [1, 0.65, 1] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold"
              >
                <AlertTriangle size={12} />
                CRITICAL ACTIVE
              </motion.span>
            )}
          </div>
          <p className="text-stone-500 dark:text-gray-400 text-sm flex items-center gap-2">
            Real-time volunteer coordination for active crises
            {connected && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['all', 'near'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                tab === t
                  ? 'bg-stone-900 dark:bg-gray-100 text-white dark:text-gray-900 shadow-sm'
                  : 'bg-white dark:bg-gray-800 text-stone-600 dark:text-gray-300 border border-stone-200 dark:border-gray-700 hover:border-stone-300 dark:hover:border-gray-600'
              }`}
            >
              {t === 'all' ? 'All Crises' : '📍 Near Me'}
            </button>
          ))}
        </div>

        {/* Feed */}
        <motion.div layout className="flex flex-col gap-4">
          <AnimatePresence initial={false} mode="popLayout">
            {sorted.length > 0 ? (
              sorted.map((crisis) => (
                <CrisisCard key={crisis.id} crisis={crisis} userLocation={userLocation} />
              ))
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-20 text-stone-400 dark:text-gray-500"
              >
                {tab === 'near'
                  ? '🌍 No active crises within 50 km of your location'
                  : '✅ No active crises right now'}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

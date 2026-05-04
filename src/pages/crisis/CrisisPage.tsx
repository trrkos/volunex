import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Clock, MapPin, Navigation, Users } from 'lucide-react';
import { useCrisisSocket, type Crisis, type CrisisSeverity } from '../../hooks/useCrisisSocket';
import { haversineKm } from '../../../utils/geo';
import { DEMO_CRISES } from './demoCrises';

const SEVERITY_CONFIG: Record<
  CrisisSeverity,
  { label: string; bg: string; text: string; border: string; order: number }
> = {
  CRITICAL: {
    label: 'Критично',
    bg: 'bg-red-100 dark:bg-red-900/30',
    text: 'text-red-700 dark:text-red-400',
    border: 'border-red-300 dark:border-red-700',
    order: 0,
  },
  HIGH: {
    label: 'Высокий приоритет',
    bg: 'bg-orange-100 dark:bg-orange-900/30',
    text: 'text-orange-700 dark:text-orange-400',
    border: 'border-orange-300 dark:border-orange-700',
    order: 1,
  },
  MEDIUM: {
    label: 'Средний приоритет',
    bg: 'bg-yellow-100 dark:bg-yellow-900/30',
    text: 'text-yellow-700 dark:text-yellow-500',
    border: 'border-yellow-300 dark:border-yellow-700',
    order: 2,
  },
  LOW: {
    label: 'Низкий приоритет',
    bg: 'bg-green-100 dark:bg-green-900/30',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-300 dark:border-green-700',
    order: 3,
  },
};

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'только что';
  if (mins < 60) return `${mins} мин назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  return `${Math.floor(hrs / 24)} дн. назад`;
}

interface CrisisCardProps {
  crisis: Crisis;
  userLocation: { lat: number; lng: number } | null;
}

const CrisisCard: React.FC<CrisisCardProps> = ({ crisis, userLocation }) => {
  const cfg = SEVERITY_CONFIG[crisis.severity];
  const isFull = crisis.volunteersResponding >= crisis.volunteersNeeded;
  const isCritical = crisis.severity === 'CRITICAL';
  const distanceKm = userLocation ? haversineKm(userLocation, crisis.geo) : null;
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
      className={`relative flex cursor-pointer flex-col gap-3 rounded-2xl border bg-white p-5 transition-shadow hover:shadow-lg dark:bg-gray-900 ${cfg.border}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${cfg.bg} ${cfg.text}`}
        >
          {cfg.label}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs text-stone-400 dark:text-gray-500">
          <Clock size={12} />
          {formatTimeAgo(crisis.createdAt)}
        </span>
      </div>

      <div>
        <h3 className="text-base font-semibold leading-snug text-stone-900 dark:text-gray-100">
          {crisis.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-stone-500 dark:text-gray-400">
          {crisis.description}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-gray-400">
        <span className="shrink-0 font-medium text-stone-700 dark:text-gray-300">
          {crisis.organization}
        </span>
        {distanceKm !== null && (
          <span className="flex shrink-0 items-center gap-1">
            <Navigation size={11} />
            {distanceKm < 1
              ? `${Math.round(distanceKm * 1000)} м`
              : `${distanceKm.toFixed(1)} км`}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1">
          <MapPin size={11} />
          <span className="max-w-[160px] truncate">{crisis.location}</span>
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-gray-400">
          <span className="flex items-center gap-1">
            <Users size={12} />
            {crisis.volunteersResponding}/{crisis.volunteersNeeded} откликнулись
          </span>
          <span className={isFull ? 'text-stone-400' : 'text-emerald-600 dark:text-emerald-400'}>
            {isFull ? 'Команда собрана' : `нужно ещё ${crisis.volunteersNeeded - crisis.volunteersResponding}`}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-gray-800">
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

      <Link
        to={`/crisis/${crisis.id}`}
        className={`mt-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
          isFull
            ? 'bg-stone-100 text-stone-400 dark:bg-gray-800 dark:text-gray-500'
            : 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 hover:shadow-md active:scale-95'
        }`}
        aria-disabled={isFull}
        onClick={isFull ? (e) => e.preventDefault() : undefined}
      >
        {isFull ? 'Команда собрана' : 'Откликнуться →'}
      </Link>
    </motion.div>
  );
};

type Tab = 'all' | 'near';

export default function CrisisPage() {
  const [tab, setTab] = useState<Tab>('all');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationRequested, setLocationRequested] = useState(false);

  const { activeCrises: socketCrises, connected } = useCrisisSocket();

  const crises = socketCrises.length > 0 ? socketCrises : DEMO_CRISES;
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
    <div className="min-h-screen bg-stone-50 pb-16 pt-28 dark:bg-gray-950">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <div className="mb-6">
          <div className="mb-1 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-bold text-stone-900 dark:text-gray-100">
              Кризисное реагирование
            </h1>
            {hasCritical && (
              <motion.span
                animate={{ scale: [1, 1.12, 1], opacity: [1, 0.65, 1] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                className="flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white"
              >
                <AlertTriangle size={12} />
                Активный кризисный режим
              </motion.span>
            )}
          </div>
          <p className="flex items-center gap-2 text-sm text-stone-500 dark:text-gray-400">
            Координационная витрина для срочных волонтёрских ситуаций
            {connected && (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Подключено
              </span>
            )}
          </p>
        </div>

        <div className="mb-6 flex gap-2">
          {(['all', 'near'] as const).map((nextTab) => (
            <button
              key={nextTab}
              type="button"
              onClick={() => setTab(nextTab)}
              className={`rounded-full px-5 py-2 text-sm font-medium transition-all ${
                tab === nextTab
                  ? 'bg-stone-900 text-white shadow-sm dark:bg-gray-100 dark:text-gray-900'
                  : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:border-gray-600'
              }`}
            >
              {nextTab === 'all' ? 'Все ситуации' : 'Рядом со мной'}
            </button>
          ))}
        </div>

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
                className="py-20 text-center text-stone-400 dark:text-gray-500"
              >
                {tab === 'near'
                  ? 'Рядом с вами нет активных ситуаций'
                  : 'Сейчас нет активных ситуаций'}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

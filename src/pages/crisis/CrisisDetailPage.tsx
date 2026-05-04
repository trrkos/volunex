import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { getAuthHeaders } from '../../../api';
import { useCrisisSocket, type Crisis, type CrisisSeverity, type CrisisVolunteer } from '../../hooks/useCrisisSocket';
import { findDemoCrisisById, getDemoCrisisById } from './demoCrises';

const SEVERITY_LABELS: Record<CrisisSeverity, string> = {
  CRITICAL: 'Критично',
  HIGH: 'Высокий приоритет',
  MEDIUM: 'Средний приоритет',
  LOW: 'Низкий приоритет',
};

const SEVERITY_COLORS: Record<CrisisSeverity, string> = {
  CRITICAL: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  HIGH: 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  MEDIUM: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
  LOW: 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300',
};

type UserResponseStatus = 'none' | 'accepted' | 'declined';

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'только что';
  if (mins < 60) return `${mins} мин назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  return `${Math.floor(hrs / 24)} дн. назад`;
}

const VolunteerAvatar: React.FC<{ volunteer: CrisisVolunteer }> = ({ volunteer }) => {
  const statusColors: Record<string, string> = {
    ACCEPTED: 'ring-emerald-400',
    DECLINED: 'ring-red-400',
    PENDING: 'ring-stone-300 dark:ring-gray-600',
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`relative rounded-full ring-2 ${statusColors[volunteer.status]}`}>
        <img
          src={volunteer.avatar}
          alt={volunteer.name}
          className="h-9 w-9 rounded-full object-cover"
        />
        {volunteer.status === 'ACCEPTED' && (
          <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-900" />
        )}
      </div>
      <span className="max-w-[56px] truncate text-center text-[10px] leading-tight text-stone-500 dark:text-gray-400">
        {volunteer.name}
      </span>
    </div>
  );
};

function buildDemoFeed(crisis: Crisis) {
  return [
    `${crisis.organization}: штаб обновил список нужных навыков.`,
    `${crisis.volunteersResponding} волонтёров уже подтвердили готовность.`,
    `Точка сбора: ${crisis.location}. Детали уточняются координатором.`,
  ];
}

export default function CrisisDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAppStore();
  const { activeCrises, liveEvents } = useCrisisSocket(id);
  const [crisis, setCrisis] = useState<Crisis | null>(null);
  const [responseStatus, setResponseStatus] = useState<UserResponseStatus>('none');

  useEffect(() => {
    const fromSocket = activeCrises.find((c) => c.id === id);
    if (fromSocket) {
      setCrisis(fromSocket);
      return;
    }
    const demoCrisis = findDemoCrisisById(id);
    if (demoCrisis) {
      setCrisis(demoCrisis);
      return;
    }

    const fetchCrisis = async () => {
      try {
        const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
        const url = base ? `${base}/api/crisis/${id}` : null;
        if (!url) {
          setCrisis(getDemoCrisisById(id));
          return;
        }
        const res = await fetch(url, {
          headers: currentUser ? getAuthHeaders() : {},
          credentials: 'include',
        });
        setCrisis(res.ok ? await res.json() : getDemoCrisisById(id));
      } catch {
        setCrisis(getDemoCrisisById(id));
      }
    };

    fetchCrisis();
  }, [id, activeCrises, currentUser]);

  const handleAccept = useCallback(() => setResponseStatus('accepted'), []);
  const handleDecline = useCallback(() => setResponseStatus('declined'), []);

  const demoFeed = useMemo(() => (crisis ? buildDemoFeed(crisis) : []), [crisis]);

  if (!crisis) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 pt-28 dark:bg-gray-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-stone-200 border-t-stone-900 dark:border-gray-700 dark:border-t-gray-200" />
      </div>
    );
  }

  const isAccepted = responseStatus === 'accepted';
  const isDeclined = responseStatus === 'declined';
  const neededLeft = Math.max(0, crisis.volunteersNeeded - crisis.volunteersResponding);

  return (
    <div className="min-h-screen bg-stone-50 pb-16 pt-28 dark:bg-gray-950">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('/crisis')}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 shadow-sm transition-all hover:shadow-md dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
        >
          <ArrowLeft size={16} />
          Все ситуации
        </button>

        <div className="overflow-hidden rounded-[2rem] border border-stone-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="relative min-h-64 bg-stone-900 px-6 py-8 text-white sm:px-8">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(239,68,68,0.28),transparent_32%),radial-gradient(circle_at_80%_0%,rgba(16,185,129,0.18),transparent_28%)]" />
            <div className="relative">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${SEVERITY_COLORS[crisis.severity]}`}>
                  <AlertTriangle size={13} />
                  {SEVERITY_LABELS[crisis.severity]}
                </span>
                {crisis.severity === 'CRITICAL' && (
                  <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
                    Срочно
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs text-stone-300">
                  <Clock size={13} />
                  обновлено {formatTimeAgo(crisis.updatedAt)}
                </span>
              </div>

              <h1 className="max-w-3xl font-serif text-3xl font-bold leading-tight sm:text-5xl">
                {crisis.title}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-200 sm:text-base">
                {crisis.description}
              </p>

              <div className="mt-6 grid gap-3 text-sm text-stone-200 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <MapPin size={16} className="shrink-0 text-stone-400" />
                  {crisis.location}
                </div>
                <div className="flex items-center gap-2">
                  <Users size={16} className="shrink-0 text-stone-400" />
                  {crisis.volunteersResponding}/{crisis.volunteersNeeded} откликнулись, нужно ещё {neededLeft}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-6 lg:grid-cols-[1fr_320px] lg:p-8">
            <div className="space-y-6">
              <section>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                  Нужные навыки
                </h2>
                <div className="flex flex-wrap gap-2">
                  {crisis.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-700 dark:bg-gray-800 dark:text-gray-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </section>

              {crisis.volunteers.length > 0 && (
                <section>
                  <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                    Волонтёры ({crisis.volunteersResponding}/{crisis.volunteersNeeded})
                  </h2>
                  <div className="flex flex-wrap gap-3">
                    {crisis.volunteers.map((volunteer) => (
                      <VolunteerAvatar key={volunteer.id} volunteer={volunteer} />
                    ))}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-stone-100 bg-stone-50 p-5 dark:border-gray-800 dark:bg-gray-800/60">
                <div className="mb-4 flex items-center gap-2">
                  <Radio size={16} className="text-emerald-500" />
                  <h2 className="text-sm font-semibold text-stone-800 dark:text-gray-200">Лента обновлений</h2>
                </div>
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {liveEvents.length > 0
                      ? liveEvents.map((evt) => (
                          <motion.div
                            key={evt.id}
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="rounded-xl bg-white px-3 py-2 text-sm text-stone-700 dark:bg-gray-900 dark:text-gray-300"
                          >
                            {evt.text}
                          </motion.div>
                        ))
                      : demoFeed.map((text) => (
                          <motion.div
                            key={text}
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="rounded-xl bg-white px-3 py-2 text-sm text-stone-700 dark:bg-gray-900 dark:text-gray-300"
                          >
                            {text}
                          </motion.div>
                        ))}
                  </AnimatePresence>
                  {demoFeed.length === 0 && liveEvents.length === 0 && (
                    <p className="py-6 text-center text-sm text-stone-400 dark:text-gray-500">
                      Ожидаем обновлений
                    </p>
                  )}
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-stone-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="mb-4">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                  Организация
                </div>
                <div className="mt-1 font-serif text-xl text-stone-900 dark:text-gray-100">
                  {crisis.organization}
                </div>
              </div>

              <div className="border-t border-stone-100 pt-4 dark:border-gray-800">
                <AnimatePresence mode="wait">
                  {responseStatus === 'none' && (
                    <motion.div
                      key="none"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="space-y-3"
                    >
                      <p className="text-sm font-semibold text-stone-800 dark:text-gray-200">
                        Готовы помочь?
                      </p>
                      <button
                        type="button"
                        onClick={handleAccept}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-95"
                      >
                        <CheckCircle2 size={16} />
                        Принять участие
                      </button>
                      <button
                        type="button"
                        onClick={handleDecline}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-100 py-3 text-sm font-semibold text-stone-600 transition-all hover:bg-stone-200 active:scale-95 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                      >
                        <XCircle size={16} />
                        Отказаться
                      </button>
                    </motion.div>
                  )}

                  {isAccepted && (
                    <motion.div
                      key="accepted"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-3"
                    >
                      <div className="flex items-center gap-2 font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={20} />
                        Вы откликнулись
                      </div>
                      <p className="text-sm text-stone-500 dark:text-gray-400">
                        Координатор увидит ваш отклик в демонстрационном сценарии.
                      </p>
                      <button
                        type="button"
                        onClick={handleDecline}
                        className="text-xs font-medium text-stone-400 underline transition-colors hover:text-red-500"
                      >
                        Я не смогу участвовать
                      </button>
                    </motion.div>
                  )}

                  {isDeclined && (
                    <motion.div
                      key="declined"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-3"
                    >
                      <span className="text-sm text-stone-500 dark:text-gray-400">Вы отказались от участия</span>
                      <button
                        type="button"
                        onClick={handleAccept}
                        className="text-xs font-medium text-emerald-600 transition-colors hover:underline dark:text-emerald-400"
                      >
                        Передумали? Принять участие
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                to="/crisis"
                className="mt-5 flex items-center justify-center rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                Вернуться ко всем ситуациям
              </Link>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

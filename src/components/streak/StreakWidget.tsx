import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Snowflake, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from '../../../api/client';

type StreakStats = {
  currentStreak: number;
  longestStreak: number;
  streakFreezeAvailable: boolean;
  todayCompleted: boolean;
  nextMilestone: number | null;
  recentDays: string[];
};

type SocketUpdatePayload = {
  currentStreak: number;
  longestStreak: number;
  milestone?: number | null;
};

type SocketLostPayload = {
  previousStreak: number;
};

type ToastState = {
  id: number;
  text: string;
};

const readApiBase = (): string => (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

const readWsBase = (): string => {
  const apiBase = readApiBase();
  return apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase;
};

const toIsoDate = (d: Date): string => {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
    .toISOString()
    .slice(0, 10);
};

const buildLast7Days = (): string[] => {
  const today = new Date();
  const days: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const next = new Date(today);
    next.setUTCDate(today.getUTCDate() - i);
    days.push(toIsoDate(next));
  }
  return days;
};

const defaultStats: StreakStats = {
  currentStreak: 0,
  longestStreak: 0,
  streakFreezeAvailable: true,
  todayCompleted: false,
  nextMilestone: 7,
  recentDays: [],
};

export const StreakWidget: React.FC = () => {
  const [stats, setStats] = useState<StreakStats>(defaultStats);
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const apiBase = readApiBase();
    if (!token || !apiBase) return;

    const loadStats = async () => {
      try {
        const res = await fetch(`${apiBase}/streak/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const payload = (await res.json()) as StreakStats;
        setStats(payload);
      } catch {
        // ignore network hiccups, widget still works with defaults
      }
    };

    void loadStats();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    const wsBase = readWsBase();
    if (!token || !wsBase) return;

    const socket: Socket = io(`${wsBase}/notifications`, {
      auth: { token },
      transports: ['websocket'],
    });

    const onUpdated = (payload: SocketUpdatePayload) => {
      setStats((prev) => ({
        ...prev,
        currentStreak: payload.currentStreak,
        longestStreak: payload.longestStreak,
      }));
      if (payload.milestone) {
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 } });
        setToast({
          id: Date.now(),
          text: `${payload.milestone}-day streak! You're on fire!`,
        });
      }
    };

    const onLost = (payload: SocketLostPayload) => {
      setStats((prev) => ({ ...prev, currentStreak: 0 }));
      setToast({
        id: Date.now(),
        text: `Your ${payload.previousStreak}-day streak ended. Start fresh today!`,
      });
    };

    socket.on('streak:updated', onUpdated);
    socket.on('streak:lost', onLost);

    return () => {
      socket.off('streak:updated', onUpdated);
      socket.off('streak:lost', onLost);
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const last7Days = useMemo(() => buildLast7Days(), []);
  const activeDays = useMemo(() => new Set(stats.recentDays), [stats.recentDays]);
  const daysToMilestone =
    stats.nextMilestone && stats.nextMilestone > stats.currentStreak
      ? stats.nextMilestone - stats.currentStreak
      : 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`w-full rounded-2xl border p-4 text-left transition-all ${
          stats.currentStreak > 7
            ? 'border-orange-200 bg-orange-50 shadow-lg shadow-orange-200/40 animate-pulse'
            : 'border-stone-200 bg-white hover:border-stone-300'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-100 p-2 text-orange-600">
              <Flame size={18} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-stone-500">Daily streak</div>
              <div className="text-sm text-stone-500">Tap for details</div>
            </div>
          </div>
          <motion.div
            key={stats.currentStreak}
            initial={{ scale: 0.8, opacity: 0.4 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 16 }}
            className="text-2xl font-serif text-stone-900 tabular-nums"
          >
            {stats.currentStreak}
          </motion.div>
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-stone-900/40 px-4"
          >
            <div className="mx-auto mt-24 w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-2xl font-serif text-stone-900">Your streak</h3>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl p-2 text-stone-500 hover:bg-stone-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div className="text-xs uppercase tracking-wider text-stone-500">Current</div>
                  <div className="mt-1 text-3xl font-serif text-stone-900">{stats.currentStreak}</div>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div className="text-xs uppercase tracking-wider text-stone-500">Longest</div>
                  <div className="mt-1 text-3xl font-serif text-stone-900">{stats.longestStreak}</div>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">Last 7 days</div>
                <div className="grid grid-cols-7 gap-2">
                  {last7Days.map((day) => (
                    <div
                      key={day}
                      className={`h-7 rounded-full ${
                        activeDays.has(day) ? 'bg-orange-500' : 'bg-stone-200'
                      }`}
                      title={day}
                    />
                  ))}
                </div>
              </div>

              {stats.streakFreezeAvailable && (
                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700">
                  <Snowflake size={14} />
                  Streak Freeze available
                </div>
              )}

              {stats.nextMilestone && (
                <p className="mt-5 text-sm text-stone-600">
                  {daysToMilestone} more days to next milestone
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 right-6 z-[60] max-w-sm rounded-xl bg-stone-900 px-4 py-3 text-sm text-white shadow-2xl"
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};


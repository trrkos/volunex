import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Users, Clock, ChevronDown, ChevronUp, Share2, CheckCircle2, Loader2, Flame, Flag } from 'lucide-react';
import { PageContainer } from '../../../components/ui/Layouts';
import { Button } from '../../../components/ui';
import { getAuthHeaders } from '../../../api';
import { getCategoryLabel } from '../../../utils/categoryLabels';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Challenge {
  id: string;
  title: string;
  description: string;
  emoji: string;
  category: string | null;
  goalType: string;
  goalValue: number;
  startDate: string;
  endDate: string;
  badgeId: string | null;
  maxParticipants: number | null;
  participantCount: number;
  joined: boolean;
  userProgress: number;
  userCompleted: boolean;
}

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar: string | null;
  progress: number;
  completed: boolean;
}

interface ChallengeDetail extends Challenge {
  leaderboard: LeaderboardEntry[];
}

// ─── API helpers ─────────────────────────────────────────────────────────────

const getBase = () => (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const authHeaders = () => getAuthHeaders({ 'Content-Type': 'application/json' });

async function fetchChallenges(): Promise<Challenge[]> {
  const r = await fetch(`${getBase()}/challenges`, { headers: authHeaders(), credentials: 'include' });
  if (!r.ok) return [];
  return r.json();
}

async function fetchChallengeDetail(id: string): Promise<ChallengeDetail | null> {
  const r = await fetch(`${getBase()}/challenges/${id}`, { headers: authHeaders(), credentials: 'include' });
  if (!r.ok) return null;
  return r.json();
}

async function joinChallenge(id: string): Promise<boolean> {
  const r = await fetch(`${getBase()}/challenges/${id}/join`, { method: 'POST', headers: authHeaders(), credentials: 'include' });
  return r.ok;
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function daysLeft(endDate: string): number {
  return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86_400_000));
}

function isCritical(c: Challenge): boolean {
  return daysLeft(c.endDate) <= 3 && !c.userCompleted;
}

function goalLabel(goalType: string): string {
  if (goalType === 'hours') return 'часов';
  if (goalType === 'projects') return 'проектов';
  if (goalType === 'categories') return 'категорий';
  if (goalType === 'streak') return 'дней стрика';
  return '';
}

function progressLabel(c: Challenge): string {
  return `${Math.min(c.userProgress, c.goalValue).toFixed(goalType(c) === 'hours' ? 1 : 0)} / ${c.goalValue} ${goalLabel(c.goalType)}`;
}

function goalType(c: Challenge): string {
  return c.goalType;
}

function isActive(c: Challenge): boolean {
  const now = Date.now();
  return new Date(c.startDate).getTime() <= now && new Date(c.endDate).getTime() >= now;
}

function isUpcoming(c: Challenge): boolean {
  return new Date(c.startDate).getTime() > Date.now();
}

// ─── CircularProgress ────────────────────────────────────────────────────────

const CircularProgress: React.FC<{ pct: number; size?: number; strokeWidth?: number }> = ({
  pct,
  size = 120,
  strokeWidth = 10,
}) => {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(pct, 100) / 100) * circ;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e7e5e4" strokeWidth={strokeWidth} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={pct >= 100 ? '#22c55e' : '#f59e0b'}
        strokeWidth={strokeWidth}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.6s ease' }}
      />
    </svg>
  );
};

// ─── ChallengeCard ────────────────────────────────────────────────────────────

const ChallengeCard: React.FC<{
  challenge: Challenge;
  onJoin: (id: string) => Promise<void>;
  onExpand: (id: string) => void;
  expanded: boolean;
  detail: ChallengeDetail | null;
  detailLoading: boolean;
}> = ({ challenge: c, onJoin, onExpand, expanded, detail, detailLoading }) => {
  const [joining, setJoining] = useState(false);
  const critical = isCritical(c);
  const pct = c.goalValue > 0 ? Math.min(100, (c.userProgress / c.goalValue) * 100) : 0;
  const days = daysLeft(c.endDate);

  const handleJoin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (c.joined || joining) return;
    setJoining(true);
    await onJoin(c.id);
    setJoining(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative bg-white dark:bg-gray-800 rounded-2xl border overflow-hidden cursor-pointer
        ${critical
          ? 'border-amber-400 shadow-[0_0_0_2px_#fbbf24,0_4px_24px_rgba(251,191,36,0.18)] animate-pulse-border'
          : 'border-stone-200 dark:border-gray-700 hover:border-stone-300 dark:hover:border-gray-600'}
        transition-all duration-200`}
      onClick={() => onExpand(c.id)}
    >
      {critical && (
        <div className="absolute inset-0 rounded-2xl pointer-events-none ring-2 ring-amber-400 ring-offset-0 animate-pulse" />
      )}

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start gap-4">
          <div className={`shrink-0 w-14 h-14 flex items-center justify-center rounded-xl
            ${critical ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-stone-50 dark:bg-gray-700'}`}>
            <Trophy size={26} className={critical ? 'text-amber-600 dark:text-amber-400' : 'text-stone-500 dark:text-gray-300'} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-serif text-lg text-stone-900 dark:text-gray-100 leading-tight">{c.title}</h3>
              {critical && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-bold uppercase tracking-wider">
                  <Flame size={12} /> Срочно
                </span>
              )}
              {c.userCompleted && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold">
                  <CheckCircle2 size={12} /> Завершён
                </span>
              )}
            </div>

            {c.category && (
              <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-stone-100 dark:bg-gray-700 text-stone-500 dark:text-gray-400 mb-2">
                {getCategoryLabel(c.category)}
              </span>
            )}

            <p className="text-sm text-stone-600 dark:text-gray-300 line-clamp-2">{c.description}</p>
          </div>

          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onExpand(c.id); }}
            className="shrink-0 p-1 rounded-full text-stone-400 hover:text-stone-600 dark:hover:text-gray-200 transition-colors"
            aria-label={expanded ? 'Свернуть' : 'Развернуть'}
          >
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>

        {/* Progress bar */}
        {c.joined && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-stone-500 dark:text-gray-400 mb-1.5">
              <span>Прогресс</span>
              <span className="font-medium text-stone-700 dark:text-gray-200 tabular-nums">{progressLabel(c)}</span>
            </div>
            <div className="h-2 bg-stone-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${c.userCompleted ? 'bg-green-500' : 'bg-amber-400'}`}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </div>
        )}

        {/* Footer row */}
        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-4 text-xs text-stone-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <Clock size={13} />
              {days > 0 ? `${days} дн. осталось` : 'Завершён'}
            </span>
            <span className="flex items-center gap-1">
              <Users size={13} />
              {c.participantCount} участников
            </span>
            {c.maxParticipants && (
              <span>{c.maxParticipants - c.participantCount} мест свободно</span>
            )}
          </div>

          {isActive(c) && !c.userCompleted && (
            <button
              type="button"
              onClick={handleJoin}
              disabled={c.joined || joining}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-all
                ${c.joined
                  ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                  : 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 hover:opacity-80 active:scale-95'}
              `}
            >
              {joining ? <Loader2 size={14} className="animate-spin" /> : null}
              {c.joined ? '✓ Участвую' : 'Участвовать'}
            </button>
          )}
        </div>
      </div>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            key="detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden border-t border-stone-100 dark:border-gray-700"
          >
            <div className="p-5 space-y-6">
              {/* Your progress circular */}
              {c.joined && (
                <div className="flex flex-col items-center gap-2">
                  <div className="relative">
                    <CircularProgress pct={pct} size={120} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold tabular-nums text-stone-900 dark:text-gray-100">
                        {Math.round(pct)}%
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-stone-500 dark:text-gray-400">{progressLabel(c)}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const text = `Участвую в челлендже «${c.title}» и уже выполнил на ${Math.round(pct)}%!`;
                      if (navigator.share) {
                        navigator.share({ text }).catch(() => {});
                      } else {
                        navigator.clipboard.writeText(text).catch(() => {});
                      }
                    }}
                    className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-700 dark:hover:text-gray-200 transition-colors"
                  >
                    <Share2 size={14} /> Поделиться прогрессом
                  </button>
                </div>
              )}

              {/* Leaderboard */}
              {detailLoading ? (
                <div className="flex justify-center py-4">
                  <Loader2 size={24} className="animate-spin text-stone-400" />
                </div>
              ) : detail && detail.leaderboard.length > 0 ? (
                <div>
                  <h4 className="text-sm font-semibold text-stone-700 dark:text-gray-200 mb-3 flex items-center gap-2">
                    <Trophy size={15} className="text-amber-500" /> Топ участников
                  </h4>
                  <div className="space-y-2">
                    {detail.leaderboard.slice(0, 10).map((entry) => {
                      const epct = c.goalValue > 0 ? Math.min(100, (entry.progress / c.goalValue) * 100) : 0;
                      const medal = entry.rank <= 3 ? `Топ ${entry.rank}` : null;
                      return (
                        <div key={entry.userId} className="flex items-center gap-3">
                          <span className="w-7 text-center text-xs font-bold text-stone-400 dark:text-gray-500 shrink-0">
                            {medal ?? `#${entry.rank}`}
                          </span>
                          <img
                            src={entry.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(entry.name)}&size=32`}
                            alt={entry.name}
                            className="w-7 h-7 rounded-full shrink-0 object-cover"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between mb-0.5">
                              <span className="text-xs font-medium text-stone-700 dark:text-gray-200 truncate">{entry.name}</span>
                              <span className="text-xs text-stone-400 dark:text-gray-500 tabular-nums shrink-0 ml-2">
                                {entry.progress.toFixed(goalType(c) === 'hours' ? 1 : 0)}
                              </span>
                            </div>
                            <div className="h-1.5 bg-stone-100 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${entry.completed ? 'bg-green-400' : 'bg-amber-400'}`}
                                style={{ width: `${epct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

type Tab = 'active' | 'completed' | 'upcoming';

export default function ChallengesPage() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('active');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailMap, setDetailMap] = useState<Record<string, ChallengeDetail>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchChallenges();
    setChallenges(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleExpand = useCallback(async (id: string) => {
    const next = expandedId === id ? null : id;
    setExpandedId(next);
    if (next && !detailMap[next]) {
      setDetailLoading(next);
      const d = await fetchChallengeDetail(next);
      if (d) setDetailMap((prev) => ({ ...prev, [next]: d }));
      setDetailLoading(null);
    }
  }, [expandedId, detailMap]);

  const handleJoin = useCallback(async (id: string) => {
    const ok = await joinChallenge(id);
    if (ok) {
      setChallenges((prev) =>
        prev.map((c) => c.id === id ? { ...c, joined: true, participantCount: c.participantCount + 1 } : c)
      );
      setDetailMap((prev) => {
        const d = prev[id];
        if (!d) return prev;
        return { ...prev, [id]: { ...d, joined: true, participantCount: d.participantCount + 1 } };
      });
    }
  }, []);

  const filtered = challenges.filter((c) => {
    if (tab === 'active') return isActive(c) && !c.userCompleted;
    if (tab === 'completed') return c.userCompleted;
    if (tab === 'upcoming') return isUpcoming(c);
    return true;
  });

  const tabClass = (t: Tab) =>
    `px-5 py-2 rounded-full text-sm font-medium transition-all ${
      tab === t
        ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 shadow'
        : 'text-stone-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800'
    }`;

  const activeCnt = challenges.filter((c) => isActive(c) && !c.userCompleted).length;
  const completedCnt = challenges.filter((c) => c.userCompleted).length;
  const upcomingCnt = challenges.filter((c) => isUpcoming(c)).length;

  return (
    <PageContainer>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
        <p className="text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500 mb-2">Игровые вызовы</p>
        <h1 className="text-5xl font-serif text-stone-900 dark:text-gray-100 leading-none tracking-tight mb-3">
          Челленджи волонтёра
        </h1>
        <p className="text-stone-500 dark:text-gray-400 font-light text-lg max-w-lg leading-relaxed">
          Участвуйте в вызовах, зарабатывайте бейджи и соревнуйтесь с другими волонтёрами.
        </p>
      </motion.div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-8 flex-wrap">
        <button type="button" className={tabClass('active')} onClick={() => setTab('active')}>
          Активные {activeCnt > 0 && <span className="ml-1 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold">{activeCnt}</span>}
        </button>
        <button type="button" className={tabClass('completed')} onClick={() => setTab('completed')}>
          Завершённые {completedCnt > 0 && <span className="ml-1 text-green-500 font-bold">✓{completedCnt}</span>}
        </button>
        <button type="button" className={tabClass('upcoming')} onClick={() => setTab('upcoming')}>
          Предстоящие {upcomingCnt > 0 && <span className="ml-1 text-stone-400">({upcomingCnt})</span>}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl border border-stone-200 dark:border-gray-700 p-5 animate-pulse">
              <div className="flex gap-4">
                <div className="w-14 h-14 rounded-xl bg-stone-100 dark:bg-gray-700 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 bg-stone-100 dark:bg-gray-700 rounded w-2/3" />
                  <div className="h-4 bg-stone-100 dark:bg-gray-700 rounded w-full" />
                  <div className="h-4 bg-stone-100 dark:bg-gray-700 rounded w-4/5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-24 text-center"
        >
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-stone-500 dark:bg-gray-800 dark:text-gray-300">
            {tab === 'active' ? <Flag size={30} /> : tab === 'completed' ? <Trophy size={30} /> : <Clock size={30} />}
          </div>
          <h3 className="text-xl font-serif text-stone-700 dark:text-gray-200 mb-2">
            {tab === 'active' ? 'Нет активных вызовов' : tab === 'completed' ? 'Вы ещё не завершили ни одного вызова' : 'Нет предстоящих вызовов'}
          </h3>
          <p className="text-stone-400 dark:text-gray-500 text-sm max-w-xs">
            {tab === 'active' ? 'Скоро появятся новые вызовы. Следите за обновлениями!' : tab === 'completed' ? 'Присоединитесь к активным вызовам и начните собирать достижения.' : 'Новые вызовы появятся в ближайшее время.'}
          </p>
          {tab !== 'active' && (
            <Button variant="primary" className="mt-6" onClick={() => setTab('active')}>
              Посмотреть активные
            </Button>
          )}
        </motion.div>
      ) : (
        <motion.div className="flex flex-col gap-4" layout>
          <AnimatePresence>
            {filtered.map((c) => (
              <ChallengeCard
                key={c.id}
                challenge={c}
                onJoin={handleJoin}
                onExpand={handleExpand}
                expanded={expandedId === c.id}
                detail={detailMap[c.id] ?? null}
                detailLoading={detailLoading === c.id}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </PageContainer>
  );
}

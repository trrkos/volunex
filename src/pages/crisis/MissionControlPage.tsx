import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Clock,
  Users,
  Wifi,
  WifiOff,
  Loader2,
  Sparkles,
  FileText,
  PauseCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  Share2,
  AlertTriangle,
  Crown,
  Zap,
  Palette,
  ClipboardList,
  Handshake,
  Radio,
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { getAuthToken } from '../../../api/client';
import {
  useMissionSocket,
  type MissionData,
  type TaskStatus,
  type DNAType,
  type MissionStatusType,
  type CrisisSeverity,
} from '../../hooks/useMissionSocket';
import TaskBoard from '../../components/mission/TaskBoard';
import VolunteerMap from '../../components/mission/VolunteerMap';
import type { UserRole } from '../../../types';

const SEVERITY_CONFIG: Record<CrisisSeverity, { label: string; color: string; bg: string }> = {
  LOW: { label: 'Низкая', color: 'text-emerald-400', bg: 'bg-emerald-500/15' },
  MEDIUM: { label: 'Средняя', color: 'text-amber-400', bg: 'bg-amber-500/15' },
  HIGH: { label: 'Высокая', color: 'text-orange-400', bg: 'bg-orange-500/15' },
  CRITICAL: { label: 'Критическая', color: 'text-red-400', bg: 'bg-red-500/15' },
};

const STATUS_CONFIG: Record<MissionStatusType, { label: string; color: string; bg: string }> = {
  PLANNING: { label: 'Планирование', color: 'text-slate-300', bg: 'bg-slate-500/15' },
  ACTIVE: { label: 'Активна', color: 'text-cyan-400', bg: 'bg-cyan-500/15' },
  PAUSED: { label: 'Приостановлена', color: 'text-amber-400', bg: 'bg-amber-500/15' },
  COMPLETED: { label: 'Завершена', color: 'text-emerald-400', bg: 'bg-emerald-500/15' },
  CANCELLED: { label: 'Отменена', color: 'text-red-400', bg: 'bg-red-500/15' },
};

const DNA_CONFIG: Record<DNAType, { icon: React.ReactNode; label: string; color: string }> = {
  LEADER: { icon: <Crown className="w-3 h-3" />, label: 'Лидеры', color: '#f59e0b' },
  EXECUTOR: { icon: <Zap className="w-3 h-3" />, label: 'Исполнители', color: '#3b82f6' },
  CREATOR: { icon: <Palette className="w-3 h-3" />, label: 'Креаторы', color: '#a855f7' },
  ORGANIZER: { icon: <ClipboardList className="w-3 h-3" />, label: 'Организаторы', color: '#6b7280' },
  MEDIATOR: { icon: <Handshake className="w-3 h-3" />, label: 'Медиаторы', color: '#10b981' },
};

function getHoursActive(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 1) return 'менее часа';
  if (hours === 1) return '1 час';
  if (hours < 5) return `${hours} часа`;
  return `${hours} часов`;
}

export default function MissionControlPage() {
  const { missionId } = useParams<{ missionId: string }>();
  const currentUser = useAppStore((s) => s.currentUser);
  const {
    mission,
    tasks,
    volunteers,
    missionStatus,
    debrief,
    connectionStatus,
    updateTask,
    setMission,
  } = useMissionSocket(missionId);

  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [debriefLoading, setDebriefLoading] = useState(false);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);

  const isOrganizer = useMemo(
    () =>
      currentUser?.role === ('ORGANIZER' as UserRole) ||
      currentUser?.role === ('ADMIN' as UserRole),
    [currentUser?.role],
  );

  const baseUrl = useMemo(
    () => (import.meta.env.VITE_API_BASE_URL ?? '').toString().trim().replace(/\/+$/, ''),
    [],
  );

  const fetchMission = useCallback(async () => {
    if (!missionId) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`${baseUrl}/mission/${missionId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to load mission');
      const data = (await res.json()) as MissionData;
      setMission(data);
    } catch (err) {
      console.error('Failed to load mission:', err);
    } finally {
      setLoading(false);
    }
  }, [missionId, baseUrl, setMission]);

  useEffect(() => {
    fetchMission();
  }, [fetchMission]);

  const handleTaskStatusChange = useCallback(
    async (taskId: string, newStatus: TaskStatus) => {
      setMission((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)),
        };
      });

      try {
        const token = getAuthToken();
        const res = await fetch(`${baseUrl}/mission/${missionId}/tasks/${taskId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) throw new Error('Failed to update task');
      } catch {
        fetchMission();
      }

      updateTask(taskId, newStatus);
    },
    [missionId, baseUrl, updateTask, setMission, fetchMission],
  );

  const handleAddTask = useCallback(
    async (title: string, priority: number, requiredDNA: DNAType | null) => {
      if (!missionId) return;
      try {
        const token = getAuthToken();
        const res = await fetch(`${baseUrl}/mission/${missionId}/tasks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ title, priority, requiredDNA }),
        });
        if (res.ok) fetchMission();
      } catch (err) {
        console.error('Failed to add task:', err);
      }
    },
    [missionId, baseUrl, fetchMission],
  );

  const handleGenerateTasks = useCallback(async () => {
    if (!missionId) return;
    setAiLoading(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${baseUrl}/mission/${missionId}/generate-tasks`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) fetchMission();
    } catch (err) {
      console.error('Failed to generate tasks:', err);
    } finally {
      setAiLoading(false);
    }
  }, [missionId, baseUrl, fetchMission]);

  const handleDebrief = useCallback(async () => {
    if (!missionId) return;
    setDebriefLoading(true);
    try {
      const token = getAuthToken();
      await fetch(`${baseUrl}/mission/${missionId}/debrief`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch (err) {
      console.error('Failed to generate debrief:', err);
    } finally {
      setDebriefLoading(false);
    }
  }, [missionId, baseUrl]);

  const handleStatusChange = useCallback(
    async (status: MissionStatusType) => {
      if (!missionId) return;
      try {
        const token = getAuthToken();
        await fetch(`${baseUrl}/mission/${missionId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status }),
        });
        setMission((prev) => (prev ? { ...prev, status } : prev));
        setConfirmComplete(false);
      } catch (err) {
        console.error('Failed to update status:', err);
      }
    },
    [missionId, baseUrl, setMission],
  );

  const dnaComposition = useMemo(() => {
    const counts: Partial<Record<DNAType, number>> = {};
    for (const vol of volunteers) {
      const dna = vol.dnaType;
      if (dna) counts[dna] = (counts[dna] ?? 0) + 1;
    }
    return counts;
  }, [volunteers]);

  const totalDna = useMemo(
    () => (Object.values(dnaComposition) as number[]).reduce((s, c) => s + c, 0),
    [dnaComposition],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
      </div>
    );
  }

  if (!mission) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <AlertTriangle className="w-6 h-6 mr-2" />
        Миссия не найдена
      </div>
    );
  }

  const severity = SEVERITY_CONFIG[mission.crisis.severity];
  const status = STATUS_CONFIG[mission.status];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="bg-slate-900/80 border-b border-slate-800/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1920px] mx-auto px-4 py-2.5 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-400" />
            <span className="text-sm font-bold tracking-wide text-cyan-400 uppercase">
              Mission Control
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {connectionStatus === 'connected' ? (
              <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                <Radio className="w-3 h-3 animate-pulse" />
                LIVE
              </span>
            ) : connectionStatus === 'reconnecting' ? (
              <span className="flex items-center gap-1 text-[10px] text-amber-400">
                <Loader2 className="w-3 h-3 animate-spin" />
                Переподключение
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-red-400">
                <WifiOff className="w-3 h-3" />
                Оффлайн
              </span>
            )}
          </div>

          {isOrganizer && missionStatus !== 'COMPLETED' && missionStatus !== 'CANCELLED' && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleGenerateTasks}
                disabled={aiLoading}
                className="flex items-center gap-1.5 text-xs bg-purple-600/80 hover:bg-purple-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
              >
                {aiLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                AI-задачи
              </button>

              <button
                onClick={handleDebrief}
                disabled={debriefLoading}
                className="flex items-center gap-1.5 text-xs bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
              >
                {debriefLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                Дебриф
              </button>

              {missionStatus === 'ACTIVE' && (
                <button
                  onClick={() => handleStatusChange('PAUSED')}
                  className="flex items-center gap-1.5 text-xs bg-amber-600/80 hover:bg-amber-500 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  Пауза
                </button>
              )}

              {missionStatus === 'PAUSED' && (
                <button
                  onClick={() => handleStatusChange('ACTIVE')}
                  className="flex items-center gap-1.5 text-xs bg-cyan-600/80 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  Возобновить
                </button>
              )}

              <button
                onClick={() => setConfirmComplete(true)}
                className="flex items-center gap-1.5 text-xs bg-emerald-600/80 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Завершить
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Confirm Complete Modal */}
      <AnimatePresence>
        {confirmComplete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setConfirmComplete(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-slate-700 rounded-xl p-6 max-w-sm w-full shadow-2xl"
            >
              <h3 className="text-lg font-semibold text-slate-100 mb-2">Завершить миссию?</h3>
              <p className="text-sm text-slate-400 mb-5">
                Все незавершённые задачи будут помечены. Это действие нельзя отменить.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setConfirmComplete(false)}
                  className="text-sm text-slate-400 hover:text-slate-200 px-4 py-2 rounded-lg transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={() => handleStatusChange('COMPLETED')}
                  className="text-sm bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Завершить
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3-column grid */}
      <div className="max-w-[1920px] mx-auto grid grid-cols-[280px_1fr_320px] gap-0 min-h-[calc(100vh-44px)]">
        {/* LEFT: Mission Info */}
        <aside className="border-r border-slate-800/60 bg-slate-900/40 p-4 space-y-5 overflow-y-auto">
          {/* Crisis */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${severity.bg} ${severity.color}`}>
                {severity.label}
              </span>
            </div>
            <h2 className="text-sm font-semibold text-slate-200 leading-tight">
              {mission.crisis.title}
            </h2>
          </div>

          {/* Mission */}
          <div>
            <h1 className="text-base font-bold text-slate-100 leading-tight mb-1.5">
              {mission.title}
            </h1>
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${status.bg} ${status.color}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {status.label}
            </span>
          </div>

          {/* Active since */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            Активна {getHoursActive(mission.createdAt)}
          </div>

          {/* Volunteers */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-medium text-slate-300">
                Волонтёры ({volunteers.length})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {volunteers.slice(0, 8).map((vol) => (
                <div key={vol.userId} className="relative group">
                  {vol.user.avatar ? (
                    <img
                      src={vol.user.avatar}
                      alt={vol.user.name}
                      className="w-8 h-8 rounded-full ring-2 ring-slate-800 object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full ring-2 ring-slate-800 bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-300">
                      {vol.user.name.charAt(0)}
                    </div>
                  )}
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-[10px] text-slate-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                    {vol.user.name}
                  </div>
                </div>
              ))}
              {volunteers.length > 8 && (
                <div className="w-8 h-8 rounded-full ring-2 ring-slate-800 bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-400">
                  +{volunteers.length - 8}
                </div>
              )}
            </div>
          </div>

          {/* DNA Composition */}
          {totalDna > 0 && (
            <div>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-2">
                DNA состав
              </p>
              <div className="space-y-1.5">
                {(Object.entries(dnaComposition) as [DNAType, number][]).map(
                  ([type, count]) => {
                    const conf = DNA_CONFIG[type];
                    return (
                      <div key={type} className="flex items-center gap-2 text-xs">
                        <span style={{ color: conf.color }}>{conf.icon}</span>
                        <span className="text-slate-300">{count}</span>
                        <span className="text-slate-500">{conf.label}</span>
                      </div>
                    );
                  },
                )}
              </div>
              {/* Stacked bar */}
              <div className="flex h-2 rounded-full overflow-hidden mt-2 bg-slate-800">
                {(Object.entries(dnaComposition) as [DNAType, number][]).map(([type, count]) => (
                  <motion.div
                    key={type}
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / totalDna) * 100}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    style={{ backgroundColor: DNA_CONFIG[type].color }}
                  />
                ))}
              </div>
            </div>
          )}

          {mission.description && (
            <div>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                Описание
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {mission.description}
              </p>
            </div>
          )}
        </aside>

        {/* MAIN: Task Board */}
        <main className="p-4 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
              Задачи
            </h2>
            <span className="text-[10px] text-slate-500 font-mono">
              {tasks.filter((t) => t.status === 'COMPLETED').length}/{tasks.length} выполнено
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <TaskBoard
              tasks={tasks}
              volunteers={volunteers}
              missionId={mission.id}
              onTaskStatusChange={handleTaskStatusChange}
              onAddTask={handleAddTask}
              isOrganizer={isOrganizer}
            />
          </div>
        </main>

        {/* RIGHT: Map & Volunteers */}
        <aside className="border-l border-slate-800/60 bg-slate-900/40 p-4 flex flex-col overflow-hidden">
          <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-3">
            Карта волонтёров
          </h2>
          <div className="flex-1 min-h-0">
            <VolunteerMap
              crisis={mission.crisis}
              volunteers={volunteers}
              tasks={tasks}
            />
          </div>
        </aside>
      </div>

      {/* BOTTOM: AI Debrief Panel */}
      {(debrief || missionStatus === 'COMPLETED') && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-[1920px] mx-auto border-t border-slate-800/60"
        >
          <button
            onClick={() => setDebriefOpen(!debriefOpen)}
            className="w-full flex items-center justify-between px-6 py-3 bg-slate-900/60 hover:bg-slate-900/80 transition-colors"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <FileText className="w-4 h-4 text-cyan-400" />
              Дебриф миссии {debrief ? '' : '(не сгенерирован)'}
            </span>
            <motion.div
              animate={{ rotate: debriefOpen ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </motion.div>
          </button>

          <AnimatePresence>
            {debriefOpen && debrief && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="px-6 py-5 bg-slate-900/30">
                  <div className="prose prose-invert prose-sm max-w-none">
                    <pre className="whitespace-pre-wrap text-xs text-slate-300 leading-relaxed bg-slate-800/40 rounded-lg p-4 border border-slate-700/30">
                      {debrief}
                    </pre>
                  </div>
                  <div className="flex items-center gap-3 mt-4">
                    <button className="flex items-center gap-1.5 text-xs bg-cyan-600/80 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-md font-medium transition-colors">
                      <Download className="w-3.5 h-3.5" />
                      Скачать PDF
                    </button>
                    <button className="flex items-center gap-1.5 text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded-md font-medium transition-colors">
                      <Share2 className="w-3.5 h-3.5" />
                      Поделиться с организацией
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

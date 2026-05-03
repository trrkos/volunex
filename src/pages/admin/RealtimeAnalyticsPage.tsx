import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useRealtimeAdminAnalytics } from '../../hooks/useRealtimeAdminAnalytics';
import { Activity, CheckCircle2, XCircle, Database, Server, Cpu, Clock } from 'lucide-react';
import type { RealtimeActivity, RealtimeMetric, RealtimeSystemHealth } from '../../../store/types';

const ConnectionBadge = ({ status }: { status: string }) => {
  const isLive = status === 'LIVE';
  const isDemo = status === 'СТЕНД';
  const statusLabel = status === 'Reconnecting...'
    ? 'Переподключение'
    : status === 'Offline'
      ? 'Офлайн'
      : status;
  return (
    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-stone-200 shadow-sm">
      <div className="relative flex h-3 w-3">
        {isLive && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        )}
        <span
          className={`relative inline-flex rounded-full h-3 w-3 ${
            isLive ? 'bg-emerald-500' : status === 'Reconnecting...' || isDemo ? 'bg-amber-500' : 'bg-red-500'
          }`}
        ></span>
      </div>
      <span className="text-sm font-semibold text-stone-700">{statusLabel}</span>
    </div>
  );
};

const LastUpdatedCounter = ({ lastUpdated }: { lastUpdated: number }) => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const int = setInterval(() => {
      setSeconds(lastUpdated ? Math.floor((Date.now() - lastUpdated) / 1000) : 0);
    }, 1000);
    return () => clearInterval(int);
  }, [lastUpdated]);

  return (
    <div className="flex items-center gap-2 text-stone-500 text-sm">
      <Clock size={14} />
      <span>
        {lastUpdated === 0 ? 'Ожидаем данные...' : `Обновлено ${seconds} сек. назад`}
      </span>
    </div>
  );
};

const AnimatedNumber = ({ value, redPulse = false }: { value: number; redPulse?: boolean }) => {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`text-3xl font-bold ${redPulse ? 'text-red-500 animate-pulse' : 'text-stone-900'}`}
    >
      {value}
    </motion.span>
  );
};

const LiveMetricCard = ({ title, value, redPulse = false }: { title: string; value: number; redPulse?: boolean }) => (
  <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
    <div className="text-sm font-medium text-stone-500 mb-2">{title}</div>
    <AnimatedNumber value={value} redPulse={redPulse} />
  </div>
);

const useMeasuredChartWidth = () => {
  const observerRef = useRef<ResizeObserver | null>(null);
  const [width, setWidth] = useState(0);

  const ref = useCallback((element: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;

    if (!element) {
      setWidth(0);
      return;
    }

    const updateWidth = () => {
      setWidth(Math.max(0, Math.floor(element.getBoundingClientRect().width)));
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    observerRef.current = observer;
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return [ref, width] as const;
};

const SystemHealthCard = ({ health }: { health?: RealtimeSystemHealth | null }) => {
  if (!health) return null;

  const dbColor = health.dbResponseMs < 100 ? 'text-emerald-500' : health.dbResponseMs < 300 ? 'text-amber-500' : 'text-red-500';

  return (
    <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm h-full">
      <h3 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
        <Server size={20} className="text-stone-400" />
        Состояние системы
      </h3>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Database size={16} /> Ответ базы данных
          </div>
          <span className={`font-semibold ${dbColor}`}>{health.dbResponseMs}ms</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Cpu size={16} /> ML-сервис
          </div>
          {health.mlServiceUp ? (
            <CheckCircle2 size={20} className="text-emerald-500" />
          ) : (
            <XCircle size={20} className="text-red-500" />
          )}
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Activity size={16} /> Redis-кэш
          </div>
          <span className="text-sm font-semibold text-stone-700 bg-stone-100 px-2 py-1 rounded-md">
            {health.redisConnected ? 'Подключено' : 'Резервный режим'}
          </span>
        </div>
      </div>
    </div>
  );
};

const DEMO_REALTIME_BASE = Date.now() - 11 * 30_000;

const DEMO_REALTIME_HISTORY: RealtimeMetric[] = Array.from({ length: 12 }, (_, index) => ({
  timestamp: DEMO_REALTIME_BASE + index * 30_000,
  activeUsers: 42 + index * 3,
  onlineOrganizers: 8 + (index % 3),
  newRegistrationsLastHour: 6 + index + (index % 2),
  newApplicationsLastHour: 4 + index * 2,
  pendingModeration: 7 + (index % 4),
  activeConversations: 18 + index,
  systemHealth: {
    dbResponseMs: 24 + index,
    mlServiceUp: true,
    redisConnected: true,
  },
}));

const DEMO_REALTIME_FEED: RealtimeActivity[] = [
  {
    timestamp: DEMO_REALTIME_BASE + 11 * 30_000,
    actorName: 'Анна Петрова',
    type: 'new_application',
    targetName: 'Смена в городском пункте помощи',
  },
  {
    timestamp: DEMO_REALTIME_BASE + 10 * 30_000,
    actorName: 'Сергей Иванов',
    type: 'new_registration',
    targetName: 'Онбординг волонтёров',
  },
  {
    timestamp: DEMO_REALTIME_BASE + 9 * 30_000,
    actorName: 'Майя Чернова',
    type: 'new_application',
    targetName: 'Сессия наставничества',
  },
];

export const RealtimeAnalyticsPage = () => {
  const { metrics, history, activityFeed, connectionStatus, lastUpdated } = useRealtimeAdminAnalytics();
  const [activityChartRef, activityChartWidth] = useMeasuredChartWidth();

  const usingDemoRealtime = history.length === 0;
  const displayHistory = usingDemoRealtime ? DEMO_REALTIME_HISTORY : history;
  const displayMetrics = metrics ?? displayHistory[displayHistory.length - 1] ?? null;
  const displayActivityFeed = activityFeed.length > 0 ? activityFeed : DEMO_REALTIME_FEED;
  const displayConnectionStatus = usingDemoRealtime ? 'СТЕНД' : connectionStatus;
  const displayLastUpdated = lastUpdated || Number(displayHistory[displayHistory.length - 1]?.timestamp ?? 0);

  const chartData = displayHistory.map((h) => ({
    time: new Date(h.timestamp).toLocaleTimeString([], { hour12: false }),
    Регистрации: h.newRegistrationsLastHour,
    Заявки: h.newApplicationsLastHour,
  }));
  const hasChartData = chartData.length > 0;
  const activityActionLabel = (type: string) => {
    if (type === 'new_application') return 'подал заявку';
    if (type === 'new_registration') return 'зарегистрировался';
    return 'совершил действие';
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Живая аналитика</h2>
          <p className="mt-1 text-sm text-stone-500">
            {usingDemoRealtime
              ? 'Данные демонстрационного стенда используются для показа структуры модуля.'
              : 'Метрики поступают из канала admin analytics.'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <LastUpdatedCounter lastUpdated={displayLastUpdated} />
          <ConnectionBadge status={displayConnectionStatus} />
        </div>
      </div>

      {/* Row 2: Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <LiveMetricCard title="Активные пользователи" value={displayMetrics?.activeUsers ?? 0} />
        <LiveMetricCard title="Организаторы онлайн" value={displayMetrics?.onlineOrganizers ?? 0} />
        <LiveMetricCard title="Регистрации за час" value={displayMetrics?.newRegistrationsLastHour ?? 0} />
        <LiveMetricCard title="Заявки за час" value={displayMetrics?.newApplicationsLastHour ?? 0} />
        <LiveMetricCard 
          title="На модерации"
          value={displayMetrics?.pendingModeration ?? 0}
          redPulse={(displayMetrics?.pendingModeration ?? 0) > 10}
        />
        <LiveMetricCard title="Активные чаты" value={displayMetrics?.activeConversations ?? 0} />
      </div>

      {/* Row 3: Charts & Health */}
      <div className="grid grid-cols-1 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm min-w-0 overflow-hidden">
          <h3 className="text-lg font-semibold text-stone-900 mb-4">Активность за последние 5 минут</h3>
          {hasChartData ? (
            <div ref={activityChartRef} className="h-[440px] min-w-0 w-full">
              {activityChartWidth > 0 && (
                <ComposedChart width={activityChartWidth} height={440} data={chartData} margin={{ top: 24, right: 36, left: 8, bottom: 48 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E4" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 12, fill: '#78716C' }}
                    tickMargin={10}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#78716C' }}
                    tickMargin={10}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="top" height={44} />
                  <Line type="monotone" dataKey="Регистрации" stroke="#6366F1" strokeWidth={3.5} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="Заявки" stroke="#10B981" strokeWidth={3.5} dot={false} isAnimationActive={false} />
                </ComposedChart>
              )}
            </div>
          ) : (
            <div className="h-[440px] rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 flex flex-col items-center justify-center text-center px-6">
              <Activity size={28} className="text-stone-300" />
              <div className="mt-3 text-sm font-semibold text-stone-700">Ожидаем live-активность</div>
              <div className="mt-1 max-w-sm text-xs text-stone-500">
                График появится после live-событий регистрации или подачи заявки.
              </div>
            </div>
          )}
        </div>
        <div>
          <SystemHealthCard health={displayMetrics?.systemHealth} />
        </div>
      </div>

      {/* Row 4: Activity Feed */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
        <h3 className="text-lg font-semibold text-stone-900 mb-4">Лента активности</h3>
        <div className="space-y-3">
          <AnimatePresence>
            {displayActivityFeed.length === 0 ? (
              <div className="text-center text-stone-500 py-8">Ожидаем события...</div>
            ) : (
              displayActivityFeed.map((activity, index) => (
                <motion.div
                  key={`${activity.timestamp}-${index}`}
                  layout
                  initial={{ opacity: 0, y: -20, backgroundColor: '#FEF3C7' }}
                  animate={{ opacity: 1, y: 0, backgroundColor: '#FFFFFF' }}
                  transition={{ duration: 0.5 }}
                  className="flex items-center gap-4 p-3 rounded-xl border border-stone-100 hover:bg-stone-50"
                >
                  {activity.actorAvatar ? (
                    <img src={activity.actorAvatar} alt={activity.actorName ?? 'User'} className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-stone-200 flex items-center justify-center text-stone-500 font-bold">
                      {activity.actorName?.charAt(0) || '?'}
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-medium text-stone-900">
                      <span className="font-bold">{activity.actorName ?? 'Неизвестный пользователь'}</span> {activityActionLabel(activity.type)}
                    </div>
                    <div className="text-xs text-stone-500">Объект: {activity.targetName ?? 'Неизвестный объект'}</div>
                  </div>
                  <div className="text-xs text-stone-400 whitespace-nowrap">
                    {new Date(activity.timestamp).toLocaleTimeString()}
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

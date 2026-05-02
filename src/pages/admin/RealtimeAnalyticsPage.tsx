import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useRealtimeAdminAnalytics } from '../../hooks/useRealtimeAdminAnalytics';
import { Activity, CheckCircle2, XCircle, Database, Server, Cpu, Clock } from 'lucide-react';
import type { RealtimeSystemHealth } from '../../../store/types';

const ConnectionBadge = ({ status }: { status: string }) => {
  const isLive = status === 'LIVE';
  return (
    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-stone-200 shadow-sm">
      <div className="relative flex h-3 w-3">
        {isLive && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        )}
        <span
          className={`relative inline-flex rounded-full h-3 w-3 ${
            isLive ? 'bg-emerald-500' : status === 'Reconnecting...' ? 'bg-amber-500' : 'bg-red-500'
          }`}
        ></span>
      </div>
      <span className="text-sm font-semibold text-stone-700">{status}</span>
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
        {lastUpdated === 0 ? 'Waiting for data...' : `Last updated ${seconds} seconds ago`}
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

const SystemHealthCard = ({ health }: { health?: RealtimeSystemHealth | null }) => {
  if (!health) return null;

  const dbColor = health.dbResponseMs < 100 ? 'text-emerald-500' : health.dbResponseMs < 300 ? 'text-amber-500' : 'text-red-500';

  return (
    <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm h-full">
      <h3 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
        <Server size={20} className="text-stone-400" />
        System Health
      </h3>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Database size={16} /> Database Response
          </div>
          <span className={`font-semibold ${dbColor}`}>{health.dbResponseMs}ms</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Cpu size={16} /> ML Service
          </div>
          {health.mlServiceUp ? (
            <CheckCircle2 size={20} className="text-emerald-500" />
          ) : (
            <XCircle size={20} className="text-red-500" />
          )}
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-600 font-medium">
            <Activity size={16} /> Redis Cache
          </div>
          <span className="text-sm font-semibold text-stone-700 bg-stone-100 px-2 py-1 rounded-md">
            {health.redisConnected ? 'Connected' : 'Fallback (Memory)'}
          </span>
        </div>
      </div>
    </div>
  );
};

export const RealtimeAnalyticsPage = () => {
  const { metrics, history, activityFeed, connectionStatus, lastUpdated } = useRealtimeAdminAnalytics();

  const chartData = history.map((h) => ({
    time: new Date(h.timestamp).toLocaleTimeString([], { hour12: false }),
    Registrations: h.newRegistrationsLastHour,
    Applications: h.newApplicationsLastHour,
  }));
  const hasChartData = chartData.length > 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Live Analytics</h2>
          <p className="mt-1 text-sm text-stone-500">
            Demo-ready realtime view: live metrics appear when socket events are available.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <LastUpdatedCounter lastUpdated={lastUpdated} />
          <ConnectionBadge status={connectionStatus} />
        </div>
      </div>

      {/* Row 2: Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <LiveMetricCard title="Active Users" value={metrics?.activeUsers ?? 0} />
        <LiveMetricCard title="Online Organizers" value={metrics?.onlineOrganizers ?? 0} />
        <LiveMetricCard title="Registrations (1h)" value={metrics?.newRegistrationsLastHour ?? 0} />
        <LiveMetricCard title="Applications (1h)" value={metrics?.newApplicationsLastHour ?? 0} />
        <LiveMetricCard 
          title="Pending Moderation" 
          value={metrics?.pendingModeration ?? 0} 
          redPulse={(metrics?.pendingModeration ?? 0) > 10} 
        />
        <LiveMetricCard title="Active Chats" value={metrics?.activeConversations ?? 0} />
      </div>

      {/* Row 3: Charts & Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
          <h3 className="text-lg font-semibold text-stone-900 mb-4">Activity (Last 5 Minutes)</h3>
          {hasChartData ? (
            <div className="h-[300px] min-w-0 w-full overflow-x-auto overflow-y-hidden">
                <ComposedChart width={720} height={300} data={chartData}>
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
                  <Line type="monotone" dataKey="Registrations" stroke="#6366F1" strokeWidth={3} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="Applications" stroke="#10B981" strokeWidth={3} dot={false} isAnimationActive={false} />
                </ComposedChart>
            </div>
          ) : (
            <div className="h-[300px] rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 flex flex-col items-center justify-center text-center px-6">
              <Activity size={28} className="text-stone-300" />
              <div className="mt-3 text-sm font-semibold text-stone-700">Waiting for realtime activity</div>
              <div className="mt-1 max-w-sm text-xs text-stone-500">
                The chart will appear after the backend publishes live registration or application events.
              </div>
            </div>
          )}
        </div>
        <div className="lg:col-span-1">
          <SystemHealthCard health={metrics?.systemHealth} />
        </div>
      </div>

      {/* Row 4: Activity Feed */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
        <h3 className="text-lg font-semibold text-stone-900 mb-4">Live Activity Feed</h3>
        <div className="space-y-3">
          <AnimatePresence>
            {activityFeed.length === 0 ? (
              <div className="text-center text-stone-500 py-8">Waiting for activity...</div>
            ) : (
              activityFeed.map((activity, index) => (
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
                      <span className="font-bold">{activity.actorName ?? 'Unknown user'}</span> triggered {activity.type.replace('new_', '')}
                    </div>
                    <div className="text-xs text-stone-500">Target: {activity.targetName ?? 'Unknown target'}</div>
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

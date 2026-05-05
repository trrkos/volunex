/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, FileText, Flag, Settings, ShieldCheck, Users, Search, UserCog, MoreVertical, Copy, ExternalLink, Plus, Trash2, Activity, RefreshCw, Check } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store';
import { ApplicationStatus, ModerationReportStatus, OrgVerificationStatus, type User, UserRole, UserStatus } from '../../types';
import { Button, EmptyState, Input, PillTabs, SelectField, TextAreaField, TextField, toast } from '../ui';
import { cn } from '../../utils/cn';
import { getApiErrorMessage } from '../../utils/apiError';
import { fetchAdminUsers, getApiClient, fetchMlSettings, updateMlSettings } from '../../api/client';
import { ApiError } from '../../api';
import { DEFAULT_MODERATION_SETTINGS, PLATFORM_SETTINGS } from '../../constants';
import { ModerationPanel } from '../Moderation';
import { ModerationStatsContent } from '../ModerationStatsPage';
import { getCategoryLabel } from '../../utils/categoryLabels';

const Card = ({
  to,
  icon: Icon,
  title,
  desc,
}: {
  to: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  desc: string;
}) => {
  return (
    <Link to={to} className="block">
      <div className="bg-white rounded-[2rem] border border-stone-200 p-6 hover:border-stone-300 hover:shadow-sm transition-all">
        <div className="w-12 h-12 rounded-2xl bg-stone-900 text-white flex items-center justify-center mb-4">
          <Icon size={20} />
        </div>
        <div className="text-xl font-serif text-stone-900">{title}</div>
        <div className="mt-2 text-sm text-stone-600 leading-relaxed">{desc}</div>
      </div>
    </Link>
  );
};

const DemoNotice = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">{title}</div>
    <div className="mt-1 text-amber-900/90">{children}</div>
  </div>
);

const moderationReportTargetLabel = (value: string) => {
  if (value === 'OPPORTUNITY') return 'Инициативы';
  if (value === 'USER') return 'Пользователи';
  if (value === 'MESSAGE') return 'Сообщения';
  return value;
};

const isLegacyAdminSeedUser = (user: User) => user.id === 'u_admin' || user.id === 'u_moderator';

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

export const AdminHomePage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card to="/admin/users" icon={Users} title={t('admin.cards.usersTitle')} desc={t('admin.cards.usersDesc')} />
        <Card to="/admin/moderation" icon={Flag} title={t('admin.cards.moderationTitle')} desc={t('admin.cards.moderationDesc')} />
        <Card to="/admin/org-verification" icon={ShieldCheck} title={t('admin.cards.verificationTitle')} desc={t('admin.cards.verificationDesc')} />
        <Card to="/admin/settings" icon={Settings} title={t('admin.cards.settingsTitle')} desc={t('admin.cards.settingsDesc')} />
        <Card to="/admin/audit" icon={FileText} title={t('admin.cards.auditTitle')} desc={t('admin.cards.auditDesc')} />
        <Card to="/admin/analytics" icon={BarChart3} title={t('admin.cards.analyticsTitle')} desc={t('admin.cards.analyticsDesc')} />
        <Card to="/admin/performance" icon={Activity} title="Производительность API" desc="Графики латентности, статусов и времени работы из /metrics" />
      </div>
    </div>
  );
};

interface MetricsData {
  uptimeSeconds: number;
  requests: Record<string, {
    byStatus: Record<string, number>;
    latencyMs: { p50: number; p95: number };
  }>;
}

const DEMO_API_METRICS: MetricsData = {
  uptimeSeconds: 864000,
  requests: {
    'GET /api/opportunities/search': {
      byStatus: { '200': 830, '404': 12, '500': 2 },
      latencyMs: { p50: 84, p95: 212 },
    },
    'POST /api/applications': {
      byStatus: { '200': 510, '400': 18, '500': 5 },
      latencyMs: { p50: 118, p95: 324 },
    },
    'GET /api/recommendations/match': {
      byStatus: { '200': 720, '429': 8, '500': 1 },
      latencyMs: { p50: 96, p95: 268 },
    },
    'PATCH /api/admin/moderation/reports': {
      byStatus: { '200': 146, '403': 4, '500': 2 },
      latencyMs: { p50: 142, p95: 391 },
    },
    'GET /api/admin/analytics/dashboard': {
      byStatus: { '200': 420, '500': 3 },
      latencyMs: { p50: 132, p95: 355 },
    },
    'POST /api/chat/messages': {
      byStatus: { '200': 980, '400': 22 },
      latencyMs: { p50: 76, p95: 188 },
    },
  },
};

export const AdminPerformancePage: React.FC = () => {
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [latencyChartRef, latencyChartWidth] = useMeasuredChartWidth();
  const [statusChartRef, statusChartWidth] = useMeasuredChartWidth();

  const load = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
      if (!baseUrl) {
        setMetrics(DEMO_API_METRICS);
        setNotice('Метрики демонстрационного стенда используются для показа структуры модуля.');
        return;
      }
      const res = await fetch(`${baseUrl}/metrics`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setMetrics(DEMO_API_METRICS);
        setNotice('Метрики демонстрационного стенда используются для показа структуры модуля.');
        return;
      }
      const nextMetrics = (await res.json()) as MetricsData;
      if (Object.keys(nextMetrics.requests ?? {}).length === 0) {
        setMetrics(DEMO_API_METRICS);
        setNotice('Метрики демонстрационного стенда используются для показа структуры модуля.');
        return;
      }
      setMetrics(nextMetrics);
    } catch {
      setMetrics(DEMO_API_METRICS);
      setNotice('Метрики демонстрационного стенда используются для показа структуры модуля.');
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const latencyData = useMemo(() => {
    if (!metrics) return [];
    type RouteMetrics = MetricsData['requests'][string];
    return (Object.entries(metrics.requests) as [string, RouteMetrics][])
      .map(([route, data]) => ({
        route: route.length > 28 ? '…' + route.slice(-25) : route,
        p50: Math.round(data.latencyMs.p50),
        p95: Math.round(data.latencyMs.p95),
      }))
      .sort((a, b) => b.p95 - a.p95)
      .slice(0, 10);
  }, [metrics]);

  const statusData = useMemo(() => {
    if (!metrics) return [];
    const totals: Record<string, number> = {};
    Object.values(metrics.requests).forEach(({ byStatus }) => {
      Object.entries(byStatus).forEach(([status, count]) => {
        const group = status.startsWith('2') ? '2xx' : status.startsWith('4') ? '4xx' : status.startsWith('5') ? '5xx' : 'прочее';
        totals[group] = (totals[group] ?? 0) + Number(count);
      });
    });
    return Object.entries(totals).map(([name, value]) => ({ name, value }));
  }, [metrics]);

  const PIE_COLORS: Record<string, string> = { '2xx': '#4ade80', '4xx': '#fbbf24', '5xx': '#f87171', прочее: '#a8a29e' };

  const formatUptime = (s: number) => {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return d > 0 ? `${d} д ${h} ч ${m} мин` : h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif text-stone-900">Производительность API</h1>
          <p className="mt-1 text-stone-500 text-sm">Данные с эндпоинта <code className="bg-stone-100 px-1 rounded">/metrics</code></p>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Обновить
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">
          {error} — убедитесь, что backend запущен.
        </div>
      )}

      {notice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {notice} Экран остаётся безопасным для демонстрации без сырых ошибок в консоли.
        </div>
      )}

      {metrics && (
        <>
          <div className="bg-white rounded-[2rem] border border-stone-200 p-6">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2">Время работы</div>
            <div className="text-4xl font-serif text-stone-900">{formatUptime(metrics.uptimeSeconds)}</div>
            <div className="text-sm text-stone-500 mt-1">{metrics.uptimeSeconds.toLocaleString('ru')} сек.</div>
          </div>

          <div className="grid grid-cols-1 gap-6">
            <div className="bg-white rounded-[2rem] border border-stone-200 p-6 min-w-0 overflow-hidden">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-4">Латентность маршрутов (мс)</div>
              {latencyData.length === 0 ? (
                <p className="text-stone-400 text-sm">Нет данных</p>
              ) : (
                <div ref={latencyChartRef} className="h-[420px] min-w-0 w-full">
                  {latencyChartWidth > 0 && (
                  <BarChart width={latencyChartWidth} height={420} data={latencyData} layout="vertical" margin={{ top: 24, right: 36, left: 8, bottom: 44 }}>
                    <XAxis type="number" tick={{ fontSize: 12 }} tickMargin={8} />
                    <YAxis type="category" dataKey="route" tick={{ fontSize: 12 }} width={170} />
                    <Tooltip formatter={(v: number) => `${v} мс`} />
                    <Legend verticalAlign="top" height={44} />
                    <Bar dataKey="p50" name="p50" fill="#a8a29e" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="p95" name="p95" fill="#292524" radius={[0, 4, 4, 0]} />
                  </BarChart>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-[2rem] border border-stone-200 p-6 min-w-0 overflow-hidden">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-4">Распределение статусов</div>
              {statusData.length === 0 ? (
                <p className="text-stone-400 text-sm">Нет данных</p>
              ) : (
                <div ref={statusChartRef} className="h-[420px] min-w-0 w-full">
                  {statusChartWidth > 0 && (
                  <PieChart width={statusChartWidth} height={420} margin={{ top: 24, right: 48, left: 48, bottom: 52 }}>
                    <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius={130} label={({ name, percent }) => `${name}: ${Math.round(percent * 100)}%`}>
                      {statusData.map((entry) => (
                        <Cell key={entry.name} fill={PIE_COLORS[entry.name] ?? '#d6d3d1'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v} запросов`} />
                    <Legend verticalAlign="bottom" height={44} />
                  </PieChart>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {loading && !metrics && (
        <div className="py-16 text-center text-stone-400">Загрузка метрик…</div>
      )}
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, users, setUserRole, setUserStatus } = useAppStore();
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [openActionsId, setOpenActionsId] = useState<string | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);
  const bulkRef = useRef<HTMLDivElement | null>(null);
  const [bulkRole, setBulkRole] = useState<string>('');
  const [bulkStatus, setBulkStatus] = useState<string>('');
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const isHttpMode = getApiClient().mode === 'http';

  const roleOptions = useMemo(
    () => [
      t('admin.users.filters.allRoles'),
      t('roles.volunteer'),
      t('roles.organizer'),
      t('roles.moderator'),
      t('roles.admin'),
    ],
    [t]
  );

  const statusOptions = useMemo(
    () => [t('admin.users.filters.allStatuses'), t('admin.users.status.active'), t('admin.users.status.suspended'), t('admin.users.status.deleted')],
    [t]
  );

  const roleEditOptions = useMemo(() => [t('roles.volunteer'), t('roles.organizer'), t('roles.moderator'), t('roles.admin')], [t]);
  const statusEditOptions = useMemo(
    () => [t('admin.users.status.active'), t('admin.users.status.suspended'), t('admin.users.status.deleted')],
    [t]
  );
  useEffect(() => {
    if (!bulkRole) setBulkRole(roleEditOptions[0]);
    if (!bulkStatus) setBulkStatus(statusEditOptions[0]);
  }, [bulkRole, bulkStatus, roleEditOptions, statusEditOptions]);

  const loadAdminUsers = useCallback(async () => {
    if (!isHttpMode || currentUser?.role !== UserRole.ADMIN) {
      setAdminUsers([]);
      return;
    }
    const nextUsers = await fetchAdminUsers({ limit: 100 });
    setAdminUsers(nextUsers.filter((user) => !isLegacyAdminSeedUser(user)));
  }, [currentUser?.role, isHttpMode]);

  useEffect(() => {
    void loadAdminUsers();
  }, [loadAdminUsers]);

  const userRowsSource = useMemo(() => {
    if (!isHttpMode) return users;
    return adminUsers.length > 0 ? adminUsers : users.filter((user) => !isLegacyAdminSeedUser(user));
  }, [adminUsers, isHttpMode, users]);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return userRowsSource
      .filter((u) => {
        if (query) {
          const hay = `${u.name} ${u.email} ${u.id}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        if (roleFilter !== 'ALL' && roleFilter !== t('admin.users.filters.allRoles')) {
          const want =
            roleFilter === t('roles.volunteer')
              ? UserRole.VOLUNTEER
              : roleFilter === t('roles.organizer')
                ? UserRole.ORGANIZER
                : roleFilter === t('roles.moderator')
                  ? UserRole.MODERATOR
                  : UserRole.ADMIN;
          if (u.role !== want) return false;
        }
        if (statusFilter !== 'ALL' && statusFilter !== t('admin.users.filters.allStatuses')) {
          const want =
            statusFilter === t('admin.users.status.active')
              ? UserStatus.ACTIVE
              : statusFilter === t('admin.users.status.suspended')
                ? UserStatus.SUSPENDED
                : UserStatus.DELETED;
          if ((u.status ?? UserStatus.ACTIVE) !== want) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [q, roleFilter, statusFilter, userRowsSource, t]);

  const stats = useMemo(() => {
    const total = userRowsSource.length;
    const admins = userRowsSource.filter((u) => u.role === UserRole.ADMIN).length;
    const moderators = userRowsSource.filter((u) => u.role === UserRole.MODERATOR).length;
    const suspended = userRowsSource.filter((u) => (u.status ?? UserStatus.ACTIVE) === UserStatus.SUSPENDED).length;
    return { total, admins, moderators, suspended };
  }, [userRowsSource]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!actionsRef.current || actionsRef.current.contains(e.target as Node)) return;
      setOpenActionsId(null);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  useEffect(() => {
    if (!showBulkActions) return;
    const onClick = (e: MouseEvent) => {
      if (!bulkRef.current || bulkRef.current.contains(e.target as Node)) return;
      setShowBulkActions(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [showBulkActions]);

  const canEdit = (userId: string) => {
    if (!currentUser) return false;
    if (currentUser.role !== UserRole.ADMIN) return false;
    if (currentUser.id === userId) return false; // избегаем UX-ловушки, всё равно запрещено в demo-режиме
    return true;
  };

  const onSetRole = async (userId: string, next: UserRole) => {
    if (!canEdit(userId)) return;
    if (next === UserRole.ADMIN && !window.confirm(t('admin.users.confirmMakeAdmin'))) return;
    const res = await setUserRole(userId, next);
    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
    else {
      setAdminUsers((prev) => prev.map((user) => (user.id === userId ? { ...user, role: next } : user)));
      toast.success(t('admin.users.toast.roleUpdated'));
    }
  };

  const onSetStatus = async (userId: string, next: UserStatus) => {
    if (!canEdit(userId)) return;
    if (next === UserStatus.DELETED && !window.confirm(t('admin.users.confirmDeleteUser'))) return;
    const res = await setUserStatus(userId, next);
    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
    else {
      setAdminUsers((prev) => prev.map((user) => (user.id === userId ? { ...user, status: next } : user)));
      toast.success(t('admin.users.toast.statusUpdated'));
    }
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('admin.users.toast.copied', { label }));
    } catch {
      toast.error(t('admin.users.toast.copyFailed'));
    }
  };

  const parseRole = (label: string): UserRole => {
    return label === t('roles.admin')
      ? UserRole.ADMIN
      : label === t('roles.moderator')
        ? UserRole.MODERATOR
        : label === t('roles.organizer')
          ? UserRole.ORGANIZER
          : UserRole.VOLUNTEER;
  };

  const parseStatus = (label: string): UserStatus => {
    return label === t('admin.users.status.suspended')
      ? UserStatus.SUSPENDED
      : label === t('admin.users.status.deleted')
        ? UserStatus.DELETED
        : UserStatus.ACTIVE;
  };

  const selectedUsers = useMemo(() => rows.filter((u) => selectedIds.has(u.id)), [rows, selectedIds]);
  const allSelected = rows.length > 0 && rows.every((u) => selectedIds.has(u.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((u) => u.id)));
    }
  };

  const exportUsers = (list: typeof rows, format: 'json' | 'csv') => {
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `users_${new Date().toISOString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const header = ['id','name','email','role','status'].join(',');
    const lines = list.map((u) => [
      u.id,
      u.name,
      u.email,
      u.role,
      u.status ?? UserStatus.ACTIVE,
    ].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([`${header}\n${lines.join('\\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_${new Date().toISOString()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bulkApplyRole = async () => {
    const nextRole = parseRole(bulkRole);
    if (nextRole === UserRole.ADMIN && !window.confirm(t('admin.users.confirmMakeAdmin'))) return;
    const ids = selectedUsers.map((u) => u.id).filter((id) => canEdit(id));
    if (ids.length === 0) return toast.error(t('admin.users.toast.noSelection'));
    const results = await Promise.all(ids.map((id) => setUserRole(id, nextRole)));
    const okIds = ids.filter((_, index) => !('error' in results[index]));
    const ok = okIds.length;
    if (ok > 0) {
      setAdminUsers((prev) => prev.map((user) => (okIds.includes(user.id) ? { ...user, role: nextRole } : user)));
    }
    if (ok > 0) toast.success(t('admin.users.toast.bulkRoleUpdated', { count: ok }));
  };

  const bulkApplyStatus = async () => {
    const nextStatus = parseStatus(bulkStatus);
    if (nextStatus === UserStatus.DELETED && !window.confirm(t('admin.users.confirmDeleteUser'))) return;
    const ids = selectedUsers.map((u) => u.id).filter((id) => canEdit(id));
    if (ids.length === 0) return toast.error(t('admin.users.toast.noSelection'));
    const results = await Promise.all(ids.map((id) => setUserStatus(id, nextStatus)));
    const okIds = ids.filter((_, index) => !('error' in results[index]));
    const ok = okIds.length;
    if (ok > 0) {
      setAdminUsers((prev) => prev.map((user) => (okIds.includes(user.id) ? { ...user, status: nextStatus } : user)));
    }
    if (ok > 0) toast.success(t('admin.users.toast.bulkStatusUpdated', { count: ok }));
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-2xl font-serif text-stone-900">{t('admin.users.title')}</div>
          <div className="mt-2 text-stone-600">{t('admin.users.subtitle')}</div>
        </div>
        <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
          {t('admin.users.count', { count: rows.length })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">{t('admin.users.stats.total')}</div>
          <div className="mt-2 text-2xl font-serif text-stone-900 tabular-nums">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">{t('admin.users.stats.admins')}</div>
          <div className="mt-2 text-2xl font-serif text-stone-900 tabular-nums">{stats.admins}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">{t('admin.users.stats.moderators')}</div>
          <div className="mt-2 text-2xl font-serif text-stone-900 tabular-nums">{stats.moderators}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">{t('admin.users.stats.suspended')}</div>
          <div className="mt-2 text-2xl font-serif text-stone-900 tabular-nums">{stats.suspended}</div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-[minmax(280px,2fr)_1fr_1fr] gap-4 items-end">
        <div>
          <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
            {t('admin.users.filters.searchAria')}
          </label>
          <Input
            aria-label={t('admin.users.filters.searchAria')}
            icon={Search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('admin.users.filters.searchPlaceholder')}
            className="w-full rounded-2xl py-4 bg-stone-50 border-stone-200 md:col-span-1"
          />
        </div>
        <SelectField
          label={t('admin.users.filters.role')}
          options={roleOptions}
          value={roleFilter === 'ALL' ? t('admin.users.filters.allRoles') : roleFilter}
          onChange={(v) => setRoleFilter(v)}
        />
        <SelectField
          label={t('admin.users.filters.status')}
          options={statusOptions}
          value={statusFilter === 'ALL' ? t('admin.users.filters.allStatuses') : statusFilter}
          onChange={(v) => setStatusFilter(v)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSelectAll(); }}
          className={cn(
            'inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border text-sm font-medium transition-all cursor-pointer relative z-20',
            allSelected
              ? 'border-stone-900 bg-stone-900 text-white'
              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50'
          )}
        >
          <span className={cn(
            'w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors pointer-events-none',
            allSelected ? 'border-white bg-white/20' : 'border-stone-300 bg-white'
          )}>
            {allSelected && (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                <path d="M2 6l3 3 5-6" />
              </svg>
            )}
          </span>
          {t('admin.users.selectAll')}
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50">
            {t('admin.users.selectedCount', { count: selectedUsers.length })}
          </span>
          <div className="relative" ref={bulkRef}>
            <Button
              variant="secondary"
              onClick={() => setShowBulkActions((prev) => !prev)}
            >
              {t('admin.users.bulkActions')}
            </Button>
            {showBulkActions && (
              <div className="absolute right-0 mt-2 w-[340px] rounded-2xl border border-stone-200 bg-white shadow-xl p-4 z-10">
                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                  {t('admin.users.bulkTitle')}
                </div>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-stone-600">{t('admin.users.bulkExport')}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => exportUsers(selectedUsers.length ? selectedUsers : rows, 'json')}>
                        {t('admin.users.bulkExportJson')}
                      </Button>
                      <Button variant="secondary" onClick={() => exportUsers(selectedUsers.length ? selectedUsers : rows, 'csv')}>
                        {t('admin.users.bulkExportCsv')}
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <SelectField
                      label={t('admin.users.bulkRole')}
                      options={roleEditOptions}
                      value={bulkRole}
                      onChange={(v) => setBulkRole(v)}
                    />
                    <Button variant="secondary" onClick={bulkApplyRole} disabled={selectedUsers.length === 0}>
                      {t('admin.users.bulkApplyRole')}
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <SelectField
                      label={t('admin.users.bulkStatus')}
                      options={statusEditOptions}
                      value={bulkStatus}
                      onChange={(v) => setBulkStatus(v)}
                    />
                    <Button variant="secondary" onClick={bulkApplyStatus} disabled={selectedUsers.length === 0}>
                      {t('admin.users.bulkApplyStatus')}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {rows.map((u) => {
          const status = u.status ?? UserStatus.ACTIVE;
          const isSelf = currentUser?.id === u.id;
          const editable = canEdit(u.id);
          const _isBlocked = status === UserStatus.SUSPENDED || status === UserStatus.DELETED;
          return (
            <div key={u.id} className="border border-stone-200 rounded-[1.75rem] p-5 hover:border-stone-300 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={selectedIds.has(u.id)}
                      aria-label={t('admin.users.selectUserAria', { name: u.name })}
                      onClick={() => toggleSelect(u.id)}
                      className={cn(
                        'w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300',
                        selectedIds.has(u.id)
                          ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                          : 'border-stone-300 bg-white text-transparent hover:border-stone-500'
                      )}
                    >
                      <Check size={13} strokeWidth={3} />
                    </button>
                    <img src={u.avatar} alt="" className="w-10 h-10 rounded-full object-cover border border-stone-200" />
                    <div className="min-w-0">
                      <div className="font-serif text-lg text-stone-900 truncate">
                        {u.name} {isSelf && <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full ml-2">{t('admin.users.self')}</span>}
                      </div>
                      <div className="text-sm text-stone-500 truncate">{u.email}</div>
                      <div className="mt-1 text-[11px] font-mono text-stone-400 truncate">{u.id}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 justify-end">
                  <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                    {u.role === UserRole.ADMIN
                      ? t('roles.admin')
                      : u.role === UserRole.MODERATOR
                        ? t('roles.moderator')
                        : u.role === UserRole.ORGANIZER
                          ? t('roles.organizer')
                          : t('roles.volunteer')}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                    status === UserStatus.ACTIVE
                      ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                      : status === UserStatus.SUSPENDED
                        ? 'border-amber-100 bg-amber-50 text-amber-800'
                        : 'border-stone-200 bg-stone-100 text-stone-700'
                  }`}>
                    {status === UserStatus.ACTIVE
                      ? t('admin.users.status.active')
                      : status === UserStatus.SUSPENDED
                        ? t('admin.users.status.suspended')
                        : t('admin.users.status.deleted')}
                  </span>
                  <div className="relative" ref={openActionsId === u.id ? actionsRef : null}>
                    <button
                      type="button"
                      className="p-2 rounded-full border border-stone-200 text-stone-500 hover:text-stone-900 hover:bg-stone-50 transition-colors"
                      aria-label={t('admin.users.actions.more')}
                      onClick={() => setOpenActionsId((prev) => (prev === u.id ? null : u.id))}
                    >
                      <MoreVertical size={16} />
                    </button>
                    {openActionsId === u.id && (
                      <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-stone-200 bg-white shadow-xl p-2 z-10">
                        <Link
                          to={`/profile/${u.id}`}
                          className="flex items-center gap-2 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 rounded-xl"
                        >
                          <ExternalLink size={14} /> {t('admin.users.actions.openProfile')}
                        </Link>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 rounded-xl"
                          onClick={() => handleCopy(u.email, t('admin.users.actions.emailLabel'))}
                        >
                          <Copy size={14} /> {t('admin.users.actions.copyEmail')}
                        </button>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 rounded-xl"
                          onClick={() => handleCopy(u.id, t('admin.users.actions.idLabel'))}
                        >
                          <Copy size={14} /> {t('admin.users.actions.copyId')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="text-xs text-stone-500 flex items-center gap-2">
                  <UserCog size={14} className="text-stone-400" />
                  <span>{t('admin.users.hint')}</span>
                </div>
                <div className="flex flex-wrap gap-2 justify-end">
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(140px,1fr)_minmax(168px,1fr)] gap-2 w-full sm:w-auto">
                    <SelectField
                      label={t('admin.users.filters.role')}
                      options={roleEditOptions}
                      value={
                        u.role === UserRole.ADMIN
                          ? t('roles.admin')
                          : u.role === UserRole.MODERATOR
                            ? t('roles.moderator')
                            : u.role === UserRole.ORGANIZER
                              ? t('roles.organizer')
                              : t('roles.volunteer')
                      }
                      onChange={(v) => {
                        const next =
                          v === t('roles.admin')
                            ? UserRole.ADMIN
                            : v === t('roles.moderator')
                              ? UserRole.MODERATOR
                              : v === t('roles.organizer')
                                ? UserRole.ORGANIZER
                                : UserRole.VOLUNTEER;
                        void onSetRole(u.id, next);
                      }}
                      disabled={!editable}
                    />
                    <SelectField
                      label={t('admin.users.filters.status')}
                      options={statusEditOptions}
                      className="min-w-[168px]"
                      value={
                        status === UserStatus.ACTIVE
                          ? t('admin.users.status.active')
                          : status === UserStatus.SUSPENDED
                            ? t('admin.users.status.suspended')
                            : t('admin.users.status.deleted')
                      }
                      onChange={(v) => {
                        const next =
                          v === t('admin.users.status.suspended')
                            ? UserStatus.SUSPENDED
                            : v === t('admin.users.status.deleted')
                              ? UserStatus.DELETED
                              : UserStatus.ACTIVE;
                        void onSetStatus(u.id, next);
                      }}
                      disabled={!editable || u.role === UserRole.ADMIN}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <EmptyState
            icon={Users}
            title={t('admin.users.empty')}
            description={t('admin.users.emptyHint')}
            action={
              <div className="mt-6 w-full max-w-md mx-auto">
                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-3 text-center">
                  {t('admin.users.exampleTitle')}
                </div>
                <div className="border border-stone-200 rounded-[1.75rem] p-5 bg-white shadow-sm hover:border-stone-300 transition-colors text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-stone-100 to-stone-200 border border-stone-200 flex items-center justify-center">
                      <Users size={20} className="text-stone-500" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-serif text-lg text-stone-900">{t('admin.users.exampleName')}</div>
                      <div className="text-sm text-stone-500">{t('admin.users.exampleEmail')}</div>
                      <div className="mt-1 text-[11px] font-mono text-stone-400">{t('admin.users.exampleId')}</div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                      {t('admin.users.exampleRole')}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
                      {t('admin.users.exampleStatus')}
                    </span>
                  </div>
                </div>
              </div>
            }
            className="bg-stone-50/50"
          />
        )}
      </div>
    </div>
  );
};

export const AdminModerationSection: React.FC = () => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'queue' | 'stats'>('queue');

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <PillTabs
            tabs={[
              { id: 'queue', label: t('admin.moderation.tabQueue') },
              { id: 'stats', label: t('admin.moderation.tabStats') },
            ]}
            value={tab}
            onChange={(v) => setTab(v as 'queue' | 'stats')}
            layoutId="adminModerationTabs"
          />
        </div>
        {tab === 'queue' ? <ModerationPanel embedded /> : <ModerationStatsContent />}
      </div>
    </div>
  );
};

const NOTE_TEMPLATE_KEYS = ['violation_confirmed', 'false_report', 'requested_details', 'content_removed'] as const;

export const AdminModerationSettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { platformSettings, updateModerationSettings } = useAppStore();
  const mod = platformSettings?.moderationSettings ?? DEFAULT_MODERATION_SETTINGS;
  const [slaHours, setSlaHours] = useState(String(mod?.slaHours ?? 24));
  const [reportReasonsList, setReportReasonsList] = useState<string[]>(mod?.reportReasons ?? []);
  const [newReason, setNewReason] = useState('');
  const [noteTemplates, setNoteTemplates] = useState((mod?.noteTemplates ?? []).join('\n'));
  const [noteTemplateLabels, setNoteTemplateLabels] = useState<Record<string, string>>(mod?.noteTemplateLabels ?? {});

  useEffect(() => {
    const next = platformSettings?.moderationSettings ?? DEFAULT_MODERATION_SETTINGS;
    setSlaHours(String(next.slaHours ?? 24));
    setReportReasonsList(next.reportReasons ?? []);
    setNoteTemplates((next.noteTemplates ?? []).join('\n'));
    setNoteTemplateLabels(next.noteTemplateLabels ?? {});
  }, [platformSettings?.moderationSettings]);

  const slaNum = Number(slaHours);
  const slaValid = !Number.isNaN(slaNum) && slaNum >= 1 && slaNum <= 168;

  const addReason = () => {
    const v = newReason.trim();
    if (v && !reportReasonsList.includes(v)) {
      setReportReasonsList((prev) => [...prev, v]);
      setNewReason('');
    }
  };

  const removeReason = (index: number) => {
    setReportReasonsList((prev) => prev.filter((_, i) => i !== index));
  };

  const setNoteLabel = (key: string, value: string) => {
    setNoteTemplateLabels((prev) => {
      const next = { ...prev };
      if (value.trim() === '') {
        delete next[key];
      } else {
        next[key] = value.trim();
      }
      return next;
    });
  };

  const handleRestoreDefaults = () => {
    setSlaHours(String(DEFAULT_MODERATION_SETTINGS.slaHours));
    setReportReasonsList([...DEFAULT_MODERATION_SETTINGS.reportReasons]);
    setNewReason('');
    setNoteTemplates(DEFAULT_MODERATION_SETTINGS.noteTemplates.join('\n'));
    setNoteTemplateLabels({});
    toast.success(t('admin.moderationSettings.restoredDefaults'));
  };

  const handleSave = () => {
    updateModerationSettings({
      slaHours: slaValid ? slaNum : 24,
      reportReasons: reportReasonsList,
      noteTemplates: noteTemplates.split('\n').map((s) => s.trim()).filter(Boolean),
      noteTemplateLabels: Object.keys(noteTemplateLabels).length > 0 ? noteTemplateLabels : undefined,
    });
    toast.success(t('admin.settings.saved'));
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="text-2xl font-serif text-stone-900">{t('admin.moderationSettings.title')}</div>
      <div className="mt-2 text-stone-600">{t('admin.moderationSettings.subtitle')}</div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <TextField
            label={t('admin.moderationSettings.slaHours')}
            value={slaHours}
            onChange={(e) => setSlaHours(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-stone-500">{t('admin.moderationSettings.slaHint')}</p>
          {!slaValid && slaHours !== '' && (
            <p className="mt-1 text-xs text-amber-600">{t('admin.moderationSettings.invalidSla')}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
            {t('admin.moderationSettings.reportReasons')}
          </label>
          <div className="space-y-2">
            {reportReasonsList.map((reason, index) => (
              <div key={`${index}-${reason}`} className="flex items-center gap-2">
                <span className="flex-1 min-w-0 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 truncate">
                  {reason}
                </span>
                <button
                  type="button"
                  onClick={() => removeReason(index)}
                  className="shrink-0 p-2 rounded-xl border border-stone-200 text-stone-500 hover:bg-stone-100 hover:text-stone-700 transition-colors"
                  aria-label="Remove"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <Input
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addReason())}
                placeholder={t('admin.moderationSettings.reasonPlaceholder')}
                className="rounded-xl border-stone-200 bg-stone-50 py-2"
              />
              <Button type="button" variant="secondary" size="sm" className="w-full justify-center" onClick={addReason}>
                <Plus size={16} /> {t('admin.moderationSettings.addReason')}
              </Button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-stone-50/50 p-3">
          <p className="text-xs font-semibold text-stone-600 mb-1.5">{t('admin.moderationSettings.reportReasonsPreview')}</p>
          {reportReasonsList.length === 0 ? (
            <p className="text-sm text-stone-500">{t('admin.moderationSettings.reasonPlaceholder')}</p>
          ) : (
            <ul className="text-sm text-stone-700 space-y-1">
              {reportReasonsList.map((r, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-stone-400" />
                  {r}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
            {t('admin.moderationSettings.customNoteLabels')}
          </div>
          <p className="text-xs text-stone-500 mb-3">{t('admin.moderationSettings.customNoteLabelsHint')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {NOTE_TEMPLATE_KEYS.map((key) => (
              <div key={key} className="flex flex-col gap-1">
                <label className="text-xs text-stone-500 font-mono">{key}</label>
                <Input
                  value={noteTemplateLabels[key] ?? ''}
                  onChange={(e) => setNoteLabel(key, e.target.value)}
                  placeholder={t(`pages.moderation.quickNoteTemplates.${key}`) as string}
                  className="rounded-xl border-stone-200 bg-white"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2">
          <TextAreaField
            label={t('admin.moderationSettings.noteTemplates')}
            value={noteTemplates}
            onChange={(e) => setNoteTemplates(e.target.value)}
            rows={3}
            containerClassName="mb-0"
            className="!px-3 !py-2.5"
          />
          <p className="mt-1 text-xs text-stone-500">{t('admin.moderationSettings.noteTemplatesHint')}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <Button variant="outline" onClick={handleRestoreDefaults}>
          {t('admin.moderationSettings.restoreDefaults')}
        </Button>
        <Button disabled={!slaValid} onClick={handleSave}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { platformSettings, updatePlatformSettings } = useAppStore();
  const [categories, setCategories] = useState(platformSettings.categories.join('\n'));
  const [maxFiles, setMaxFiles] = useState(String(platformSettings.maxFilesPerUpload));
  const [maxSizeMb, setMaxSizeMb] = useState(String(Math.round(platformSettings.maxUploadSizeBytes / (1024 * 1024))));
  const [mimeTypes, setMimeTypes] = useState(platformSettings.allowedMimeTypes.join('\n'));

  const [mlBert, setMlBert] = useState('0.4');
  const [mlCf, setMlCf] = useState('0.4');
  const [mlRules, setMlRules] = useState('0.2');
  const [mlSaving, setMlSaving] = useState(false);
  const isHttpMode = getApiClient().mode === 'http';

  useEffect(() => {
    setCategories(platformSettings.categories.join('\n'));
    setMaxFiles(String(platformSettings.maxFilesPerUpload));
    setMaxSizeMb(String(Math.round(platformSettings.maxUploadSizeBytes / (1024 * 1024))));
    setMimeTypes(platformSettings.allowedMimeTypes.join('\n'));
  }, [platformSettings.categories, platformSettings.maxFilesPerUpload, platformSettings.maxUploadSizeBytes, platformSettings.allowedMimeTypes]);

  useEffect(() => {
    if (!isHttpMode) return;
    fetchMlSettings()
      .then((s) => {
        setMlBert(String(s.bertWeight));
        setMlCf(String(s.cfWeight));
        setMlRules(String(s.rulesWeight));
      })
      .catch(() => {});
  }, [isHttpMode]);

  const maxFilesNum = Number(maxFiles);
  const maxSizeNum = Number(maxSizeMb);
  const maxFilesValid = !Number.isNaN(maxFilesNum) && maxFilesNum >= 1 && maxFilesNum <= 20;
  const maxSizeValid = !Number.isNaN(maxSizeNum) && maxSizeNum >= 1 && maxSizeNum <= 100;

  const mlBertNum = Number(mlBert);
  const mlCfNum = Number(mlCf);
  const mlRulesNum = Number(mlRules);
  const mlSum = mlBertNum + mlCfNum + mlRulesNum;
  const mlSumValid = Math.abs(mlSum - 1.0) < 1e-6;
  const mlNumsValid = !Number.isNaN(mlBertNum) && !Number.isNaN(mlCfNum) && !Number.isNaN(mlRulesNum)
    && mlBertNum >= 0 && mlBertNum <= 1 && mlCfNum >= 0 && mlCfNum <= 1 && mlRulesNum >= 0 && mlRulesNum <= 1;

  const handleSaveMl = async () => {
    if (!mlSumValid || !mlNumsValid) return;
    setMlSaving(true);
    try {
      await updateMlSettings({
        bertWeight: mlBertNum,
        cfWeight: mlCfNum,
        rulesWeight: mlRulesNum,
      });
      toast.success(t('admin.mlSettings.saved'));
    } catch (e) {
      toast.error(getApiErrorMessage(t, e instanceof ApiError ? e : new ApiError('Request failed', 'UNKNOWN', {})));
    } finally {
      setMlSaving(false);
    }
  };

  const handleRestoreDefaults = () => {
    setCategories(PLATFORM_SETTINGS.categories.join('\n'));
    setMaxFiles(String(PLATFORM_SETTINGS.maxFilesPerUpload));
    setMaxSizeMb(String(Math.round(PLATFORM_SETTINGS.maxUploadSizeBytes / (1024 * 1024))));
    setMimeTypes(PLATFORM_SETTINGS.allowedMimeTypes.join('\n'));
    toast.success(t('admin.settings.restoredDefaults'));
  };

  const handleSave = async () => {
    const next = {
      ...platformSettings,
      categories: categories.split('\n').map((s) => s.trim()).filter(Boolean),
      allowedMimeTypes: mimeTypes.split('\n').map((s) => s.trim()).filter(Boolean),
      maxFilesPerUpload: maxFilesValid ? maxFilesNum : PLATFORM_SETTINGS.maxFilesPerUpload,
      maxUploadSizeBytes: (maxSizeValid ? maxSizeNum : Math.round(PLATFORM_SETTINGS.maxUploadSizeBytes / (1024 * 1024))) * 1024 * 1024,
    };
    const res = await updatePlatformSettings(next as any);
    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
    else toast.success(t('admin.settings.saved'));
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="text-2xl font-serif text-stone-900">{t('admin.settings.title')}</div>
      <div className="mt-2 text-stone-600">{t('admin.settings.subtitle')}</div>
      <div className="mt-4">
        <DemoNotice title="Параметры стенда">
          Параметры демонстрационного стенда. Экран показывает управляемую конфигурацию платформы.
        </DemoNotice>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <TextAreaField
            label={t('admin.settings.categories')}
            value={categories}
            onChange={(e) => setCategories(e.target.value)}
            rows={8}
            className="!px-3 !py-2.5"
          />
          <p className="mt-2 text-xs text-stone-500">
            Публичные названия: {categories.split('\n').map((s) => getCategoryLabel(s)).filter(Boolean).join(', ')}
          </p>
        </div>
        <TextAreaField
          label={t('admin.settings.allowedMimeTypes')}
          value={mimeTypes}
          onChange={(e) => setMimeTypes(e.target.value)}
          rows={8}
          className="!px-3 !py-2.5"
        />
        <div>
          <TextField
            label={t('admin.settings.maxFiles')}
            value={maxFiles}
            onChange={(e) => setMaxFiles(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-stone-500">{t('admin.settings.maxFilesHint')}</p>
          {!maxFilesValid && maxFiles !== '' && (
            <p className="mt-1 text-xs text-amber-600">{t('admin.settings.invalidMaxFiles')}</p>
          )}
        </div>
        <div>
          <TextField
            label={t('admin.settings.maxUploadSizeMb')}
            value={maxSizeMb}
            onChange={(e) => setMaxSizeMb(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-stone-500">{t('admin.settings.maxUploadSizeMbHint')}</p>
          {!maxSizeValid && maxSizeMb !== '' && (
            <p className="mt-1 text-xs text-amber-600">{t('admin.settings.invalidMaxSize')}</p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <Button variant="outline" onClick={handleRestoreDefaults}>
          {t('admin.settings.restoreDefaults')}
        </Button>
        <Button
          disabled={!maxFilesValid || !maxSizeValid}
          onClick={handleSave}
        >
          {t('common.save')}
        </Button>
      </div>

      <div className="mt-10 pt-8 border-t border-stone-200">
        <div className="text-xl font-serif text-stone-900">{t('admin.mlSettings.title')}</div>
        <p className="mt-1 text-sm text-stone-600">{t('admin.mlSettings.subtitle')}</p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1">{t('admin.mlSettings.bertWeight')}</label>
            <Input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={mlBert}
              onChange={(e) => setMlBert(e.target.value)}
              className={cn('rounded-xl border bg-white', !mlNumsValid && mlBert !== '' && 'border-amber-400')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1">{t('admin.mlSettings.cfWeight')}</label>
            <Input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={mlCf}
              onChange={(e) => setMlCf(e.target.value)}
              className={cn('rounded-xl border bg-white', !mlNumsValid && mlCf !== '' && 'border-amber-400')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1">{t('admin.mlSettings.rulesWeight')}</label>
            <Input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={mlRules}
              onChange={(e) => setMlRules(e.target.value)}
              className={cn('rounded-xl border bg-white', !mlNumsValid && mlRules !== '' && 'border-amber-400')}
            />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-xs font-medium text-stone-500">{t('admin.mlSettings.sum')}:</span>
          <span
            className={cn(
              'text-sm font-mono font-semibold',
              mlSumValid ? 'text-emerald-600' : 'text-red-600'
            )}
          >
            {Number.isNaN(mlSum) ? '—' : mlSum.toFixed(2)}
          </span>
        </div>
        {!isHttpMode && (
          <p className="mt-2 text-xs text-stone-500">{t('admin.mlSettings.needHttp')}</p>
        )}
        <div className="mt-4">
          <Button
            disabled={!mlSumValid || !mlNumsValid || !isHttpMode || mlSaving}
            onClick={handleSaveMl}
          >
            {mlSaving ? '…' : t('admin.mlSettings.save')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export const AdminAuditPage: React.FC = () => {
  const { t } = useTranslation();
  const { auditEvents } = useAppStore();
  const [q, setQ] = useState('');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [sortDir, setSortDir] = useState<'newest' | 'oldest'>('newest');
  const [preset, setPreset] = useState<'all' | 'users' | 'moderation' | 'org' | 'system'>('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [groupByDate, setGroupByDate] = useState(true);
  const [groupByTarget, setGroupByTarget] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filtersRef = useRef<HTMLDivElement | null>(null);

  const targetLabel = (value: string) => {
    switch (value) {
      case 'USER':
        return t('admin.audit.targets.user');
      case 'OPPORTUNITY':
        return t('admin.audit.targets.opportunity');
      case 'ORG_VERIFICATION':
        return t('admin.audit.targets.orgVerification');
      case 'MODERATION_REPORT':
        return t('admin.audit.targets.moderationReport');
      case 'ORG_INVITE':
        return t('admin.audit.targets.orgInvite');
      case 'ORG_MEMBER':
        return t('admin.audit.targets.orgMember');
      case 'ORG_ASSIGNMENT':
        return t('admin.audit.targets.orgAssignment');
      case 'ORG_CONVERSATION_META':
        return t('admin.audit.targets.orgConversationMeta');
      case 'ORG_QUICK_REPLY':
        return t('admin.audit.targets.orgQuickReply');
      case 'SYSTEM':
        return t('admin.audit.targets.system');
      default:
        return value;
    }
  };

  const roleLabel = (value: UserRole) => {
    if (value === UserRole.ADMIN) return t('roles.admin');
    if (value === UserRole.MODERATOR) return t('roles.moderator');
    if (value === UserRole.ORGANIZER) return t('roles.organizer');
    return t('roles.volunteer');
  };

  const targetTypes = useMemo(
    () => ['USER', 'OPPORTUNITY', 'ORG_VERIFICATION', 'MODERATION_REPORT', 'ORG_INVITE', 'ORG_MEMBER', 'ORG_ASSIGNMENT', 'ORG_CONVERSATION_META', 'ORG_QUICK_REPLY', 'SYSTEM'],
    []
  );

  const actionOptions = useMemo(() => {
    const unique = Array.from(new Set(auditEvents.map((e) => e.action))).sort();
    return [t('admin.audit.filters.allActions'), ...unique];
  }, [auditEvents, t]);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return auditEvents.filter((e) => {
      if (preset === 'users' && e.targetType !== 'USER') return false;
      if (preset === 'moderation' && e.targetType !== 'MODERATION_REPORT') return false;
      if (preset === 'org' && !['ORG_VERIFICATION', 'ORG_INVITE', 'ORG_MEMBER', 'ORG_ASSIGNMENT', 'ORG_CONVERSATION_META', 'ORG_QUICK_REPLY'].includes(e.targetType)) return false;
      if (preset === 'system' && e.targetType !== 'SYSTEM') return false;
      if (targetFilter !== 'ALL' && e.targetType !== targetFilter) return false;
      if (roleFilter !== 'ALL' && e.actorRole !== roleFilter) return false;
      if (actionFilter !== 'ALL' && e.action !== actionFilter) return false;
      if (!query) return true;
      const details = e.details ? JSON.stringify(e.details).toLowerCase() : '';
      const hay = `${e.action} ${e.targetType} ${e.targetId} ${e.actorId} ${details}`.toLowerCase();
      return hay.includes(query);
    });
  }, [auditEvents, q, targetFilter, roleFilter, actionFilter, preset]);

  const sortedRows = useMemo(() => {
    const sorted = [...rows].sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === 'newest' ? -diff : diff;
    });
    return sorted;
  }, [rows, sortDir]);

  const visibleRows = useMemo(() => sortedRows.slice(0, visibleCount), [sortedRows, visibleCount]);

  const selectedEvent = useMemo(() => {
    if (!selectedId) return null;
    return auditEvents.find((e) => e.id === selectedId) ?? null;
  }, [auditEvents, selectedId]);

  const groupedRows = useMemo(() => {
    if (!groupByDate) return [{ key: 'all', label: '', items: visibleRows }];
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    const startOfWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;

    const buckets: Record<string, { label: string; items: typeof visibleRows }> = {
      today: { label: t('admin.audit.groups.today'), items: [] },
      yesterday: { label: t('admin.audit.groups.yesterday'), items: [] },
      week: { label: t('admin.audit.groups.week'), items: [] },
      older: { label: t('admin.audit.groups.older'), items: [] },
    };

    visibleRows.forEach((e) => {
      const ts = new Date(e.createdAt).getTime();
      if (ts >= startOfToday) buckets.today.items.push(e);
      else if (ts >= startOfYesterday) buckets.yesterday.items.push(e);
      else if (ts >= startOfWeek) buckets.week.items.push(e);
      else buckets.older.items.push(e);
    });

    return (Object.entries(buckets) as Array<[string, { label: string; items: typeof visibleRows }]>)
      .filter(([, bucket]) => bucket.items.length > 0)
      .map(([key, bucket]) => ({ key, ...bucket }));
  }, [groupByDate, visibleRows, t]);

  const groupedByTarget = useMemo(() => {
    if (!groupByTarget) return null;
    return groupedRows.map((group) => {
      const byTarget = group.items.reduce((acc: Record<string, typeof group.items>, item) => {
        if (!acc[item.targetType]) acc[item.targetType] = [];
        acc[item.targetType].push(item);
        return acc;
      }, {} as Record<string, typeof group.items>);
      const sections = Object.entries(byTarget)
        .map(([key, items]) => ({ key, label: targetLabel(key), items }))
        .sort((a, b) => a.label.localeCompare(b.label));
      return { ...group, sections };
    });
  }, [groupByTarget, groupedRows, targetLabel]);

  const recentCount = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    return rows.filter((e) => now - new Date(e.createdAt).getTime() <= dayMs).length;
  }, [rows]);

  useEffect(() => {
    if (!showFilters) return;
    const onClick = (e: MouseEvent) => {
      if (!filtersRef.current || filtersRef.current.contains(e.target as Node)) return;
      setShowFilters(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [showFilters]);

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="text-2xl font-serif text-stone-900">{t('admin.audit.title')}</div>
      <div className="mt-2 text-stone-600">{t('admin.audit.subtitle')}</div>
      <div className="mt-4">
        <DemoNotice title="Демо-журнал действий">
          Демонстрационная лента audit-событий показывает формат журнала действий, фильтры и экспорт.
        </DemoNotice>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50">
          {t('admin.audit.count', { count: rows.length })}
        </span>
        <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-white">
          {t('admin.audit.recent', { count: recentCount })}
        </span>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <div ref={filtersRef} className="relative flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
                {t('admin.audit.searchAria')}
              </label>
              <Input
                aria-label={t('admin.audit.searchAria')}
                icon={Search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('admin.audit.searchPlaceholder')}
                className="w-full !py-4 rounded-2xl"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Button
              variant="secondary"
              size="lg"
              className="whitespace-nowrap shrink-0 rounded-2xl"
              onClick={() => {
                const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `audit_${new Date().toISOString()}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={rows.length === 0}
            >
              {t('admin.audit.export')}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="whitespace-nowrap shrink-0 rounded-2xl"
              onClick={() => {
                const header = ['id','action','targetType','targetId','actorId','actorRole','createdAt'].join(',');
                const lines = rows.map((e) => [
                  e.id,
                  e.action,
                  e.targetType,
                  e.targetId,
                  e.actorId,
                  e.actorRole,
                  e.createdAt,
                ].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','));
                const blob = new Blob([`${header}\n${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `audit_${new Date().toISOString()}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={rows.length === 0}
            >
              {t('admin.audit.exportCsv')}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="whitespace-nowrap shrink-0 rounded-2xl"
              onClick={() => setShowFilters((prev) => !prev)}
            >
              {t('admin.audit.filtersButton')}
            </Button>
            </div>
          </div>
          <div className="max-w-xs">
            <SelectField
              label={t('admin.audit.filters.sort')}
              options={[t('admin.audit.filters.sortNewest'), t('admin.audit.filters.sortOldest')]}
              value={sortDir === 'newest' ? t('admin.audit.filters.sortNewest') : t('admin.audit.filters.sortOldest')}
              onChange={(v) => setSortDir(v === t('admin.audit.filters.sortOldest') ? 'oldest' : 'newest')}
            />
          </div>
          {showFilters && (
            <div className="absolute left-0 right-0 top-full mt-3 z-20 rounded-[2rem] border border-stone-200 bg-white shadow-xl p-5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
                  {t('admin.audit.filtersTitle')}
                </div>
                <button
                  type="button"
                  className="text-xs font-semibold text-stone-500 hover:text-stone-900"
                  onClick={() => setShowFilters(false)}
                >
                  {t('admin.audit.filtersClose')}
                </button>
              </div>

              <div className="mt-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                  {t('admin.audit.savedFilters.title')}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreset('moderation');
                      setTargetFilter('ALL');
                      setRoleFilter('ALL');
                      setActionFilter('MODERATION_REPORT_RESOLVED');
                      setQ('');
                      setSortDir('newest');
                      setVisibleCount(20);
                    }}
                    className="text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  >
                    {t('admin.audit.savedFilters.moderation')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset('users');
                      setTargetFilter('USER');
                      setRoleFilter('ALL');
                      setActionFilter('USER_ROLE_UPDATED');
                      setQ('');
                      setSortDir('newest');
                      setVisibleCount(20);
                    }}
                    className="text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  >
                    {t('admin.audit.savedFilters.userRoles')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset('org');
                      setTargetFilter('ORG_VERIFICATION');
                      setRoleFilter('ALL');
                      setActionFilter('ORG_VERIFICATION_APPROVED');
                      setQ('');
                      setSortDir('newest');
                      setVisibleCount(20);
                    }}
                    className="text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  >
                    {t('admin.audit.savedFilters.verification')}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {(['all', 'users', 'moderation', 'org', 'system'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPreset(key);
                      setVisibleCount(20);
                    }}
                    className={`w-full h-9 flex items-center justify-center text-[10px] font-bold uppercase tracking-widest px-3 rounded-full border transition-colors whitespace-nowrap ${
                      preset === key ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {key === 'all'
                      ? t('admin.audit.presets.all')
                      : key === 'users'
                        ? t('admin.audit.presets.users')
                        : key === 'moderation'
                          ? t('admin.audit.presets.moderation')
                          : key === 'org'
                            ? t('admin.audit.presets.org')
                            : t('admin.audit.presets.system')}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setGroupByDate((prev) => !prev)}
                  className={`w-full h-9 flex items-center justify-center text-[10px] font-bold uppercase tracking-widest px-3 rounded-full border transition-colors whitespace-nowrap ${
                    groupByDate ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {groupByDate ? t('admin.audit.grouped') : t('admin.audit.groupByDate')}
                </button>
                <button
                  type="button"
                  onClick={() => setGroupByTarget((prev) => !prev)}
                  className={`w-full h-9 flex items-center justify-center text-[10px] font-bold uppercase tracking-widest px-3 rounded-full border transition-colors whitespace-nowrap ${
                    groupByTarget ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {groupByTarget ? t('admin.audit.groupedTarget') : t('admin.audit.groupByTarget')}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <SelectField
                  label={t('admin.audit.filters.target')}
                  options={[t('admin.audit.filters.allTargets'), ...targetTypes.map((x) => targetLabel(x))]}
                  value={targetFilter === 'ALL' ? t('admin.audit.filters.allTargets') : targetLabel(targetFilter)}
                  onChange={(v) => {
                    const found = targetTypes.find((x) => targetLabel(x) === v);
                    setTargetFilter(found ?? 'ALL');
                  }}
                />
                <SelectField
                  label={t('admin.audit.filters.actorRole')}
                  options={[t('admin.audit.filters.allRoles'), roleLabel(UserRole.ADMIN), roleLabel(UserRole.MODERATOR), roleLabel(UserRole.ORGANIZER), roleLabel(UserRole.VOLUNTEER)]}
                  value={
                    roleFilter === 'ALL'
                      ? t('admin.audit.filters.allRoles')
                      : roleFilter === UserRole.ADMIN
                        ? roleLabel(UserRole.ADMIN)
                        : roleFilter === UserRole.MODERATOR
                          ? roleLabel(UserRole.MODERATOR)
                          : roleFilter === UserRole.ORGANIZER
                            ? roleLabel(UserRole.ORGANIZER)
                            : roleLabel(UserRole.VOLUNTEER)
                  }
                  onChange={(v) => {
                    const next =
                      v === roleLabel(UserRole.ADMIN)
                        ? UserRole.ADMIN
                        : v === roleLabel(UserRole.MODERATOR)
                          ? UserRole.MODERATOR
                          : v === roleLabel(UserRole.ORGANIZER)
                            ? UserRole.ORGANIZER
                            : v === roleLabel(UserRole.VOLUNTEER)
                              ? UserRole.VOLUNTEER
                              : 'ALL';
                    setRoleFilter(next);
                  }}
                />
                <SelectField
                  label={t('admin.audit.filters.action')}
                  options={actionOptions}
                  value={actionFilter === 'ALL' ? t('admin.audit.filters.allActions') : actionFilter}
                  onChange={(v) => setActionFilter(v === t('admin.audit.filters.allActions') ? 'ALL' : v)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-4">
        <div className="space-y-6">
          {(groupedByTarget ?? groupedRows).map((group) => (
            <div key={group.key} className="space-y-3">
              {group.label && (
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{group.label}</div>
              )}
              {groupByTarget && 'sections' in group ? (
                group.sections.map((section) => (
                  <div key={section.key} className="space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">{section.label}</div>
                    {section.items.map((e) => {
                      const critical = /DELETE|SUSPEND|BLOCK|HIDE|REJECT/.test(e.action);
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedId(e.id)}
                          className={`w-full text-left border rounded-[1.5rem] p-5 transition-colors ${
                            selectedId === e.id ? 'border-stone-900 bg-stone-50' : 'border-stone-200 hover:border-stone-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{e.action}</div>
                                {critical && (
                                  <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border border-red-100 bg-red-50 text-red-700">
                                    {t('admin.audit.critical')}
                                  </span>
                                )}
                              </div>
                              <div className="mt-2 text-sm text-stone-700">
                                <span className="font-semibold">{targetLabel(e.targetType)}</span> · <span className="font-mono">{e.targetId}</span>
                              </div>
                              <div className="mt-2 text-xs text-stone-500">
                                {t('admin.audit.actor')}: <span className="font-mono">{e.actorId}</span> ({e.actorRole})
                              </div>
                              {e.details && Object.keys(e.details).length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {Object.entries(e.details).map(([key, value]) => (
                                    <span key={key} className="text-[10px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                                      {key}: {String(value)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="text-xs text-stone-400 tabular-nums shrink-0">{new Date(e.createdAt).toLocaleString()}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))
              ) : (
                group.items.map((e) => {
                  const critical = /DELETE|SUSPEND|BLOCK|HIDE|REJECT/.test(e.action);
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setSelectedId(e.id)}
                      className={`w-full text-left border rounded-[1.5rem] p-5 transition-colors ${
                        selectedId === e.id ? 'border-stone-900 bg-stone-50' : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{e.action}</div>
                            {critical && (
                              <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border border-red-100 bg-red-50 text-red-700">
                                {t('admin.audit.critical')}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 text-sm text-stone-700">
                            <span className="font-semibold">{targetLabel(e.targetType)}</span> · <span className="font-mono">{e.targetId}</span>
                          </div>
                          <div className="mt-2 text-xs text-stone-500">
                            {t('admin.audit.actor')}: <span className="font-mono">{e.actorId}</span> ({e.actorRole})
                          </div>
                          {e.details && Object.keys(e.details).length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {Object.entries(e.details).map(([key, value]) => (
                                <span key={key} className="text-[10px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                                  {key}: {String(value)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-xs text-stone-400 tabular-nums shrink-0">{new Date(e.createdAt).toLocaleString()}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ))}
          {rows.length === 0 && (
            <EmptyState
              icon={FileText}
              title={t('admin.audit.empty')}
              description={t('admin.audit.emptyHint')}
              className="bg-stone-50/50"
            />
          )}
          {rows.length > visibleRows.length && (
            <div className="pt-2 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + 20)}
              >
                {t('admin.audit.loadMore')}
              </Button>
            </div>
          )}
        </div>
        <aside className={`hidden xl:block ${groupByDate || groupByTarget ? 'pt-6' : ''}`}>
          <div className="sticky top-28 rounded-[2rem] border border-stone-200 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
              {t('admin.audit.detailsTitle')}
            </div>
            {selectedEvent ? (
              <div className="mt-4 space-y-3">
                <div className="text-sm font-semibold text-stone-900">{selectedEvent.action}</div>
                <div className="text-xs text-stone-500">
                  {t('admin.audit.actor')}: <span className="font-mono">{selectedEvent.actorId}</span> ({selectedEvent.actorRole})
                </div>
                <div className="text-xs text-stone-500">
                  {t('admin.audit.target')}: <span className="font-mono">{selectedEvent.targetId}</span>
                </div>
                <div className="text-xs text-stone-400 tabular-nums">{new Date(selectedEvent.createdAt).toLocaleString()}</div>
                {selectedEvent.details && Object.keys(selectedEvent.details).length > 0 && (
                  <div className="pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                      {t('admin.audit.detailsMeta')}
                    </div>
                    <div className="mt-2 space-y-2">
                      {Object.entries(selectedEvent.details).map(([key, value]) => (
                        <div key={key} className="flex items-center justify-between gap-2 text-xs text-stone-600">
                          <span className="font-semibold">{key}</span>
                          <span className="font-mono truncate">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 text-sm text-stone-500">{t('admin.audit.detailsEmpty')}</div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export const AdminAnalyticsPage: React.FC = () => {
  const { t } = useTranslation();
  const { users, opportunities, applications, conversations, moderationReports, orgVerifications } = useAppStore();
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [presentationMode, setPresentationMode] = useState(false);

  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : 90;


  const activeUsers = useMemo(
    () => users.filter((u) => (u.status ?? UserStatus.ACTIVE) === UserStatus.ACTIVE).length,
    [users]
  );
  const organizers = useMemo(() => users.filter((u) => u.role === UserRole.ORGANIZER).length, [users]);
  const volunteers = useMemo(() => users.filter((u) => u.role === UserRole.VOLUNTEER).length, [users]);
  const moderators = useMemo(() => users.filter((u) => u.role === UserRole.MODERATOR).length, [users]);

  const liveOpps = useMemo(
    () => opportunities.filter((o) => !o.isHidden && !o.isArchived && !o.isClosed).length,
    [opportunities]
  );
  const hiddenOpps = useMemo(() => opportunities.filter((o) => o.isHidden).length, [opportunities]);
  const closedOpps = useMemo(() => opportunities.filter((o) => o.isClosed || o.isArchived).length, [opportunities]);
  const fillRate = useMemo(() => {
    if (opportunities.length === 0) return 0;
    const total = opportunities.reduce((acc, o) => acc + o.spotsTotal, 0);
    const filled = opportunities.reduce((acc, o) => acc + o.spotsFilled, 0);
    return total === 0 ? 0 : Math.round((filled / total) * 100);
  }, [opportunities]);

  const appsPending = useMemo(() => applications.filter((a) => a.status === ApplicationStatus.PENDING).length, [applications]);
  const appsApproved = useMemo(() => applications.filter((a) => a.status === ApplicationStatus.APPROVED).length, [applications]);
  const appsRejected = useMemo(() => applications.filter((a) => a.status === ApplicationStatus.REJECTED).length, [applications]);
  const appsCompleted = useMemo(() => applications.filter((a) => a.status === ApplicationStatus.COMPLETED).length, [applications]);
  const appsProcessed = useMemo(
    () => appsApproved + appsRejected + appsCompleted,
    [appsApproved, appsRejected, appsCompleted]
  );

  const reportsOpen = useMemo(() => moderationReports.filter((r) => r.status === ModerationReportStatus.OPEN).length, [moderationReports]);
  const reportsReview = useMemo(() => moderationReports.filter((r) => r.status === ModerationReportStatus.IN_REVIEW).length, [moderationReports]);
  const verificationsReview = useMemo(
    () => orgVerifications.filter((v) => v.status === OrgVerificationStatus.IN_REVIEW).length,
    [orgVerifications]
  );

  const inRange = (date?: string) => {
    if (!date) return false;
    const ts = new Date(date).getTime();
    return !Number.isNaN(ts) && ts >= Date.now() - rangeDays * 24 * 60 * 60 * 1000;
  };

  const newAppsInRange = useMemo(
    () => applications.filter((a) => inRange(a.appliedDate || a.createdAt)).length,
    [applications, rangeDays]
  );
  const newOppsInRange = useMemo(
    () => opportunities.filter((o) => inRange(o.createdAt || o.updatedAt)).length,
    [opportunities, rangeDays]
  );
  const newReportsInRange = useMemo(
    () => moderationReports.filter((r) => inRange(r.createdAt)).length,
    [moderationReports, rangeDays]
  );
  const newVerificationsInRange = useMemo(
    () => orgVerifications.filter((v) => inRange(v.submittedAt)).length,
    [orgVerifications, rangeDays]
  );

  // Trends removed per request.

  const typeCounts = useMemo(() => {
    const map = new Map<string, number>();
    opportunities.forEach((o) => map.set(getCategoryLabel(o.type), (map.get(getCategoryLabel(o.type)) ?? 0) + 1));
    return Array.from(map.entries());
  }, [opportunities]);

  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    opportunities.forEach((o) => map.set(getCategoryLabel(o.category), (map.get(getCategoryLabel(o.category)) ?? 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [opportunities]);

  const reportTypes = useMemo(() => {
    const map = new Map<string, number>();
    moderationReports.forEach((r) => {
      const label = moderationReportTargetLabel(r.targetType);
      map.set(label, (map.get(label) ?? 0) + 1);
    });
    return Array.from(map.entries());
  }, [moderationReports]);

  const topInitiatives = useMemo(() => {
    const counts = new Map<string, number>();
    applications.forEach((a) => counts.set(a.opportunityId, (counts.get(a.opportunityId) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        count,
        title: opportunities.find((o) => o.id === id)?.title ?? id,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [applications, opportunities]);

  const processingRate = useMemo(() => {
    if (applications.length === 0) return 0;
    return Math.round((appsProcessed / applications.length) * 100);
  }, [appsProcessed, applications.length]);

  const avgAppsPerDay = useMemo(() => {
    return Math.round((newAppsInRange / rangeDays) * 10) / 10;
  }, [newAppsInRange, rangeDays]);


  const kpiTargets = useMemo(
    () => [
      {
        key: 'activeUsers',
        label: t('admin.analytics.kpi.activeUsers'),
        value: activeUsers,
        target: Math.max(50, Math.ceil(users.length * 0.7)),
        unit: '',
      },
      {
        key: 'fillRate',
        label: t('admin.analytics.kpi.fillRate'),
        value: fillRate,
        target: 70,
        unit: '%',
      },
      {
        key: 'pending',
        label: t('admin.analytics.kpi.pending'),
        value: appsPending,
        target: Math.max(5, Math.ceil(applications.length * 0.2)),
        unit: '',
        inverse: true,
      },
    ],
    [t, activeUsers, users.length, fillRate, appsPending, applications.length]
  );

  const anomalies = useMemo(() => {
    const items: string[] = [];
    if (reportsOpen > 3) items.push(t('admin.analytics.anomalies.reportsOpen', { count: reportsOpen }));
    if (fillRate < 40) items.push(t('admin.analytics.anomalies.lowFill'));
    if (appsPending > appsApproved + 3) items.push(t('admin.analytics.anomalies.pendingSpike', { count: appsPending }));
    if (hiddenOpps > 0) items.push(t('admin.analytics.anomalies.hiddenOpps', { count: hiddenOpps }));
    return items;
  }, [t, reportsOpen, fillRate, appsPending, appsApproved, hiddenOpps]);

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <div className="text-2xl font-serif text-stone-900">{t('admin.analytics.title')}</div>
          <div className="mt-2 text-stone-600">{t('admin.analytics.subtitle')}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['7d', '30d', '90d'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                range === key ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {key.toUpperCase()}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPresentationMode((prev) => !prev)}
            className={`text-[11px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
              presentationMode ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            {presentationMode ? t('admin.analytics.presentationOn') : t('admin.analytics.presentationOff')}
          </button>
          <Button
            variant="secondary"
            onClick={() => {
              const payload = {
                generatedAt: new Date().toISOString(),
                range,
                metrics: {
                  users: users.length,
                  activeUsers,
                  organizers,
                  volunteers,
                  moderators,
                  opportunities: opportunities.length,
                  liveOpps,
                  hiddenOpps,
                  applications: applications.length,
                  appsPending,
                  appsApproved,
                  appsRejected,
                  appsCompleted,
                  conversations: conversations.length,
                  reports: moderationReports.length,
                  verifications: orgVerifications.length,
                },
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `analytics_${new Date().toISOString()}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            {t('admin.analytics.export')}
          </Button>
        </div>
      </div>

      <div className={`mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 ${presentationMode ? 'gap-6' : ''}`}>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-gradient-to-br from-stone-50 to-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.cards.users')}</div>
          <div className={`mt-3 font-serif text-stone-900 tabular-nums ${presentationMode ? 'text-4xl' : 'text-3xl'}`}>{users.length}</div>
          <div className="mt-2 text-xs text-stone-500">{t('admin.analytics.cards.active')}: {activeUsers}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.cards.opportunitiesPeriod')}</div>
          <div className={`mt-3 font-serif text-stone-900 tabular-nums ${presentationMode ? 'text-4xl' : 'text-3xl'}`}>{newOppsInRange}</div>
          <div className="mt-2 text-xs text-stone-500">{t('admin.analytics.cards.live')}: {liveOpps}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.cards.applications')}</div>
          <div className={`mt-3 font-serif text-stone-900 tabular-nums ${presentationMode ? 'text-4xl' : 'text-3xl'}`}>{applications.length}</div>
          <div className="mt-2 text-xs text-stone-500">{t('admin.analytics.cards.pending')}: {appsPending}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.cards.health')}</div>
          <div className={`mt-3 font-serif text-stone-900 tabular-nums ${presentationMode ? 'text-4xl' : 'text-3xl'}`}>{fillRate}%</div>
          <div className="mt-2 text-xs text-stone-500">{t('admin.analytics.cards.fillRate')}</div>
        </div>
      </div>

      <div className="mt-6">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.ops.title')}</div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.ops.reportsOpen')}</span>
              <span className="font-semibold tabular-nums shrink-0">{reportsOpen}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.ops.reportsReview')}</span>
              <span className="font-semibold tabular-nums shrink-0">{reportsReview}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.ops.verifications')}</span>
              <span className="font-semibold tabular-nums shrink-0">{verificationsReview}</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-stone-100">
            <div className="text-xs text-stone-500">{t('admin.analytics.ops.suggestion')}</div>
          </div>
        </div>
      </div>

      {!presentationMode && (
        <div className="mt-6 grid grid-cols-1 xl:grid-cols-4 gap-4">
          <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.breakdown.users')}</div>
            <div className="mt-4 space-y-2">
              {[
                { label: t('roles.organizer'), value: organizers },
                { label: t('roles.volunteer'), value: volunteers },
                { label: t('roles.moderator'), value: moderators },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                  <span>{row.label}</span>
                  <span className="font-semibold tabular-nums shrink-0">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.breakdown.opportunities')}</div>
            <div className="mt-4 space-y-2">
              {typeCounts.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                  <span>{label}</span>
                  <span className="font-semibold tabular-nums shrink-0">{value}</span>
                </div>
              ))}
              <div className="pt-2 text-xs text-stone-400">{t('admin.analytics.breakdown.closed', { count: closedOpps, hidden: hiddenOpps })}</div>
            </div>
          </div>
          <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.breakdown.reports')}</div>
            <div className="mt-4 space-y-2">
              {reportTypes.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                  <span>{label}</span>
                  <span className="font-semibold tabular-nums shrink-0">{value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[2rem] border border-stone-200 p-5 bg-white min-w-0 overflow-hidden">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.breakdown.categories')}</div>
            {topCategories.length === 0 ? (
              <div className="mt-4 text-sm text-stone-500">{t('admin.analytics.breakdown.noCategories')}</div>
            ) : (
              <div className="mt-4 space-y-3">
                {topCategories.map(([label, value]) => (
                  <div key={label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                      <span className="truncate min-w-0">{label}</span>
                      <span className="font-semibold tabular-nums shrink-0">{value}</span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-stone-100 overflow-hidden min-w-0">
                      <div
                        className="h-1.5 rounded-full bg-stone-900 max-w-full"
                        style={{ width: `${Math.min(100, Math.max(10, Math.round((value / Math.max(1, topCategories[0]?.[1] ?? 1)) * 100)))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white min-w-0 overflow-hidden">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.funnel.title')}</div>
          <div className="mt-4 space-y-3">
            {[
              { label: t('admin.analytics.funnel.opps'), value: opportunities.length },
              { label: t('admin.analytics.funnel.apps'), value: applications.length },
              { label: t('admin.analytics.funnel.approved'), value: appsApproved },
              { label: t('admin.analytics.funnel.completed'), value: appsCompleted },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                  <span>{row.label}</span>
                  <span className="font-semibold tabular-nums shrink-0">{row.value}</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-stone-100 overflow-hidden min-w-0">
                  <div
                    className="h-2 rounded-full bg-stone-900 max-w-full"
                    style={{ width: `${Math.min(100, Math.max(5, Math.round((row.value / Math.max(1, opportunities.length)) * 100)))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white min-w-0 overflow-hidden">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.kpi.title')}</div>
          <div className="mt-4 space-y-4">
            {kpiTargets.map((kpi) => {
              const pct = Math.min(100, Math.round((kpi.value / Math.max(1, kpi.target)) * 100));
              const display = kpi.inverse ? Math.max(0, 100 - pct) : pct;
              return (
                <div key={kpi.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
                    <span>{kpi.label}</span>
                    <span className="font-semibold tabular-nums shrink-0">
                      {kpi.value}{kpi.unit} / {kpi.target}{kpi.unit}
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-stone-100 overflow-hidden min-w-0">
                    <div
                      className="h-2 rounded-full bg-stone-900 max-w-full"
                      style={{ width: `${Math.min(100, display)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.summary.title', { days: rangeDays })}</div>
          <div className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.summary.apps')}</span>
              <span className="font-semibold tabular-nums shrink-0">+{newAppsInRange}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.summary.opps')}</span>
              <span className="font-semibold tabular-nums shrink-0">+{newOppsInRange}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.summary.reports')}</span>
              <span className="font-semibold tabular-nums shrink-0">+{newReportsInRange}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.summary.verifications')}</span>
              <span className="font-semibold tabular-nums shrink-0">+{newVerificationsInRange}</span>
            </div>
          </div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.top.title')}</div>
          {topInitiatives.length === 0 ? (
            <div className="mt-4 text-sm text-stone-500">{t('admin.analytics.top.empty')}</div>
          ) : (
            <div className="mt-4 space-y-3">
              {topInitiatives.map((item) => (
                <div key={item.id} className="flex items-baseline justify-between gap-4 text-sm text-stone-700 leading-tight">
                  <span className="truncate min-w-0">{item.title}</span>
                  <span className="font-semibold tabular-nums shrink-0">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.speed.title')}</div>
          <div className="mt-4 space-y-3">
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.speed.processedRate')}</span>
              <span className="font-semibold tabular-nums shrink-0">{processingRate}%</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.speed.pending')}</span>
              <span className="font-semibold tabular-nums shrink-0">{appsPending}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-stone-700 leading-tight">
              <span>{t('admin.analytics.speed.avgApps')}</span>
              <span className="font-semibold tabular-nums shrink-0">{avgAppsPerDay}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-stone-50/60">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.recommendations.title')}</div>
          <ul className="mt-4 space-y-3 text-sm text-stone-700">
            <li>{t('admin.analytics.recommendations.one')}</li>
            <li>{t('admin.analytics.recommendations.two')}</li>
            <li>{t('admin.analytics.recommendations.three')}</li>
          </ul>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.analytics.anomalies.title')}</div>
          {anomalies.length === 0 ? (
            <div className="mt-4 text-sm text-stone-500">{t('admin.analytics.anomalies.empty')}</div>
          ) : (
            <ul className="mt-4 space-y-3 text-sm text-stone-700">
              {anomalies.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const ESG_COMPANIES_ENABLED = (import.meta.env.VITE_FEATURE_ESG ?? '').toLowerCase() === 'true';

type CompanyOption = { id: string; name: string; slug: string };

export const AdminExportPage: React.FC = () => {
  const { t } = useTranslation();
  const [from, setFrom] = useState(() => new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState<'applications' | 'hours' | null>(null);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [companyId, setCompanyId] = useState<string>('');

  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

  useEffect(() => {
    if (!ESG_COMPANIES_ENABLED || !baseUrl) return;
    const abort = new AbortController();
    fetch(`${baseUrl}/admin/companies`, { credentials: 'include', signal: abort.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CompanyOption[] | null) => {
        if (Array.isArray(data)) setCompanies(data);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [baseUrl]);

  const download = async (type: 'applications' | 'hours') => {
    if (!baseUrl) {
      toast.error(t('admin.export.needApi'));
      return;
    }
    setLoading(type);
    try {
      const params = new URLSearchParams({ from, to });
      if (companyId) params.set('companyId', companyId);
      const url = `${baseUrl}/admin/export/${type}?${params.toString()}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error((err as { message?: string }).message || t('errors.unknown'));
        return;
      }
      const blob = await res.blob();
      const name = type === 'applications' ? `applications-${from}-${to}.csv` : `hours-${from}-${to}.csv`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(t('admin.export.downloaded'));
    } catch {
      toast.error(t('errors.network'));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="text-2xl font-serif text-stone-900">{t('admin.export.title')}</div>
      <p className="mt-2 text-stone-600">{t('admin.export.subtitle')}</p>
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
        <TextField
          label={t('admin.export.from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t('admin.export.to')}
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      {ESG_COMPANIES_ENABLED && companies.length > 0 && (
        <div className="mt-4 max-w-md">
          <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
            {t('admin.export.company')}
          </label>
          <select
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-stone-900 focus:border-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900/20"
          >
            <option value="">{t('admin.export.allCompanies')}</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          variant="primary"
          disabled={!!loading}
          onClick={() => download('applications')}
        >
          {loading === 'applications' ? t('common.loading') : t('admin.export.downloadApplications')}
        </Button>
        <Button
          variant="secondary"
          disabled={!!loading}
          onClick={() => download('hours')}
        >
          {loading === 'hours' ? t('common.loading') : t('admin.export.downloadHours')}
        </Button>
      </div>
    </div>
  );
};


export { RealtimeAnalyticsPage as AdminRealtimeAnalyticsPage } from '../../src/pages/admin/RealtimeAnalyticsPage';

/* eslint-disable react-hooks/rules-of-hooks, react-hooks/exhaustive-deps, @typescript-eslint/no-explicit-any -- see LINT-WARNINGS.md */
import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Flag, ShieldAlert, Search, CheckCircle2, XCircle, Eye, MessageSquareWarning, ArrowLeft, Clock, AlertCircle, ChevronDown, UserPlus, History, Download, BarChart3, Keyboard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, Input, TextAreaField, toast } from './ui';
import { useAppStore } from '../store';
import { ModerationReportStatus, ModerationTargetType, UserRole } from '../types';
import type { User } from '../types';
import { getApiErrorMessage } from '../utils/apiError';
import { cn } from '../utils/cn';
import { fetchAdminUsers, getApiClient } from '../api/client';

function hoursAgo(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60);
}

const moderationTargetLabel = (targetType: ModerationTargetType | string) => {
  if (targetType === ModerationTargetType.OPPORTUNITY) return 'инициатива';
  if (targetType === ModerationTargetType.USER) return 'пользователь';
  if (targetType === ModerationTargetType.MESSAGE) return 'сообщение';
  return String(targetType).toLocaleLowerCase('ru-RU');
};

const moderationStatusLabel = (status: ModerationReportStatus | string) => {
  if (status === ModerationReportStatus.OPEN) return 'открыто';
  if (status === ModerationReportStatus.IN_REVIEW) return 'в проверке';
  if (status === ModerationReportStatus.RESOLVED) return 'решено';
  if (status === ModerationReportStatus.REJECTED) return 'отклонено';
  return String(status).toLocaleLowerCase('ru-RU');
};

const moderationAssigneeName = (name?: string | null) => {
  if (!name) return '';
  if (name === 'Test Admin') return 'Админ платформы';
  if (name === 'Test Moderator') return 'Модератор платформы';
  return name;
};

const isLegacyMockAssignee = (user: User) => user.id === 'u_admin' || user.id === 'u_moderator';

export const ModerationPanel: React.FC<{ embedded?: boolean }> = ({ embedded }) => {
  const { t } = useTranslation();
  const { currentUser, moderationReports, listModerationReports, setModerationStatus, setUserStatus, setOpportunityVisibility, assignModerationReport, platformSettings, users, opportunities } = useAppStore();
  const modSettings = platformSettings?.moderationSettings;
  const SLA_HOURS = modSettings?.slaHours ?? 24;
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'open' | 'review' | 'done'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');
  const [reasonFilter, setReasonFilter] = useState<string>('ALL');
  const [sortDir, setSortDir] = useState<'newest' | 'oldest' | 'priority'>('priority');
  const [resolveReasonKey, setResolveReasonKey] = useState<string>('');
  const [rejectReasonKey, setRejectReasonKey] = useState<string>('');
  const [targetOpen, setTargetOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [groupDuplicates, setGroupDuplicates] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'resolve' | 'reject' | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickNotesOpen, setQuickNotesOpen] = useState(false);
  const [adminAssignees, setAdminAssignees] = useState<User[]>([]);
  const filtersRef = useRef<HTMLDivElement>(null);
  const assignRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const shortcutsRef = useRef<HTMLDivElement>(null);
  const quickNotesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (quickNotesRef.current && !quickNotesRef.current.contains(e.target as Node)) setQuickNotesOpen(false);
      if (filtersRef.current && !filtersRef.current.contains(e.target as Node)) {
        setTargetOpen(false);
        setReasonOpen(false);
        setSortOpen(false);
      }
      if (assignRef.current && !assignRef.current.contains(e.target as Node)) setAssignOpen(false);
      if (detailsRef.current && !detailsRef.current.contains(e.target as Node)) {
        setResolveOpen(false);
        setRejectOpen(false);
      }
      if (shortcutsRef.current && !shortcutsRef.current.contains(e.target as Node)) setShortcutsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (currentUser && [UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) {
      void listModerationReports();
    }
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    let cancelled = false;
    const loadAdminAssignees = async () => {
      if (!currentUser || currentUser.role !== UserRole.ADMIN || getApiClient().mode !== 'http') {
        setAdminAssignees([]);
        return;
      }
      const [admins, moderators] = await Promise.all([
        fetchAdminUsers({ role: UserRole.ADMIN }),
        fetchAdminUsers({ role: UserRole.MODERATOR }),
      ]);
      if (!cancelled) setAdminAssignees([...admins, ...moderators]);
    };
    void loadAdminAssignees();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.role]);

  if (!currentUser) return null;
  if (![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) {
    return (
      <div className="max-w-3xl">
        <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
        <p className="mt-3 text-stone-600">{t('moderationFlow.accessDeniedDesc')}</p>
      </div>
    );
  }

  const counts = useMemo(() => {
    const total = moderationReports.length;
    const open = moderationReports.filter((r) => r.status === ModerationReportStatus.OPEN).length;
    const review = moderationReports.filter((r) => r.status === ModerationReportStatus.IN_REVIEW).length;
    const done = moderationReports.filter((r) => r.status === ModerationReportStatus.RESOLVED || r.status === ModerationReportStatus.REJECTED).length;
    const user = moderationReports.filter((r) => r.targetType === ModerationTargetType.USER).length;
    const opp = moderationReports.filter((r) => r.targetType === ModerationTargetType.OPPORTUNITY).length;
    const msg = moderationReports.filter((r) => r.targetType === ModerationTargetType.MESSAGE).length;
    const overdue = moderationReports.filter((r) => {
      if (r.status !== ModerationReportStatus.OPEN && r.status !== ModerationReportStatus.IN_REVIEW) return false;
      return hoursAgo(r.createdAt) >= SLA_HOURS;
    }).length;
    return { total, open, review, done, user, opp, msg, overdue };
  }, [moderationReports]);

  const uniqueReasons = useMemo(() => {
    const set = new Set(moderationReports.map((r) => r.reason));
    return Array.from(set).sort();
  }, [moderationReports]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    let list = moderationReports
      .filter((r) => {
        if (tab === 'open') return r.status === ModerationReportStatus.OPEN;
        if (tab === 'review') return r.status === ModerationReportStatus.IN_REVIEW;
        return r.status === ModerationReportStatus.RESOLVED || r.status === ModerationReportStatus.REJECTED;
      })
      .filter((r) => {
        if (targetFilter === 'ALL') return true;
        return r.targetType === targetFilter;
      })
      .filter((r) => {
        if (reasonFilter === 'ALL') return true;
        return r.reason === reasonFilter;
      })
      .filter((r) => {
        if (!query) return true;
        const hay = `${r.targetLabel} ${r.reason} ${r.details ?? ''} ${r.targetType}`.toLowerCase();
        return hay.includes(query);
      });
    const byTime = (a: typeof list[0], b: typeof list[0]) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    const isOverdue = (r: typeof list[0]) => (r.status === ModerationReportStatus.OPEN || r.status === ModerationReportStatus.IN_REVIEW) && hoursAgo(r.createdAt) >= SLA_HOURS;
    if (sortDir === 'priority') {
      list = [...list].sort((a, b) => {
        const aOver = isOverdue(a);
        const bOver = isOverdue(b);
        if (aOver && !bOver) return -1;
        if (!aOver && bOver) return 1;
        return byTime(a, b);
      });
    } else {
      list = [...list].sort((a, b) => (sortDir === 'newest' ? -1 : 1) * byTime(a, b));
    }
    return list;
  }, [moderationReports, q, tab, targetFilter, reasonFilter, sortDir, SLA_HOURS]);

  const groupedByTarget = useMemo(() => {
    if (!groupDuplicates) return null;
    const map = new Map<string, typeof filtered>();
    filtered.forEach((r) => {
      const key = `${r.targetType}:${r.targetId}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    return Array.from(map.entries()).map(([key, items]) => ({ key, items, primary: items[0] }));
  }, [filtered, groupDuplicates]);

  const displayList = groupDuplicates && groupedByTarget ? groupedByTarget.map((g) => g.primary) : filtered;

  const exportQueue = useCallback((format: 'json' | 'csv') => {
    const list = filtered;
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moderation_queue_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = ['id','status','targetType','targetId','targetLabel','reason','createdAt','updatedAt'].join(',');
      const lines = list.map((r) => [r.id, r.status, r.targetType, r.targetId, r.targetLabel, r.reason, r.createdAt, r.updatedAt].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','));
      const blob = new Blob([`${header}\n${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moderation_queue_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }, [filtered]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!selectedId || document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.key === 'j' && !e.shiftKey) {
        e.preventDefault();
        const idx = displayList.findIndex((r) => r.id === selectedId);
        if (idx < displayList.length - 1) setSelectedId(displayList[idx + 1].id);
      } else if (e.key === 'k' && !e.shiftKey) {
        e.preventDefault();
        const idx = displayList.findIndex((r) => r.id === selectedId);
        if (idx > 0) setSelectedId(displayList[idx - 1].id);
      } else if (e.key === 'r' && !e.ctrlKey && !e.metaKey) {
        const sel = moderationReports.find((r) => r.id === selectedId);
        if (sel && (sel.status === ModerationReportStatus.OPEN || sel.status === ModerationReportStatus.IN_REVIEW)) {
          e.preventDefault();
          setConfirmAction('resolve');
        }
      } else if (e.key === 'x' && !e.ctrlKey && !e.metaKey) {
        const sel = moderationReports.find((r) => r.id === selectedId);
        if (sel && (sel.status === ModerationReportStatus.OPEN || sel.status === ModerationReportStatus.IN_REVIEW)) {
          e.preventDefault();
          setConfirmAction('reject');
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedId, displayList, moderationReports]);

  const selected = useMemo(() => moderationReports.find((r) => r.id === selectedId) ?? null, [moderationReports, selectedId]);

  const selectedUser = useMemo(() => {
    if (!selected || selected.targetType !== ModerationTargetType.USER) return null;
    return users.find((u) => u.id === selected.targetId) ?? null;
  }, [selected, users]);

  const selectedOpp = useMemo(() => {
    if (!selected || selected.targetType !== ModerationTargetType.OPPORTUNITY) return null;
    return opportunities.find((o) => o.id === selected.targetId) ?? null;
  }, [selected, opportunities]);
  const assigneeCandidates = useMemo(() => {
    const isHttpMode = getApiClient().mode === 'http';
    const byId = new Map<string, User>();
    const add = (user?: User | null) => {
      if (!user) return;
      if (![UserRole.ADMIN, UserRole.MODERATOR].includes(user.role)) return;
      if (isHttpMode && isLegacyMockAssignee(user)) return;
      byId.set(user.id, user);
    };
    adminAssignees.forEach(add);
    users.forEach(add);
    add(currentUser);
    return Array.from(byId.values()).sort((a, b) => {
      if (a.id === currentUser?.id) return -1;
      if (b.id === currentUser?.id) return 1;
      if (a.role !== b.role) return a.role === UserRole.ADMIN ? -1 : 1;
      return a.name.localeCompare(b.name, 'ru');
    });
  }, [adminAssignees, users, currentUser]);
  const selectedAssigneeName = selected?.assignedToUserId
    ? moderationAssigneeName(assigneeCandidates.find((u) => u.id === selected.assignedToUserId)?.name) || selected.assignedToUserId
    : '';
  const assignReport = async (assignedToUserId?: string) => {
    if (!selected) return;
    const res = await assignModerationReport(selected.id, assignedToUserId);
    setAssignOpen(false);
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error, { UNKNOWN: 'moderationFlow.errors.unknown' }));
      return;
    }
    toast.success(t('common.saved'));
  };
  const reasonLabel = (reason: string) => {
    const normalized = reason.toLocaleLowerCase('ru-RU');
    if (normalized.includes('оскорб')) return 'Оскорбления';
    if (normalized.includes('спам') || normalized.includes('реклам')) return 'Спам / реклама';
    if (normalized.includes('мошен')) return 'Подозрение на мошенничество';
    if (normalized.includes('некоррект')) return 'Некорректный контент';
    return reason;
  };
  const emptyDescription =
    tab === 'review'
      ? t('pages.moderation.emptyDescReview')
      : tab === 'done'
        ? t('pages.moderation.emptyDescDone')
        : t('pages.moderation.emptyDesc');

  return (
    <div>
      {!embedded && (
        <>
          {currentUser.role === UserRole.ADMIN && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
            >
              <ArrowLeft size={16} />
              {t('pages.moderation.backToAdmin')}
            </Link>
          )}
          <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center gap-4 flex-wrap">
                <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
                  {t('pages.moderation.title')}
                </h1>
                <div className="flex items-center gap-4">
                  <Link
                    to="/moderation/my-actions"
                    className="text-sm font-medium text-stone-500 hover:text-stone-900 flex items-center gap-1.5"
                  >
                    <History size={16} />
                    {t('pages.moderationMyActions.title')}
                  </Link>
                  <Link
                    to="/moderation/stats"
                    className="text-sm font-medium text-stone-500 hover:text-stone-900 flex items-center gap-1.5"
                  >
                    <BarChart3 size={16} />
                    {t('pages.moderation.statsLink')}
                  </Link>
                </div>
              </div>
              <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
                {t('pages.moderation.subtitle')}
              </p>
            </div>

            <div className="w-full md:w-[520px]">
              <Input
              aria-label={t('pages.moderation.searchAria')}
              placeholder={t('pages.moderation.searchPlaceholder')}
              icon={Search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            </div>
          </div>
        </>
      )}

      {embedded && (
        <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-4 flex-wrap">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('nav.moderation')}</div>
                <div className="mt-2 text-2xl font-serif text-stone-900">{t('pages.moderation.title')}</div>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/moderation/my-actions"
                  className="text-sm font-medium text-stone-500 hover:text-stone-900 flex items-center gap-1.5"
                >
                  <History size={16} />
                  {t('pages.moderationMyActions.title')}
                </Link>
                {!embedded && (
                  <Link
                    to="/moderation/stats"
                    className="text-sm font-medium text-stone-500 hover:text-stone-900 flex items-center gap-1.5"
                  >
                    <BarChart3 size={16} />
                    {t('pages.moderation.statsLink')}
                  </Link>
                )}
              </div>
            </div>
          </div>
          <div className="w-full md:w-[520px]">
            <Input
              aria-label={t('pages.moderation.searchAria')}
              placeholder={t('pages.moderation.searchPlaceholder')}
              icon={Search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      )}

      {(counts.open > 0 || counts.review > 0 || counts.overdue > 0) && (
        <div className="mb-6 p-6 rounded-[2rem] border border-stone-200 bg-white shadow-sm flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 flex items-center justify-center">
              <Flag size={22} className="text-stone-600" />
            </div>
            <div>
              <div className="text-2xl font-serif text-stone-900 tabular-nums">
                {counts.open + counts.review} {t('pages.moderationDashboard.inQueue')}
              </div>
              <div className="text-sm text-stone-500">{t('pages.moderationDashboard.queueDesc')}</div>
            </div>
          </div>
          {counts.overdue > 0 && (
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-amber-50 border border-amber-100">
              <AlertCircle size={18} className="text-amber-600 shrink-0" />
              <span className="text-sm font-semibold text-amber-800">
                {t('pages.moderation.overdueCount', { count: counts.overdue })}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0">
        <div className="lg:col-span-7 bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm min-w-0 w-full max-w-full overflow-visible">
          {/* Заголовок «Очередь» сверху */}
          <div className="flex items-center gap-2 text-stone-700 mb-4">
            <Flag size={18} />
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('moderationFlow.queue')}</div>
          </div>

          {/* Вкладки — полная ширина, 3 равные колонки */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {[
              { id: 'open' as const, label: t('moderationFlow.tabs.open', { count: counts.open }) },
              { id: 'review' as const, label: t('moderationFlow.tabs.review', { count: counts.review }) },
              { id: 'done' as const, label: t('moderationFlow.tabs.done', { count: counts.done }) },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'px-4 py-3 rounded-2xl text-sm font-bold transition-all text-center',
                  tab === t.id ? 'bg-stone-900 text-white' : 'bg-stone-50 text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Фильтры — отдельная строка */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 min-w-0" ref={filtersRef}>
            <div className="relative min-w-0">
              <div className="text-xs font-semibold text-stone-600 mb-2">{t('moderationFlow.filters.target')}</div>
              <button
                type="button"
                onClick={() => { setTargetOpen((v) => !v); setReasonOpen(false); setSortOpen(false); }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1 min-w-0',
                  targetOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                )}
              >
                <span className="truncate min-w-0">
                  {targetFilter === 'ALL' ? t('moderationFlow.filters.allTargets') : targetFilter === ModerationTargetType.USER ? `${t('moderationFlow.filters.users')} (${counts.user})` : targetFilter === ModerationTargetType.OPPORTUNITY ? `${t('moderationFlow.filters.opportunities')} (${counts.opp})` : `${t('moderationFlow.filters.messages')} (${counts.msg})`}
                </span>
                <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', targetOpen && 'rotate-180')} />
              </button>
              <AnimatePresence>
                {targetOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                  >
                    {[
                      { value: 'ALL', label: t('moderationFlow.filters.allTargets') },
                      { value: ModerationTargetType.USER, label: `${t('moderationFlow.filters.users')} (${counts.user})` },
                      { value: ModerationTargetType.OPPORTUNITY, label: `${t('moderationFlow.filters.opportunities')} (${counts.opp})` },
                      { value: ModerationTargetType.MESSAGE, label: `${t('moderationFlow.filters.messages')} (${counts.msg})` },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => { setTargetFilter(opt.value); setTargetOpen(false); }}
                        className={cn(
                          'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                          targetFilter === opt.value ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                        )}
                      >
                        {opt.label}
                        {targetFilter === opt.value && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative min-w-0">
              <div className="text-xs font-semibold text-stone-600 mb-2">{t('moderationFlow.filters.reason')}</div>
              <button
                type="button"
                onClick={() => { setReasonOpen((v) => !v); setTargetOpen(false); setSortOpen(false); }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1 min-w-0',
                  reasonOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                )}
              >
                <span className="truncate min-w-0">{reasonFilter === 'ALL' ? t('moderationFlow.filters.allReasons') : reasonLabel(reasonFilter)}</span>
                <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', reasonOpen && 'rotate-180')} />
              </button>
              <AnimatePresence>
                {reasonOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full z-50 mt-1.5 max-h-60 w-80 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => { setReasonFilter('ALL'); setReasonOpen(false); }}
                      className={cn(
                        'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                        reasonFilter === 'ALL' ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                      )}
                    >
                      {t('moderationFlow.filters.allReasons')}
                      {reasonFilter === 'ALL' && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    </button>
                    {uniqueReasons.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => { setReasonFilter(reason); setReasonOpen(false); }}
                        className={cn(
                          'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                          reasonFilter === reason ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                        )}
                      >
                        <span className="whitespace-normal break-words pr-3">{reasonLabel(reason)}</span>
                        {reasonFilter === reason && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative min-w-0">
              <div className="text-xs font-semibold text-stone-600 mb-2">{t('moderationFlow.filters.sort')}</div>
              <button
                type="button"
                onClick={() => { setSortOpen((v) => !v); setTargetOpen(false); setReasonOpen(false); }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1 min-w-0',
                  sortOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                )}
              >
                <span className="truncate">
                  {sortDir === 'priority' ? t('moderationFlow.filters.sortPriority') : sortDir === 'newest' ? t('moderationFlow.filters.sortNewest') : t('moderationFlow.filters.sortOldest')}
                </span>
                <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', sortOpen && 'rotate-180')} />
              </button>
              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 left-0 top-full z-50 mt-1.5 rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl min-w-[200px] w-full"
                  >
                    {[
                      { value: 'priority' as const, label: t('moderationFlow.filters.sortPriority') },
                      { value: 'newest' as const, label: t('moderationFlow.filters.sortNewest') },
                      { value: 'oldest' as const, label: t('moderationFlow.filters.sortOldest') },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => { setSortDir(opt.value); setSortOpen(false); }}
                        className={cn(
                          'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                          sortDir === opt.value ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                        )}
                      >
                        {opt.label}
                        {sortDir === opt.value && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Кнопки и счётчики — отдельная строка */}
          <div className="flex flex-wrap items-center gap-2 mb-5 min-w-0">
              <div className="relative" ref={shortcutsRef}>
                <button
                  type="button"
                  onClick={() => setShortcutsOpen((v) => !v)}
                  className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-900 hover:bg-stone-50 transition-colors"
                  title={t('pages.moderation.shortcutsTitle')}
                >
                  <Keyboard size={16} />
                </button>
                {shortcutsOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-2xl border border-stone-200 bg-white p-4 shadow-xl">
                    <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-3">{t('pages.moderation.shortcutsTitle')}</div>
                    <div className="space-y-2 text-sm text-stone-700">
                      <div className="flex justify-between gap-4"><kbd className="px-1.5 py-0.5 rounded bg-stone-100 font-mono text-xs">j</kbd><span>{t('pages.moderation.shortcutNext')}</span></div>
                      <div className="flex justify-between gap-4"><kbd className="px-1.5 py-0.5 rounded bg-stone-100 font-mono text-xs">k</kbd><span>{t('pages.moderation.shortcutPrev')}</span></div>
                      <div className="flex justify-between gap-4"><kbd className="px-1.5 py-0.5 rounded bg-stone-100 font-mono text-xs">r</kbd><span>{t('pages.moderation.shortcutResolve')}</span></div>
                      <div className="flex justify-between gap-4"><kbd className="px-1.5 py-0.5 rounded bg-stone-100 font-mono text-xs">x</kbd><span>{t('pages.moderation.shortcutReject')}</span></div>
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setGroupDuplicates((v) => !v)}
                className={cn(
                  'px-3 py-1.5 rounded-full border transition-colors text-xs font-medium',
                  groupDuplicates ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white hover:border-stone-300 text-stone-600'
                )}
              >
                {t('pages.moderation.groupDuplicates')}
              </button>
              <Button variant="secondary" size="sm" onClick={() => exportQueue('json')} disabled={filtered.length === 0}>
                <Download size={14} /> JSON
              </Button>
              <Button variant="secondary" size="sm" onClick={() => exportQueue('csv')} disabled={filtered.length === 0}>
                <Download size={14} /> CSV
              </Button>
              <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-xs text-stone-600">
                {t('moderationFlow.countTotal', { count: counts.total })}
              </span>
              <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-white text-xs text-stone-600">
                {t('moderationFlow.countOpen', { count: counts.open })}
              </span>
              <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-white text-xs text-stone-600">
                {t('moderationFlow.countReview', { count: counts.review })}
              </span>
              <span className="px-3 py-1.5 rounded-full border border-stone-200 bg-white text-xs text-stone-600">
                {t('moderationFlow.countDone', { count: counts.done })}
              </span>
              {counts.overdue > 0 && (
                <span className="px-3 py-1.5 rounded-full border border-amber-200 bg-amber-50 text-amber-800 font-medium flex items-center gap-1.5 text-xs">
                  <AlertCircle size={12} />
                  {t('pages.moderation.overdueCount', { count: counts.overdue })}
                </span>
              )}
            </div>

          {displayList.length === 0 ? (
            <EmptyState
              icon={Flag}
              title={t('pages.moderation.emptyTitle')}
              description={emptyDescription}
              action={
                <Button variant="secondary" onClick={() => toast.info(t('pages.moderation.demoRefresh'))}>
                  <Search size={18} />
                  {t('pages.moderation.refresh')}
                </Button>
              }
              className="bg-stone-50/50"
            />
          ) : (
            <div className="space-y-3">
              {displayList.map((r) => {
                const active = r.id === selectedId;
                const isOverdue = (r.status === ModerationReportStatus.OPEN || r.status === ModerationReportStatus.IN_REVIEW) && hoursAgo(r.createdAt) >= SLA_HOURS;
                const hours = Math.round(hoursAgo(r.createdAt));
                const dupCount = groupDuplicates && groupedByTarget ? groupedByTarget.find((g) => g.primary.id === r.id)?.items.length ?? 1 : 1;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(r.id);
                      setNote(r.lastActionNote ?? '');
                      setResolveReasonKey('');
                      setRejectReasonKey('');
                    }}
                    className={`w-full text-left rounded-[1.5rem] border p-5 transition-all ${
                      active ? 'border-stone-900 shadow-md bg-white' : 'border-stone-200 hover:border-stone-300 hover:shadow-sm bg-white'
                    } ${isOverdue ? 'ring-1 ring-amber-200' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-serif text-lg text-stone-900 truncate">{r.targetLabel}</span>
                          {dupCount > 1 && (
                            <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 text-[10px] font-bold">
                              {t('pages.moderation.duplicateCount', { count: dupCount })}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                              <Clock size={10} />
                              {t('pages.moderation.slaOverdue')}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-sm text-stone-600 truncate">{r.reason}</div>
                        <div className="mt-2 flex items-center gap-2 text-xs text-stone-400">
                          <span>{t('moderationFlow.typeLabel', { type: moderationTargetLabel(r.targetType) })}</span>
                          {(r.status === ModerationReportStatus.OPEN || r.status === ModerationReportStatus.IN_REVIEW) && (
                            <span className="tabular-nums">· {t('pages.moderation.slaHours', { hours })}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
                          {r.status === ModerationReportStatus.OPEN
                            ? t('moderationFlow.status.open')
                            : r.status === ModerationReportStatus.IN_REVIEW
                              ? t('moderationFlow.status.review')
                              : r.status === ModerationReportStatus.RESOLVED
                                ? t('moderationFlow.status.resolved')
                                : t('moderationFlow.status.rejected')}
                        </div>
                        <div className="mt-2 text-[11px] text-stone-400 tabular-nums">
                          {new Date(r.updatedAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6 min-w-0 w-full max-w-full">
          {!embedded && (
            <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <ShieldAlert size={20} className="text-amber-500" />
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('pages.moderation.policyTitle')}</div>
              </div>
              <p className="mt-4 text-sm text-stone-600 leading-relaxed">{t('pages.moderation.policyDesc')}</p>
              {counts.overdue > 0 && (
                <p className="mt-3 text-sm text-amber-700 font-medium flex items-center gap-2">
                  <AlertCircle size={16} />
                  {t('pages.moderation.overdueCount', { count: counts.overdue })} — {t('pages.moderation.overdueHint')}
                </p>
              )}
            </div>
          )}

          <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm min-w-0 w-full" ref={detailsRef}>
            {selected ? (
              <>
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('moderationFlow.details')}</div>
                  <div className="mt-2 font-serif text-2xl text-stone-900 truncate">{selected.targetLabel}</div>
                  <div className="mt-2 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600 whitespace-normal break-words">{selected.reason}</div>
                  {selected.assignedToUserId && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-500">
                      <UserPlus size={12} />
                      {t('pages.moderation.assignedTo')}: {selectedAssigneeName}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 w-full min-w-0" ref={assignRef}>
                  <div className="relative">
                    <Button
                      variant="secondary"
                      onClick={() => setAssignOpen((v) => !v)}
                    >
                      <UserPlus size={18} /> {t('pages.moderation.assign')}
                    </Button>
                    {assignOpen && (
                      <div className="absolute left-0 mt-1 z-50 rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl min-w-[180px]">
                        <button
                          type="button"
                          onClick={() => void assignReport(undefined)}
                          className="w-full px-4 py-2 text-left text-sm text-stone-600 hover:bg-stone-50"
                        >
                          {t('pages.moderation.unassign')}
                        </button>
                        {assigneeCandidates.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => void assignReport(u.id)}
                            className={cn('w-full px-4 py-2 text-left text-sm', selected.assignedToUserId === u.id ? 'bg-stone-50 font-semibold' : 'text-stone-600 hover:bg-stone-50')}
                          >
                            {moderationAssigneeName(u.name)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      if (selected.targetType === ModerationTargetType.USER) {
                        window.location.hash = `#/profile/${selected.targetId}`;
                        return;
                      }
                      if (selected.targetType === ModerationTargetType.OPPORTUNITY) {
                        window.location.hash = `#/opportunities/${selected.targetId}`;
                        return;
                      }
                      toast.info(t('moderationFlow.openTargetNotAvailable'));
                    }}
                  >
                    <Eye size={18} /> {t('moderationFlow.openTarget')}
                  </Button>
                </div>

                {selected.details && (
                  <div className="mt-4 bg-stone-50 border border-stone-200 rounded-2xl p-4 text-sm text-stone-700 break-words min-w-0">
                    {selected.details}
                  </div>
                )}

                {selected.history && selected.history.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50/50 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 mb-3">
                      <History size={14} />
                      {t('pages.moderation.history')}
                    </div>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {[...selected.history].reverse().map((h) => (
                        <div key={h.id} className="text-xs text-stone-600 border-b border-stone-100 pb-2 last:border-0 last:pb-0">
                          <span className="font-semibold text-stone-700">{h.actorName}</span>
                          {h.action === 'ASSIGNED' ? (
                            <> → {h.note ?? t('messages.assignment.unassigned')}</>
                          ) : (
                            <> · {h.fromStatus && h.toStatus ? `${moderationStatusLabel(h.fromStatus)} → ${moderationStatusLabel(h.toStatus)}` : moderationStatusLabel(h.action)}</>
                          )}
                          {h.note && h.action !== 'ASSIGNED' && <span className="block mt-0.5 text-stone-500">{h.note}</span>}
                          <span className="block text-stone-400 tabular-nums">{new Date(h.createdAt).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50/50 p-4" ref={quickNotesRef}>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setQuickNotesOpen((v) => !v)}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50 hover:border-stone-300 transition-colors"
                    >
                      <span>{t('pages.moderation.quickNotes')}</span>
                      <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', quickNotesOpen && 'rotate-180')} />
                    </button>
                    <AnimatePresence>
                      {quickNotesOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.15 }}
                          className="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                        >
                          {(['violation_confirmed', 'false_report', 'requested_details', 'content_removed'] as const).map((key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                const label = modSettings?.noteTemplateLabels?.[key] ?? (t(`pages.moderation.quickNoteTemplates.${key}`) as string);
                                setNote((prev) => (prev ? `${prev}\n` : '') + label);
                                setQuickNotesOpen(false);
                              }}
                              className="w-full px-4 py-2.5 text-left text-sm text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors"
                            >
                              {modSettings?.noteTemplateLabels?.[key] ?? (t(`pages.moderation.quickNoteTemplates.${key}`) as string)}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="mt-6">
                  <TextAreaField
                    label={t('moderationFlow.note')}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t('moderationFlow.notePlaceholder')}
                    rows={4}
                    containerClassName="mb-0"
                  />
                </div>

                {(selected.status === ModerationReportStatus.OPEN || selected.status === ModerationReportStatus.IN_REVIEW) && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                    <div className="relative min-w-0">
                      <div className="text-xs font-semibold text-stone-600 mb-2">{t('pages.moderation.resolveReason')}</div>
                      <button
                        type="button"
                        onClick={() => { setResolveOpen((v) => !v); setRejectOpen(false); }}
                        className={cn(
                          'w-full flex items-center justify-between rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1',
                          resolveOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                        )}
                      >
                        <span className="truncate">{resolveReasonKey ? t(`pages.moderation.resolveReasons.${resolveReasonKey}`) : '—'}</span>
                        <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', resolveOpen && 'rotate-180')} />
                      </button>
                      <AnimatePresence>
                        {resolveOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                          >
                            <button
                              type="button"
                              onClick={() => { setResolveReasonKey(''); setResolveOpen(false); }}
                              className={cn(
                                'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                                !resolveReasonKey ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                              )}
                            >
                              —
                              {!resolveReasonKey && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                            </button>
                            {(['violation_found', 'no_violation', 'false_report', 'resolved_by_user', 'other'] as const).map((key) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => { setResolveReasonKey(key); setResolveOpen(false); }}
                                className={cn(
                                  'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                                  resolveReasonKey === key ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                                )}
                              >
                                <span className="whitespace-normal break-words pr-3">{t(`pages.moderation.resolveReasons.${key}`)}</span>
                                {resolveReasonKey === key && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="relative min-w-0">
                      <div className="text-xs font-semibold text-stone-600 mb-2">{t('pages.moderation.rejectReason')}</div>
                      <button
                        type="button"
                        onClick={() => { setRejectOpen((v) => !v); setResolveOpen(false); }}
                        className={cn(
                          'w-full flex items-center justify-between rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1',
                          rejectOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                        )}
                      >
                        <span className="truncate">{rejectReasonKey ? t(`pages.moderation.rejectReasons.${rejectReasonKey}`) : '—'}</span>
                        <ChevronDown size={18} className={cn('shrink-0 text-stone-400 transition-transform', rejectOpen && 'rotate-180')} />
                      </button>
                      <AnimatePresence>
                        {rejectOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                          >
                            <button
                              type="button"
                              onClick={() => { setRejectReasonKey(''); setRejectOpen(false); }}
                              className={cn(
                                'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                                !rejectReasonKey ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                              )}
                            >
                              —
                              {!rejectReasonKey && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                            </button>
                            {(['false_report', 'insufficient_data', 'duplicate', 'other'] as const).map((key) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => { setRejectReasonKey(key); setRejectOpen(false); }}
                                className={cn(
                                  'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                                  rejectReasonKey === key ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                                )}
                              >
                                <span className="whitespace-normal break-words pr-3">{t(`pages.moderation.rejectReasons.${key}`)}</span>
                                {rejectReasonKey === key && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap gap-2 min-w-0">
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const finalNote = note.trim() || undefined;
                      const res = await setModerationStatus(selected.id, ModerationReportStatus.IN_REVIEW, finalNote);
                      if (res.ok) toast.success(t('moderationFlow.movedToReview'));
                      else if ('error' in res) toast.error(getApiErrorMessage(t, res.error, { UNKNOWN: 'moderationFlow.errors.unknown' }));
                    }}
                    disabled={selected.status !== ModerationReportStatus.OPEN}
                  >
                    <MessageSquareWarning size={18} /> {t('moderationFlow.actions.review')}
                  </Button>
                  <Button
                    onClick={() => setConfirmAction('resolve')}
                    disabled={selected.status === ModerationReportStatus.RESOLVED}
                  >
                    <CheckCircle2 size={18} /> {t('moderationFlow.actions.resolve')} <span className="text-xs opacity-70">(r)</span>
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => setConfirmAction('reject')}
                    disabled={selected.status === ModerationReportStatus.REJECTED}
                  >
                    <XCircle size={18} /> {t('moderationFlow.actions.reject')} <span className="text-xs opacity-70">(x)</span>
                  </Button>
                </div>

                <AnimatePresence>
                  {confirmAction && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
                      onClick={() => setConfirmAction(null)}
                    >
                      <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-[2rem] border border-stone-200 shadow-2xl p-6 max-w-md w-full"
                      >
                        <div className="text-lg font-serif text-stone-900">
                          {confirmAction === 'resolve' ? t('pages.moderation.confirmResolve') : t('pages.moderation.confirmReject')}
                        </div>
                        <p className="mt-2 text-sm text-stone-600">{t('pages.moderation.confirmDesc')}</p>
                        <div className="mt-6 flex gap-3 justify-end">
                          <Button variant="outline" onClick={() => setConfirmAction(null)}>
                            {t('common.cancel')}
                          </Button>
                          <Button
                            variant={confirmAction === 'reject' ? 'danger' : 'primary'}
                            onClick={async () => {
                              const reasonText = confirmAction === 'resolve'
                                ? (resolveReasonKey ? t(`pages.moderation.resolveReasons.${resolveReasonKey}`) : '')
                                : (rejectReasonKey ? t(`pages.moderation.rejectReasons.${rejectReasonKey}`) : '');
                              const finalNote = [note.trim(), reasonText].filter(Boolean).join('. ') || undefined;
                              const status = confirmAction === 'resolve' ? ModerationReportStatus.RESOLVED : ModerationReportStatus.REJECTED;
                              const res = await setModerationStatus(selected.id, status, finalNote);
                              setConfirmAction(null);
                              if (res.ok) toast.success(confirmAction === 'resolve' ? t('moderationFlow.resolved') : t('moderationFlow.rejected'));
                              else if ('error' in res) toast.error(getApiErrorMessage(t, res.error, { UNKNOWN: 'moderationFlow.errors.unknown' }));
                            }}
                          >
                            {confirmAction === 'resolve' ? t('moderationFlow.actions.resolve') : t('moderationFlow.actions.reject')}
                          </Button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {currentUser.role === UserRole.ADMIN && (
                  <div className="mt-6 pt-6 border-t border-stone-100 min-w-0">
                    <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('admin.moderation.adminActions')}</div>
                    <div className="mt-3 flex flex-wrap gap-2 min-w-0">
                      {selected.targetType === ModerationTargetType.USER && selectedUser && (
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            const next = (selectedUser.status ?? 'ACTIVE') === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
                            const res = await setUserStatus(selectedUser.id, next as any);
                            if (res.ok) toast.success(t('admin.moderation.userStatusUpdated'));
                            else if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                          }}
                        >
                          {t('admin.moderation.toggleUserBlock')}
                        </Button>
                      )}
                      {selected.targetType === ModerationTargetType.OPPORTUNITY && selectedOpp && (
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            const res = await setOpportunityVisibility(selectedOpp.id, !selectedOpp.isHidden, note.trim() || undefined);
                            if (res.ok) toast.success(t('admin.moderation.opportunityVisibilityUpdated'));
                            else if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                          }}
                        >
                          {selectedOpp.isHidden ? t('admin.moderation.unhideOpportunity') : t('admin.moderation.hideOpportunity')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-14 text-stone-500">
                <div className="text-stone-900 font-serif text-xl">{t('moderationFlow.pick')}</div>
                <div className="mt-2 text-sm text-stone-500">{t('moderationFlow.pickDesc')}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ModerationPage: React.FC = () => {
  return (
    <PageContainer>
      <ModerationPanel />
    </PageContainer>
  );
};

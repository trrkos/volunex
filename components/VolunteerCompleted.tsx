import React, { useMemo, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, MapPin, ArrowLeft, Clock, Trophy, ChevronRight, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { ApplicationStatus, UserRole, HourEntryStatus } from '../types';
import { PageContainer } from './ui/Layouts';
import { Link, useNavigate } from 'react-router-dom';
import { Button, PillTabs } from './ui';
import { cn } from '../utils/cn';

type TabId = 'all' | 'completed' | 'in_progress';
type SortId = 'newest' | 'oldest';

export const VolunteerCompletedPage: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { currentUser, applications, opportunities, hourEntries } = useAppStore();
    const [tab, setTab] = useState<TabId>('all');
    const [sortOrder, setSortOrder] = useState<SortId>('newest');
    const [sortOpen, setSortOpen] = useState(false);
    const sortRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const completedList = useMemo(() => {
        if (!currentUser) return [];
        return applications
            .filter((a) => a.volunteerId === currentUser.id && (a.status === ApplicationStatus.COMPLETED || a.status === ApplicationStatus.APPROVED))
            .map((a) => ({ ...a, opportunity: opportunities.find((o) => o.id === a.opportunityId) }))
            .filter((a) => a.opportunity);
    }, [applications, currentUser, opportunities]);

    const hoursByOpportunityId = useMemo(() => {
        if (!currentUser) return new Map<string, number>();
        const map = new Map<string, number>();
        hourEntries
            .filter((h) => h.volunteerId === currentUser.id && h.status === HourEntryStatus.VERIFIED)
            .forEach((h) => map.set(h.opportunityId, (map.get(h.opportunityId) ?? 0) + h.hours));
        return map;
    }, [currentUser, hourEntries]);

    const filteredList = useMemo(() => {
        let list = completedList;
        if (tab === 'completed') list = list.filter((a) => a.status === ApplicationStatus.COMPLETED);
        if (tab === 'in_progress') list = list.filter((a) => a.status === ApplicationStatus.APPROVED);
        const order = sortOrder === 'newest' ? -1 : 1;
        return [...list].sort((a, b) => order * (b.appliedDate || '').localeCompare(a.appliedDate || ''));
    }, [completedList, tab, sortOrder]);

    const stats = useMemo(() => ({
        completed: completedList.filter((a) => a.status === ApplicationStatus.COMPLETED).length,
        inProgress: completedList.filter((a) => a.status === ApplicationStatus.APPROVED).length,
    }), [completedList]);

    const tabs = useMemo(() => [
        { id: 'all', label: t('pages.completed.tabsAll') },
        { id: 'completed', label: t('pages.completed.tabsCompleted') },
        { id: 'in_progress', label: t('pages.completed.tabsInProgress') },
    ], [t]);

    if (!currentUser) return null;
    if (currentUser.role !== UserRole.VOLUNTEER) {
        return (
            <PageContainer>
                <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
            </PageContainer>
        );
    }

    const count = completedList.length;

    return (
        <PageContainer>
            <div className="mb-10">
                <Link to="/app" className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 mb-6">
                    <ArrowLeft size={18} /> {t('nav.dashboard')}
                </Link>
                <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
                    {t('pages.completed.title')}
                </h1>
                <p className="mt-3 text-stone-600 text-lg font-light max-w-2xl">
                    {t('pages.completed.subtitle', { count })}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8">
                    {count > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                            <div className="flex flex-wrap items-center gap-3 text-sm text-stone-500">
                                {stats.completed > 0 && (
                                    <span>{t('pages.completed.summaryCompleted', { count: stats.completed })}</span>
                                )}
                                {stats.inProgress > 0 && (
                                    <span>{t('pages.completed.summaryInProgress', { count: stats.inProgress })}</span>
                                )}
                            </div>
                            <div className="flex items-center gap-3">
                                <PillTabs
                                    tabs={tabs}
                                    value={tab}
                                    onChange={(id) => setTab(id as TabId)}
                                    layoutId="completedTabs"
                                />
                                <div className="relative" ref={sortRef}>
                                    <button
                                        type="button"
                                        onClick={() => setSortOpen((v) => !v)}
                                        className={cn(
                                            'flex items-center gap-2 rounded-2xl border bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 transition-all focus:outline-none focus:ring-2 focus:ring-stone-300 focus:ring-offset-1',
                                            sortOpen ? 'border-stone-300 bg-white shadow-sm ring-1 ring-stone-200' : 'border-stone-200 hover:border-stone-300 hover:bg-white'
                                        )}
                                        aria-haspopup="listbox"
                                        aria-expanded={sortOpen}
                                    >
                                        <span>{sortOrder === 'newest' ? t('pages.completed.sortNewest') : t('pages.completed.sortOldest')}</span>
                                        <ChevronDown size={18} className={cn('text-stone-400 transition-transform', sortOpen && 'rotate-180')} />
                                    </button>
                                    <AnimatePresence>
                                        {sortOpen && (
                                            <motion.div
                                                initial={{ opacity: 0, y: -6 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -6 }}
                                                transition={{ duration: 0.15 }}
                                                className="absolute right-0 top-full z-50 mt-1.5 min-w-[180px] rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl"
                                                role="listbox"
                                            >
                                                {(['newest', 'oldest'] as const).map((id) => (
                                                    <button
                                                        key={id}
                                                        type="button"
                                                        onClick={() => { setSortOrder(id); setSortOpen(false); }}
                                                        className={cn(
                                                            'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                                                            sortOrder === id ? 'bg-stone-50 font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                                                        )}
                                                        role="option"
                                                        aria-selected={sortOrder === id}
                                                    >
                                                        {id === 'newest' ? t('pages.completed.sortNewest') : t('pages.completed.sortOldest')}
                                                        {sortOrder === id && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                                                    </button>
                                                ))}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>
                        </div>
                    )}

                    {filteredList.length === 0 ? (
                        <div className="bg-white rounded-[2.5rem] border border-stone-200 p-12 text-center shadow-sm">
                            <CheckCircle size={48} className="mx-auto text-stone-300 mb-4" />
                            <p className="text-stone-600 font-light">{t('pages.completed.empty')}</p>
                            <Button variant="primary" className="mt-6" onClick={() => navigate('/opportunities')}>
                                {t('nav.findTask')}
                            </Button>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {filteredList.map((app) => {
                                const oppId = app.opportunity?.id ?? '';
                                const hoursLogged = hoursByOpportunityId.get(oppId) ?? 0;
                                return (
                                    <li key={app.id}>
                                        <div className="bg-white rounded-2xl border border-stone-200 p-5 hover:border-stone-300 transition-all">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-serif text-lg text-stone-900">{app.opportunity?.title}</div>
                                                    <div className="mt-1 text-sm text-stone-500">{app.opportunity?.organization}</div>
                                                </div>
                                                <span className={`shrink-0 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg ${
                                                    app.status === ApplicationStatus.COMPLETED ? 'bg-stone-100 text-stone-700 border border-stone-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                                }`}>
                                                    {app.status === ApplicationStatus.COMPLETED ? t('opportunities.status.completed') : t('dashboard.vol.activeApproved')}
                                                </span>
                                            </div>
                                            <div className="mt-3 flex items-center gap-2 text-sm text-stone-500">
                                                <MapPin size={14} className="shrink-0 text-stone-400" />
                                                <span>{app.opportunity?.location}</span>
                                            </div>
                                            {app.appliedDate && (
                                                <div className="mt-2 text-xs text-stone-400">
                                                    {t('pages.completed.appliedDate')}: {new Date(app.appliedDate).toLocaleDateString()}
                                                </div>
                                            )}
                                            <div className="mt-4 flex flex-wrap items-center gap-3 pt-3 border-t border-stone-100">
                                                {hoursLogged > 0 && (
                                                    <span className="text-sm text-stone-600 flex items-center gap-1.5">
                                                        <Clock size={14} className="text-stone-400" />
                                                        {t('pages.completed.hoursLogged', { hours: hoursLogged })}
                                                    </span>
                                                )}
                                                <Link
                                                    to="/hours"
                                                    className="text-sm font-medium text-stone-700 hover:text-stone-900 flex items-center gap-1"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {t('pages.completed.addHours')}
                                                    <ChevronRight size={14} />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/opportunities/${oppId}`)}
                                                    className="text-sm font-medium text-stone-600 hover:text-stone-900"
                                                >
                                                    {t('pages.completed.openOpportunity')}
                                                </button>
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                {count > 0 && (
                    <div className="lg:col-span-4">
                        <div className="bg-stone-50 rounded-[2rem] border border-stone-200 p-6 sticky top-6">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-3">
                                {t('pages.completed.sidebarTitle')}
                            </div>
                            <div className="text-2xl font-serif text-stone-900 tabular-nums mb-4">
                                {count}
                            </div>
                            <p className="text-sm text-stone-600 mb-4">{t('pages.completed.sidebarMissions')}</p>
                            <div className="space-y-2">
                                <Link
                                    to="/hours"
                                    className="flex items-center justify-between w-full py-2.5 px-3 rounded-xl bg-white border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 transition-colors"
                                >
                                    <span className="flex items-center gap-2">
                                        <Clock size={16} className="text-stone-400" />
                                        {t('pages.completed.linkHours')}
                                    </span>
                                    <ChevronRight size={16} className="text-stone-400" />
                                </Link>
                                <Link
                                    to="/app/leaderboard"
                                    className="flex items-center justify-between w-full py-2.5 px-3 rounded-xl bg-white border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 transition-colors"
                                >
                                    <span className="flex items-center gap-2">
                                        <Trophy size={16} className="text-amber-500" />
                                        {t('pages.completed.linkLeaderboard')}
                                    </span>
                                    <ChevronRight size={16} className="text-stone-400" />
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </PageContainer>
    );
};

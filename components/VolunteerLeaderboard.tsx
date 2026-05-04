import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Trophy, ArrowLeft, Medal, Search, ChevronRight, ChevronDown, MapPin, Flame, Star, ShieldCheck, Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { ApplicationStatus, type Opportunity, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { SkeletonTable } from './ui';
import { getUserDisplayName } from '../utils/userLabels';
import { cn } from '../utils/cn';

interface TopOrgRow {
  id: string;
  profileId: string;
  name: string;
  type?: string | null;
  isVerified: boolean;
  avgRating: number | null;
  reviewCount: number;
}

interface LeaderboardRow {
    id: string;
    name: string;
    avatar: string;
    city?: string;
    impactHours: number;
    missionsCount: number;
    currentStreak: number;
    rank: number;
    isCurrentUser: boolean;
}

function buildTopOrganizations(opportunities: Opportunity[]): TopOrgRow[] {
    const byOrganization = new Map<string, TopOrgRow>();

    opportunities.forEach((opp) => {
        const name = opp.organization?.trim();
        if (!name || opp.orgAvgRating == null || opp.orgReviewCount <= 0) return;

        const id = opp.organizationId || opp.organizerId || name;
        const candidate: TopOrgRow = {
            id,
            profileId: opp.organizerId,
            name,
            type: opp.category,
            isVerified: Boolean(opp.orgIsVerified),
            avgRating: opp.orgAvgRating,
            reviewCount: opp.orgReviewCount,
        };
        const existing = byOrganization.get(id);
        if (
            !existing ||
            candidate.reviewCount > existing.reviewCount ||
            (candidate.reviewCount === existing.reviewCount && (candidate.avgRating ?? 0) > (existing.avgRating ?? 0))
        ) {
            byOrganization.set(id, candidate);
        }
    });

    return [...byOrganization.values()]
        .sort((a, b) => {
            const ratingDiff = (b.avgRating ?? 0) - (a.avgRating ?? 0);
            if (ratingDiff !== 0) return ratingDiff;
            const reviewDiff = b.reviewCount - a.reviewCount;
            if (reviewDiff !== 0) return reviewDiff;
            return a.name.localeCompare(b.name);
        })
        .slice(0, 10);
}

function formatOrgType(value?: string | null): string | null {
    if (!value) return null;
    const normalized = value.trim();
    const labels: Record<string, string> = {
        urban: 'Городские инициативы',
        social: 'Социальная помощь',
        elderly: 'Помощь пожилым',
        animals: 'Зооволонтёрство',
        health: 'Здоровье',
        ecology: 'Экология',
        children: 'Дети',
        education: 'Образование',
        culture: 'Культура',
        sport: 'Спорт',
        it: 'IT-помощь',
        mentorship: 'Наставничество',
    };
    return labels[normalized.toLowerCase()] ?? normalized;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'ДБ';
    return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

const InitialsAvatar: React.FC<{ name: string; src?: string; className?: string }> = ({ name, src, className = '' }) => (
    <div className={`relative flex items-center justify-center overflow-hidden bg-stone-100 text-sm font-bold text-stone-600 ${className}`}>
        <span>{getInitials(name)}</span>
        {src && (
            <img
                src={src}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                onError={(event) => {
                    event.currentTarget.style.display = 'none';
                }}
            />
        )}
    </div>
);

const CityFilterDropdown: React.FC<{
    value: string;
    cities: string[];
    allLabel: string;
    ariaLabel: string;
    onChange: (value: string) => void;
}> = ({ value, cities, allLabel, ariaLabel, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement | null>(null);
    const options = useMemo(
        () => [{ value: 'all', label: allLabel }, ...cities.map((city) => ({ value: city, label: city }))],
        [allLabel, cities],
    );
    const active = options.find((option) => option.value === value) ?? options[0];

    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = (event: MouseEvent) => {
            if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handlePointerDown);
        return () => document.removeEventListener('mousedown', handlePointerDown);
    }, [isOpen]);

    return (
        <div ref={ref} className="relative w-full shrink-0 sm:w-40">
            <button
                type="button"
                onClick={() => setIsOpen((open) => !open)}
                className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-left text-sm font-medium text-stone-700 shadow-sm transition-all focus:outline-none dark:bg-gray-800 dark:text-gray-300',
                    isOpen
                        ? 'border-amber-400 ring-2 ring-amber-500/20'
                        : 'border-stone-200 hover:border-stone-300 dark:border-gray-700'
                )}
                aria-label={ariaLabel}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <span className="truncate">{active.label}</span>
                <ChevronDown
                    size={18}
                    className={cn('text-stone-400 transition-transform duration-200', isOpen ? 'rotate-180 text-stone-700' : '')}
                />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 6, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="absolute right-0 top-full z-50 mt-1 w-full min-w-[12rem] overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-2xl shadow-stone-900/10 dark:border-gray-700 dark:bg-gray-800"
                        role="listbox"
                    >
                        <div className="max-h-60 overflow-y-auto py-2">
                            {options.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        onChange(option.value);
                                        setIsOpen(false);
                                    }}
                                    className={cn(
                                        'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors',
                                        value === option.value
                                            ? 'bg-amber-50 font-semibold text-stone-900'
                                            : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900 dark:text-gray-300 dark:hover:bg-gray-700'
                                    )}
                                    role="option"
                                    aria-selected={value === option.value}
                                >
                                    <span className="truncate">{option.label}</span>
                                    {value === option.value && <span className="h-2 w-2 rounded-full bg-amber-500" />}
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export const VolunteerLeaderboardPage: React.FC = () => {
    const { t } = useTranslation();
    const { currentUser, users, applications, opportunities, listOpportunities, isLoading } = useAppStore();
    const [activeTab, setActiveTab] = useState<'volunteers' | 'organizations'>(
        currentUser?.role === UserRole.ORGANIZER ? 'organizations' : 'volunteers'
    );
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'hours' | 'missions' | 'streak'>('hours');
    const [selectedCity, setSelectedCity] = useState<string>('all');
    const [topOrgSource, setTopOrgSource] = useState<Opportunity[] | null>(null);
    const [orgsLoading, setOrgsLoading] = useState(false);

    useEffect(() => {
        if (activeTab !== 'organizations') return;
        let active = true;
        setOrgsLoading(true);
        void listOpportunities({ page: { limit: 100, cursor: null } })
            .then((res) => {
                if (!active) return;
                setTopOrgSource(res.ok ? res.page.items : null);
            })
            .finally(() => {
                if (active) setOrgsLoading(false);
            });

        return () => {
            active = false;
        };
    }, [activeTab, listOpportunities]);

    useEffect(() => {
        if (currentUser?.role === UserRole.ORGANIZER) setActiveTab('organizations');
    }, [currentUser?.role]);

    const localTopOrgs = useMemo(() => buildTopOrganizations(opportunities), [opportunities]);
    const topOrgs = useMemo(
        () => (topOrgSource ? buildTopOrganizations(topOrgSource) : localTopOrgs),
        [localTopOrgs, topOrgSource],
    );

    const rows = useMemo(() => {
        if (!users.length) return [];
        const volunteers = users.filter((u) => u.role === UserRole.VOLUNTEER);
        const missionCountByUser: Record<string, number> = {};
        applications.forEach((a) => {
            if (a.status === ApplicationStatus.APPROVED || a.status === ApplicationStatus.COMPLETED) {
                missionCountByUser[a.volunteerId] = (missionCountByUser[a.volunteerId] ?? 0) + 1;
            }
        });
        const list: LeaderboardRow[] = volunteers.map((u) => ({
            id: u.id,
            name: getUserDisplayName(u),
            avatar: u.avatar,
            city: u.city,
            impactHours: u.impactHours ?? 0,
            missionsCount: missionCountByUser[u.id] ?? 0,
            currentStreak: u.currentStreak ?? 0,
            rank: 0,
            isCurrentUser: u.id === currentUser?.id,
        }));
        list.sort((a, b) => {
            if (sortBy === 'missions') {
                if (b.missionsCount !== a.missionsCount) return b.missionsCount - a.missionsCount;
                return b.impactHours - a.impactHours;
            }
            if (sortBy === 'streak') {
                if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
                return b.impactHours - a.impactHours;
            }
            return b.impactHours - a.impactHours;
        });
        list.forEach((r, i) => { r.rank = i + 1; });
        return list;
    }, [users, currentUser?.id, applications, sortBy]);

    const cities = useMemo(() => {
        const unique = new Set(rows.map((r) => r.city?.trim()).filter(Boolean) as string[]);
        return Array.from(unique).sort((a, b) => a.localeCompare(b));
    }, [rows]);

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        return rows.filter((r) => {
            const matchesSearch =
                !q || r.name.toLowerCase().includes(q) || (r.city?.toLowerCase().includes(q) ?? false);
            const matchesCity = selectedCity === 'all' || r.city === selectedCity;
            return matchesSearch && matchesCity;
        });
    }, [rows, search, selectedCity]);

    if (isLoading) {
        return (
            <PageContainer>
                <div className="bg-white rounded-[2.5rem] border border-stone-200 shadow-sm overflow-hidden p-6">
                    <SkeletonTable rows={10} cols={6} />
                </div>
            </PageContainer>
        );
    }

    if (!currentUser) return null;

    const currentRow = rows.find((r) => r.isCurrentUser);
    const backPath = currentUser.role === UserRole.VOLUNTEER ? '/app' : '/org';

    return (
        <PageContainer>
            <div className="mb-8">
                <Link
                    to={backPath}
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-gray-400 hover:text-stone-900 dark:hover:text-gray-100 mb-6 transition-colors"
                >
                    <ArrowLeft size={18} /> {t('nav.dashboard')}
                </Link>
                <h1 className="text-4xl md:text-5xl font-serif text-stone-900 dark:text-gray-100 tracking-tight">
                    {t('pages.leaderboard.title')}
                </h1>
                <p className="mt-3 text-stone-600 dark:text-gray-400 text-lg font-light max-w-2xl">
                    {t('pages.leaderboard.subtitle')}
                </p>
            </div>

            <div className="flex gap-2 mb-8">
                <button
                    type="button"
                    onClick={() => setActiveTab('volunteers')}
                    aria-pressed={activeTab === 'volunteers'}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${activeTab === 'volunteers' ? 'bg-stone-900 dark:bg-gray-100 text-white dark:text-gray-900' : 'bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 hover:text-stone-900 dark:hover:text-gray-100'}`}
                >
                    <Trophy size={16} />
                    {t('pages.leaderboard.tabVolunteers', 'Волонтёры')}
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('organizations')}
                    aria-pressed={activeTab === 'organizations'}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${activeTab === 'organizations' ? 'bg-stone-900 dark:bg-gray-100 text-white dark:text-gray-900' : 'bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 hover:text-stone-900 dark:hover:text-gray-100'}`}
                >
                    <Building2 size={16} />
                    {t('pages.leaderboard.tabOrganizations', 'Топ организаций')}
                </button>
            </div>

            {activeTab === 'organizations' && (
                <div className="bg-white dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 shadow-sm overflow-hidden mb-8">
                    {orgsLoading ? (
                        <div className="p-8"><SkeletonTable rows={5} cols={4} /></div>
                    ) : topOrgs.length === 0 ? (
                        <div className="p-12 text-center">
                            <Building2 size={48} className="mx-auto text-stone-300 dark:text-gray-600 mb-4" />
                            <p className="text-stone-500 dark:text-gray-400">
                                {t('pages.leaderboard.orgsEmpty', 'Нет верифицированных организаций с достаточным количеством отзывов')}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[480px]">
                                <caption className="sr-only">{t('pages.leaderboard.orgsTableCaption', 'Рейтинг организаций по отзывам')}</caption>
                                <thead>
                                    <tr className="border-b border-stone-200 dark:border-gray-700 bg-stone-50/80 dark:bg-gray-900/80">
                                        <th scope="col" className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-14">#</th>
                                        <th scope="col" className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400">{t('pages.leaderboard.orgName', 'Организация')}</th>
                                        <th scope="col" className="text-center py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-36">{t('pages.leaderboard.orgRating', 'Рейтинг')}</th>
                                        <th scope="col" className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-28">{t('pages.leaderboard.orgReviews', 'Отзывы')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topOrgs.map((org, idx) => (
                                        <motion.tr
                                            key={org.id}
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: idx * 0.04 }}
                                            className="border-b border-stone-100 dark:border-gray-700 last:border-0 hover:bg-stone-50/80 dark:hover:bg-gray-700/80 transition-colors"
                                        >
                                            <td className="py-4 px-5">
                                                <span className="font-serif font-semibold text-stone-900 dark:text-gray-100 tabular-nums">
                                                    {idx < 3 ? (
                                                        <Medal size={20} className={idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-stone-400' : 'text-amber-700'} />
                                                    ) : (
                                                        idx + 1
                                                    )}
                                                </span>
                                            </td>
                                            <td className="py-4 px-5">
                                                <div className="flex items-center gap-2">
                                                    <Link
                                                        to={`/profile/${org.profileId}`}
                                                        className="font-medium text-stone-900 transition-colors hover:text-amber-700 dark:text-gray-100"
                                                        aria-label={`${t('pages.leaderboard.viewProfile')}: ${org.name}`}
                                                    >
                                                        {org.name}
                                                    </Link>
                                                    {org.isVerified && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                                                            <ShieldCheck size={10} />
                                                            Проверено
                                                        </span>
                                                    )}
                                                </div>
                                                {org.type && (
                                                    <p className="text-xs text-stone-400 dark:text-gray-500 mt-0.5">{formatOrgType(org.type)}</p>
                                                )}
                                            </td>
                                            <td className="py-4 px-5">
                                                <div className="flex items-center justify-center gap-1">
                                                    {org.avgRating != null && (
                                                        <>
                                                            {[1, 2, 3, 4, 5].map((v) => (
                                                                <Star
                                                                    key={v}
                                                                    size={14}
                                                                    className={v <= Math.round(org.avgRating ?? 0) ? 'text-amber-500 fill-amber-500' : 'text-stone-200 dark:text-gray-600'}
                                                                />
                                                            ))}
                                                            <span className="ml-1 text-sm font-semibold text-stone-700 dark:text-gray-300 tabular-nums">
                                                                {org.avgRating.toFixed(1)}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-4 px-5 text-right tabular-nums text-sm text-stone-500 dark:text-gray-400">
                                                {org.reviewCount}
                                            </td>
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'volunteers' && currentRow && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8 p-6 rounded-[2rem] border-2 border-amber-200 bg-amber-50/60 shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <InitialsAvatar name={currentRow.name} src={currentRow.avatar} className="w-14 h-14 rounded-2xl border border-amber-100 shadow-sm" />
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">
                                    {t('pages.leaderboard.yourPosition')}
                                </p>
                                <p className="text-2xl font-serif text-stone-900 dark:text-gray-100 mt-0.5">
                                    {t('pages.leaderboard.yourRank', { rank: currentRow.rank, total: rows.length })}
                                </p>
                                <p className="text-sm text-stone-600 dark:text-gray-400 mt-1">
                                    {currentRow.impactHours} {t('pages.leaderboard.hoursShort')} · {currentRow.missionsCount} {t('pages.leaderboard.missions')}
                                </p>
                            </div>
                        </div>
                        <Link
                            to={`/profile/${currentUser.id}`}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-100 text-amber-900 font-medium hover:bg-amber-200 transition-colors text-sm"
                        >
                            {t('pages.leaderboard.viewProfile')}
                            <ChevronRight size={18} />
                        </Link>
                    </div>
                </motion.div>
            )}

            {activeTab === 'volunteers' && <div className="mb-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div role="group" aria-label={t('pages.leaderboard.sortLabel', 'Сортировка рейтинга')} className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setSortBy('hours')}
                            aria-pressed={sortBy === 'hours'}
                            aria-sort={sortBy === 'hours' ? 'descending' : 'none'}
                            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${sortBy === 'hours' ? 'bg-stone-900 text-white' : 'bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 hover:text-stone-900 dark:hover:text-gray-100'}`}
                        >
                            {t('pages.leaderboard.sortByHours', 'По часам')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSortBy('missions')}
                            aria-pressed={sortBy === 'missions'}
                            aria-sort={sortBy === 'missions' ? 'descending' : 'none'}
                            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${sortBy === 'missions' ? 'bg-stone-900 text-white' : 'bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 hover:text-stone-900 dark:hover:text-gray-100'}`}
                        >
                            {t('pages.leaderboard.sortByMissions', 'По миссиям')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSortBy('streak')}
                            aria-pressed={sortBy === 'streak'}
                            aria-sort={sortBy === 'streak' ? 'descending' : 'none'}
                            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${sortBy === 'streak' ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 hover:text-stone-900 dark:hover:text-gray-100'}`}
                        >
                            {t('pages.leaderboard.sortByStreak', 'По серии')}
                        </button>
                    </div>
                    <div className="flex w-full max-w-2xl gap-2">
                        <div className="relative flex-1">
                            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 dark:text-gray-500" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={t('pages.leaderboard.searchPlaceholder')}
                                className="w-full pl-11 pr-4 py-3 rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-stone-900 dark:text-gray-100 placeholder:text-stone-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all"
                                aria-label={t('pages.leaderboard.searchPlaceholder')}
                            />
                        </div>
                        <CityFilterDropdown
                            value={selectedCity}
                            cities={cities}
                            allLabel={t('pages.leaderboard.allCities', 'Все города')}
                            ariaLabel={t('pages.leaderboard.cityFilter', 'Фильтр по городу')}
                            onChange={setSelectedCity}
                        />
                    </div>
                </div>
            </div>}

            {activeTab === 'volunteers' && filteredRows.length === 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 p-12 text-center shadow-sm">
                    <Trophy size={48} className="mx-auto text-stone-300 dark:text-gray-600 mb-4" />
                    <p className="text-stone-600 dark:text-gray-400 font-light">{t('pages.leaderboard.empty')}</p>
                </div>
            )}
            {activeTab === 'volunteers' && filteredRows.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px]">
                            <caption className="sr-only">{t('pages.leaderboard.tableCaption', 'Рейтинг волонтёров по активности')}</caption>
                            <thead>
                                <tr className="border-b border-stone-200 dark:border-gray-700 bg-stone-50/80 dark:bg-gray-900/80">
                                    <th scope="col" className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-20">{t('pages.leaderboard.rank')}</th>
                                    <th scope="col" className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400">{t('pages.leaderboard.volunteer')}</th>
                                    <th scope="col" className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 hidden sm:table-cell">{t('pages.leaderboard.city')}</th>
                                    <th scope="col" aria-sort={sortBy === 'hours' ? 'descending' : 'none'} className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-24">{t('pages.leaderboard.hours')}</th>
                                    <th scope="col" aria-sort={sortBy === 'missions' ? 'descending' : 'none'} className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-24 hidden md:table-cell">{t('pages.leaderboard.missions')}</th>
                                    <th scope="col" aria-sort={sortBy === 'streak' ? 'descending' : 'none'} className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 w-24">
                                        {t('pages.leaderboard.streak', 'Серия')}
                                    </th>
                                    <th scope="col" className="w-12" aria-hidden="true" />
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRows.map((row) => (
                                    <tr
                                        key={row.id}
                                        className={`border-b border-stone-100 dark:border-gray-700 last:border-0 transition-colors ${row.isCurrentUser ? 'bg-amber-50/40' : 'hover:bg-stone-50/80 dark:hover:bg-gray-700/80'}`}
                                    >
                                        <td className="py-4 px-5">
                                            <span className="inline-flex items-center gap-1.5">
                                                {row.rank <= 3 && (
                                                    <Medal
                                                        size={20}
                                                        className={
                                                            row.rank === 1 ? 'text-amber-500' : row.rank === 2 ? 'text-stone-400 dark:text-gray-500' : 'text-amber-700'
                                                        }
                                                    />
                                                )}
                                                <span className="font-serif font-semibold text-stone-900 dark:text-gray-100 tabular-nums">{row.rank}</span>
                                            </span>
                                        </td>
                                        <td className="py-4 px-5">
                                            <Link
                                                to={`/profile/${row.id}`}
                                                className="flex items-center gap-3 group"
                                            >
                                                <InitialsAvatar name={row.name} src={row.avatar} className="w-10 h-10 rounded-xl shrink-0 border border-stone-100" />
                                                <span className="font-medium text-stone-900 dark:text-gray-100 group-hover:text-amber-700 transition-colors">
                                                    {row.name}
                                                    {row.isCurrentUser && (
                                                        <span className="ml-2 text-xs font-bold uppercase text-amber-700">
                                                            ({t('pages.leaderboard.you')})
                                                        </span>
                                                    )}
                                                </span>
                                            </Link>
                                        </td>
                                        <td className="py-4 px-5 hidden sm:table-cell">
                                            {row.city ? (
                                                <span className="inline-flex items-center gap-1.5 text-sm text-stone-500 dark:text-gray-400">
                                                    <MapPin size={14} className="shrink-0 text-stone-400 dark:text-gray-500" />
                                                    {row.city}
                                                </span>
                                            ) : (
                                                <span className="text-stone-300 dark:text-gray-600">—</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-5 text-right tabular-nums font-medium text-stone-700 dark:text-gray-300">
                                            {row.impactHours} {t('pages.leaderboard.hoursShort')}
                                        </td>
                                        <td className="py-4 px-5 text-right tabular-nums text-sm text-stone-500 dark:text-gray-400 hidden md:table-cell">
                                            {row.missionsCount}
                                        </td>
                                        <td className="py-4 px-5 text-right tabular-nums text-sm font-semibold">
                                            <span className={`inline-flex items-center gap-1.5 ${sortBy === 'streak' ? 'text-orange-600' : 'text-stone-500 dark:text-gray-400'}`}>
                                                <Flame size={14} />
                                                {row.currentStreak}
                                            </span>
                                        </td>
                                        <td className="py-4 px-5">
                                            <Link
                                                to={`/profile/${row.id}`}
                                                className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-stone-400 dark:text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                                aria-label={t('pages.leaderboard.viewProfile')}
                                            >
                                                <ChevronRight size={20} />
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </PageContainer>
    );
};

import React, { useMemo, useState } from 'react';
import { Trophy, ArrowLeft, Medal, Search, ChevronRight, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { ApplicationStatus, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

interface LeaderboardRow {
    id: string;
    name: string;
    avatar: string;
    city?: string;
    impactHours: number;
    missionsCount: number;
    rank: number;
    isCurrentUser: boolean;
}

export const VolunteerLeaderboardPage: React.FC = () => {
    const { t } = useTranslation();
    const { currentUser, users, applications } = useAppStore();
    const [search, setSearch] = useState('');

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
            name: u.name,
            avatar: u.avatar,
            city: u.city,
            impactHours: u.impactHours ?? 0,
            missionsCount: missionCountByUser[u.id] ?? 0,
            rank: 0,
            isCurrentUser: u.id === currentUser?.id,
        }));
        list.sort((a, b) => b.impactHours - a.impactHours);
        list.forEach((r, i) => { r.rank = i + 1; });
        return list;
    }, [users, currentUser?.id, applications]);

    const filteredRows = useMemo(() => {
        if (!search.trim()) return rows;
        const q = search.trim().toLowerCase();
        return rows.filter((r) => r.name.toLowerCase().includes(q) || (r.city?.toLowerCase().includes(q)));
    }, [rows, search]);

    if (!currentUser) return null;
    if (currentUser.role !== UserRole.VOLUNTEER) {
        return (
            <PageContainer>
                <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
            </PageContainer>
        );
    }

    const currentRow = rows.find((r) => r.isCurrentUser);

    return (
        <PageContainer>
            <div className="mb-8">
                <Link
                    to="/app"
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 mb-6 transition-colors"
                >
                    <ArrowLeft size={18} /> {t('nav.dashboard')}
                </Link>
                <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
                    {t('pages.leaderboard.title')}
                </h1>
                <p className="mt-3 text-stone-600 text-lg font-light max-w-2xl">
                    {t('pages.leaderboard.subtitle')}
                </p>
            </div>

            {currentRow && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8 p-6 rounded-[2rem] border-2 border-amber-200 bg-amber-50/60 shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-amber-100 shadow-sm">
                                <img src={currentRow.avatar} alt="" className="w-full h-full object-cover" />
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-amber-800/80">
                                    {t('pages.leaderboard.yourPosition')}
                                </p>
                                <p className="text-2xl font-serif text-stone-900 mt-0.5">
                                    {t('pages.leaderboard.yourRank', { rank: currentRow.rank, total: rows.length })}
                                </p>
                                <p className="text-sm text-stone-600 mt-1">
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

            <div className="mb-5">
                <div className="relative max-w-md">
                    <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t('pages.leaderboard.searchPlaceholder')}
                        className="w-full pl-11 pr-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all"
                        aria-label={t('pages.leaderboard.searchPlaceholder')}
                    />
                </div>
            </div>

            {filteredRows.length === 0 ? (
                <div className="bg-white rounded-[2.5rem] border border-stone-200 p-12 text-center shadow-sm">
                    <Trophy size={48} className="mx-auto text-stone-300 mb-4" />
                    <p className="text-stone-600 font-light">{t('pages.leaderboard.empty')}</p>
                </div>
            ) : (
                <div className="bg-white rounded-[2.5rem] border border-stone-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px]">
                            <thead>
                                <tr className="border-b border-stone-200 bg-stone-50/80">
                                    <th className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 w-20">{t('pages.leaderboard.rank')}</th>
                                    <th className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500">{t('pages.leaderboard.volunteer')}</th>
                                    <th className="text-left py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 hidden sm:table-cell">{t('pages.leaderboard.city')}</th>
                                    <th className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 w-24">{t('pages.leaderboard.hours')}</th>
                                    <th className="text-right py-4 px-5 text-xs font-bold uppercase tracking-wider text-stone-500 w-24 hidden md:table-cell">{t('pages.leaderboard.missions')}</th>
                                    <th className="w-12" aria-hidden="true" />
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRows.map((row) => (
                                    <tr
                                        key={row.id}
                                        className={`border-b border-stone-100 last:border-0 transition-colors ${row.isCurrentUser ? 'bg-amber-50/40' : 'hover:bg-stone-50/80'}`}
                                    >
                                        <td className="py-4 px-5">
                                            <span className="inline-flex items-center gap-1.5">
                                                {row.rank <= 3 && (
                                                    <Medal
                                                        size={20}
                                                        className={
                                                            row.rank === 1 ? 'text-amber-500' : row.rank === 2 ? 'text-stone-400' : 'text-amber-700'
                                                        }
                                                    />
                                                )}
                                                <span className="font-serif font-semibold text-stone-900 tabular-nums">{row.rank}</span>
                                            </span>
                                        </td>
                                        <td className="py-4 px-5">
                                            <Link
                                                to={`/profile/${row.id}`}
                                                className="flex items-center gap-3 group"
                                            >
                                                <div className="w-10 h-10 rounded-xl overflow-hidden bg-stone-100 shrink-0 border border-stone-100">
                                                    <img src={row.avatar} alt="" className="w-full h-full object-cover" />
                                                </div>
                                                <span className="font-medium text-stone-900 group-hover:text-amber-700 transition-colors">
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
                                                <span className="inline-flex items-center gap-1.5 text-sm text-stone-500">
                                                    <MapPin size={14} className="shrink-0 text-stone-400" />
                                                    {row.city}
                                                </span>
                                            ) : (
                                                <span className="text-stone-300">—</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-5 text-right tabular-nums font-medium text-stone-700">
                                            {row.impactHours} {t('pages.leaderboard.hoursShort')}
                                        </td>
                                        <td className="py-4 px-5 text-right tabular-nums text-sm text-stone-500 hidden md:table-cell">
                                            {row.missionsCount}
                                        </td>
                                        <td className="py-4 px-5">
                                            <Link
                                                to={`/profile/${row.id}`}
                                                className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-stone-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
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

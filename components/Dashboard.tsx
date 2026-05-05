import React, { useEffect, useMemo } from 'react';
import {
    Clock, Award, Calendar, CheckCircle, Users, Trophy,
    Target, Star, Settings, Plus, MapPin, Heart,
    Search, ArrowRight, Mail
} from 'lucide-react';
import { useAppStore } from '../store';
import { PageContainer } from './ui/Layouts';
import { ApplicationStatus, UserRole, OrgVerificationStatus, ReviewTargetType } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button, SkeletonCard, SkeletonTable } from './ui';
import { useTranslation } from 'react-i18next';
import { StreakWidget } from '../src/components/streak/StreakWidget';
import { getUserDisplayName } from '../utils/userLabels';

// --- Types for Local State ---
interface TeamMember {
    id: string;
    name: string;
    role: string; // e.g., "Координатор", "Медиа"
    avatar: string;
    status: 'online' | 'offline' | 'busy';
}

// --- Shared Components ---

const SectionHeader = ({ title, subtitle, action }: { title: string, subtitle?: string, action?: React.ReactNode }) => (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
        <div>
            <h3 className="text-2xl font-serif text-stone-900 dark:text-gray-100">{title}</h3>
            {subtitle && <p className="text-sm text-stone-500 dark:text-gray-400 font-light mt-1">{subtitle}</p>}
        </div>
        {action}
    </div>
);

const Badge = ({ icon: Icon, name, level, color }: { icon: React.ComponentType<{ size?: number }>; name: string; level: string; color: string }) => (
    <div className="flex flex-col items-center justify-center p-4 bg-white dark:bg-gray-800 border border-stone-100 dark:border-gray-700 rounded-[1.75rem] hover:border-stone-200 dark:hover:border-gray-600 transition-colors h-full">
        <div className={`w-11 h-11 rounded-full ${color} flex items-center justify-center mb-2`}>
            <Icon size={20} className="text-stone-700 dark:text-gray-300" />
        </div>
        <span className="font-serif font-medium text-stone-900 dark:text-gray-100 text-sm">{name}</span>
        <span className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-gray-500 mt-1">{level}</span>
    </div>
);

// --- Volunteer Dashboard Components ---

const VolunteerDashboard = () => {
    const { currentUser, applications, opportunities, users } = useAppStore();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const myApplications = useMemo(() => {
        if (!currentUser) return [];
        return applications
            .filter((a) => a.volunteerId === currentUser.id)
            .map((a) => ({ ...a, opportunity: opportunities.find((o) => o.id === a.opportunityId) }))
            .filter((a) => a.opportunity);
    }, [applications, currentUser, opportunities]);
    const activeApplications = myApplications.filter(
        (a) => a.status === ApplicationStatus.PENDING || a.status === ApplicationStatus.APPROVED
    );

    const completedMissionsCount = useMemo(
        () => (currentUser ? applications.filter((a) => a.volunteerId === currentUser.id && a.status === ApplicationStatus.COMPLETED).length : 0),
        [applications, currentUser],
    );

    const impactHours = currentUser?.impactHours ?? 0;
    const currentUserDisplayName = currentUser ? getUserDisplayName(currentUser) : '';
    const smilesMetric = Math.max(1, Math.round(impactHours * 12 + completedMissionsCount * 3));
    const xpMax = 2000;
    const xpCurrent = Math.min(Math.round(impactHours * 100), xpMax);
    const xpPct = xpMax > 0 ? (xpCurrent / xpMax) * 100 : 0;

    const { rank, totalVolunteers, topPercent } = useMemo(() => {
        const volunteers = users.filter((u) => u.role === UserRole.VOLUNTEER);
        const sorted = [...volunteers].sort((a, b) => (b.impactHours ?? 0) - (a.impactHours ?? 0));
        const idx = currentUser ? sorted.findIndex((u) => u.id === currentUser.id) : -1;
        const r = idx >= 0 ? idx + 1 : sorted.length;
        const n = sorted.length || 1;
        const pct = Math.min(100, Math.max(1, Math.ceil((r / n) * 100)));
        return { rank: r, totalVolunteers: n, topPercent: pct };
    }, [users, currentUser]);

    return (
        <PageContainer>
            <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-16">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-10">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500 mb-2 pl-1">{t('dashboard.vol.welcome')}</p>
                        <h1 className="text-5xl md:text-6xl font-serif text-stone-900 dark:text-gray-100 leading-none tracking-tight">
                            {currentUserDisplayName.split(' ')[0]}
                        </h1>
                        <p className="mt-3 text-stone-600 dark:text-gray-400 font-light text-lg max-w-lg leading-relaxed">
                            {t('dashboard.vol.impactLine', { smiles: smilesMetric })}
                        </p>
                        <div className="mt-5 max-w-md">
                            <div className="flex justify-between text-xs font-medium text-stone-500 dark:text-gray-400 mb-2">
                                <span>{t('dashboard.vol.pathTitle')}</span>
                                <span className="tabular-nums text-stone-700 dark:text-gray-300">{t('dashboard.vol.xpProgress', { current: xpCurrent, max: xpMax })}</span>
                            </div>
                            <div className="h-2.5 bg-stone-100 dark:bg-gray-700 rounded-full overflow-hidden">
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${xpPct}%` }}
                                    transition={{ duration: 1.2, ease: 'easeOut' }}
                                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-600"
                                />
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-4 shrink-0">
                        <button
                            type="button"
                            onClick={() => navigate('/settings')}
                            className="bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-700 dark:text-gray-300 px-8 py-5 rounded-2xl font-medium hover:bg-stone-50 dark:hover:bg-gray-700 hover:border-stone-300 dark:hover:border-gray-600 transition-all flex items-center gap-3 h-16 shadow-sm"
                        >
                            <Settings size={20} /> {t('dashboard.vol.profile')}
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/opportunities')}
                            className="bg-stone-900 text-white px-10 py-5 rounded-2xl font-medium hover:bg-stone-800 transition-all shadow-lg shadow-stone-900/25 flex items-center gap-3 h-16 group"
                        >
                            <Search size={20} /> {t('nav.findTask')}
                            <ArrowRight size={20} className="opacity-80 group-hover:translate-x-1 transition-transform duration-200" />
                        </button>
                    </div>
                </div>

                {/* Карточки метрик — кликабельны, ведут на отдельные страницы */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <Link to="/app/completed" className="block">
                        <motion.div role="article" aria-label={`${t('dashboard.vol.metrics.completed')}: ${completedMissionsCount}`} whileHover={{ y: -4 }} className="bg-white dark:bg-gray-800 p-6 rounded-[2rem] border border-stone-200 dark:border-gray-700 flex flex-col justify-between h-40 shadow-sm hover:shadow-lg hover:border-stone-300 dark:hover:border-gray-600 transition-all duration-200 cursor-pointer">
                            <div className="flex justify-between items-start">
                                <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600"><CheckCircle size={22} /></div>
                                <span className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-gray-500">{t('dashboard.vol.metrics.completed')}</span>
                            </div>
                            <div>
                                <div className="text-4xl font-serif text-stone-900 dark:text-gray-100 tracking-tight tabular-nums">{completedMissionsCount}</div>
                                <p className="mt-1 text-sm text-stone-500 dark:text-gray-400 font-medium">{t('dashboard.vol.metrics.completedHint')}</p>
                            </div>
                        </motion.div>
                    </Link>
                    <Link to="/hours" className="block">
                        <motion.div role="article" aria-label={`${t('dashboard.vol.metrics.impact')}: ${currentUser?.impactHours} ${t('common.hours', 'hours')}`} whileHover={{ y: -4 }} className="bg-amber-50/50 p-6 rounded-[2rem] border border-amber-100 flex flex-col justify-between h-40 shadow-sm hover:shadow-lg hover:border-amber-200 transition-all duration-200 cursor-pointer">
                            <div className="flex justify-between items-start">
                                <div className="p-3 bg-white dark:bg-gray-800 rounded-xl text-amber-600 shadow-sm"><Clock size={22} /></div>
                                <span className="text-xs font-bold uppercase tracking-wider text-amber-800/70">{t('dashboard.vol.metrics.impact')}</span>
                            </div>
                            <div>
                                <div className="text-4xl font-serif text-stone-900 dark:text-gray-100 tracking-tight">{t('dashboard.hoursShort', { hours: currentUser?.impactHours })}</div>
                                <p className="mt-1 text-sm text-amber-900/80 font-medium">{t('dashboard.vol.metrics.impactHint')}</p>
                            </div>
                        </motion.div>
                    </Link>
                    <Link to="/app/leaderboard" className="block">
                        <motion.div role="article" aria-label={`${t('dashboard.vol.metrics.rank')}: ${rank} / ${totalVolunteers}`} whileHover={{ y: -4 }} className="bg-white dark:bg-gray-800 p-6 rounded-[2rem] border border-stone-200 dark:border-gray-700 flex flex-col justify-between h-40 shadow-sm hover:shadow-lg hover:border-stone-300 dark:hover:border-gray-600 transition-all duration-200 cursor-pointer">
                            <div className="flex justify-between items-start">
                                <div className="p-3 bg-stone-100 dark:bg-gray-700 rounded-xl text-stone-600 dark:text-gray-400"><Trophy size={22} /></div>
                                <span className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-gray-500">{t('dashboard.vol.metrics.rank')}</span>
                            </div>
                            <div>
                                <div className="text-4xl font-serif text-stone-900 dark:text-gray-100 tracking-tight tabular-nums leading-tight">
                                    {t('dashboard.vol.metrics.rankPlace', { rank, total: totalVolunteers })}
                                </div>
                                <p className="mt-1 text-sm text-stone-500 dark:text-gray-400 font-medium">
                                    {t('dashboard.vol.metrics.rankTop', { percent: topPercent })} · {t('dashboard.vol.metrics.rankHint')}
                                </p>
                            </div>
                        </motion.div>
                    </Link>
                </div>
            </motion.header>

            {/* Блок: заявки слева (2/3), награды справа (1/3) — заголовки одной высоты, контент на одном уровне */}
            <section aria-label={t('dashboard.vol.activeTitle')} className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
                <div className="lg:col-span-2 min-w-0 flex flex-col">
                    <div className="min-h-[4.5rem] flex flex-col justify-end">
                        <SectionHeader title={t('dashboard.vol.activeTitle')} subtitle={t('dashboard.vol.activeSubtitle')} />
                    </div>
                    {activeApplications.length > 0 ? (
                        <div className="bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 rounded-[2.5rem] p-6 shadow-sm">
                            <div className="space-y-3">
                                {activeApplications.slice(0, 4).map((app) => (
                                    <button
                                        key={app.id}
                                        type="button"
                                        className="w-full text-left p-4 rounded-2xl border border-stone-100 dark:border-gray-700 hover:border-stone-200 dark:hover:border-gray-600 hover:bg-stone-50/60 dark:hover:bg-gray-700/60 transition-all min-h-[5.5rem] max-h-[5.5rem] h-[5.5rem] flex flex-col overflow-hidden box-border"
                                        onClick={() => navigate(`/opportunities/${app.opportunity?.id}`)}
                                    >
                                        {/* Фиксированная высота блока — названия и организации на одном уровне во всех карточках */}
                                        <div className="flex items-start justify-between gap-3 h-[2.5rem] shrink-0">
                                            <div className="min-w-0 flex-1 overflow-hidden">
                                                <div className="font-serif text-base text-stone-900 dark:text-gray-100 truncate leading-5">{app.opportunity?.title}</div>
                                                <div className="text-sm text-stone-500 dark:text-gray-400 truncate leading-4 mt-0.5">{app.opportunity?.organization}</div>
                                            </div>
                                            <span
                                                className={`shrink-0 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg self-start ${
                                                    app.status === ApplicationStatus.APPROVED ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-amber-50 text-amber-700 border border-amber-100'
                                                }`}
                                            >
                                                {app.status === ApplicationStatus.APPROVED ? t('dashboard.vol.activeApproved') : t('dashboard.vol.activePending')}
                                            </span>
                                        </div>
                                        <div className="text-sm text-stone-500 dark:text-gray-400 flex items-center gap-2 min-h-[1.25rem] mt-auto shrink-0">
                                            <MapPin size={12} className="shrink-0 text-stone-400 dark:text-gray-500" />
                                            <span className="truncate leading-5">{app.opportunity?.location}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate('/my-applications')}
                                className="mt-4 text-sm font-semibold text-stone-600 dark:text-gray-400 hover:text-stone-900 dark:hover:text-gray-100 transition-colors"
                            >
                                {t('nav.myApplications')} →
                            </button>
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 rounded-[2.5rem] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <p className="text-stone-600 dark:text-gray-400 text-base font-light leading-relaxed">
                                {t('dashboard.vol.activeEmptyTitle')}. {t('dashboard.vol.activeEmptyDesc')}
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate('/opportunities')}
                                className="shrink-0 inline-flex items-center gap-2 bg-stone-900 text-white px-6 py-3.5 rounded-2xl font-medium hover:bg-stone-800 transition-all text-sm"
                            >
                                {t('dashboard.vol.activeEmptyAction')}
                                <ArrowRight size={18} className="opacity-80" />
                            </button>
                        </div>
                    )}
                </div>
                <div className="min-w-0 flex flex-col">
                    <div className="mb-4">
                        <StreakWidget />
                    </div>
                    <div className="min-h-[4.5rem] flex flex-col justify-end">
                        <SectionHeader
                            title={t('dashboard.vol.badgesTitle')}
                            action={
                            <button
                                type="button"
                                onClick={() => navigate('/achievements')}
                                className="text-xs font-bold uppercase tracking-widest text-stone-600 dark:text-gray-400 hover:text-stone-900 dark:hover:text-gray-100 border-b border-transparent hover:border-stone-900 dark:hover:border-gray-100 pb-0.5 transition-colors"
                            >
                                {t('dashboard.vol.badgesAction')}
                            </button>
                        }
                        />
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-5 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 shadow-sm">
                        <div className="grid grid-cols-2 gap-2.5">
                            <Badge icon={Target} name={t('dashboard.vol.badges.firstStep')} level={t('dashboard.vol.badges.got')} color="bg-emerald-100" />
                            <Badge icon={Star} name={t('dashboard.vol.badges.mentor')} level="Lvl 2" color="bg-amber-100" />
                            <Badge icon={Heart} name={t('dashboard.vol.badges.kindHeart')} level="Lvl 5" color="bg-rose-100" />
                            <Badge icon={Award} name={t('dashboard.vol.badges.legend')} level={t('dashboard.vol.badges.locked')} color="bg-stone-100 dark:bg-gray-700 grayscale opacity-60" />
                        </div>
                    </div>
                </div>
            </section>
        </PageContainer>
    );
};

// --- Organizer Dashboard Components ---

const TeamMemberCard: React.FC<{ member: TeamMember }> = ({ member }) => (
    <div className="flex items-center gap-4 p-5 bg-white dark:bg-gray-800 border border-stone-100 dark:border-gray-700 rounded-[2rem] hover:border-stone-300 dark:hover:border-gray-600 transition-colors cursor-pointer group shadow-sm hover:shadow-md">
        <div className="relative">
            <div className="w-14 h-14 rounded-[1.2rem] overflow-hidden bg-stone-100 dark:bg-gray-700">
                <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
            </div>
            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                member.status === 'online' ? 'bg-emerald-500' : 
                member.status === 'busy' ? 'bg-amber-500' : 'bg-stone-300'
            }`} />
        </div>
        <div className="flex-grow">
            <h4 className="font-serif font-bold text-stone-900 dark:text-gray-100 text-lg leading-tight group-hover:text-amber-700 transition-colors">{member.name}</h4>
            <p className="text-xs text-stone-500 dark:text-gray-400 font-medium mt-1">{member.role}</p>
        </div>
        <button className="p-3 text-stone-300 dark:text-gray-500 hover:text-stone-900 dark:hover:text-gray-100 transition-colors rounded-xl hover:bg-stone-50 dark:hover:bg-gray-700">
            <Mail size={18} />
        </button>
    </div>
);

const OrganizerDashboard = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { applications, opportunities, orgMembers, users, reviews, loadOrgMembers, loadOrganizerOpportunities, loadApplications, orgVerifications } = useAppStore();
    const currentUser = useAppStore((s) => s.currentUser);

    useEffect(() => {
        if (currentUser?.role === UserRole.ORGANIZER) void loadOrgMembers();
    }, [currentUser?.id, currentUser?.role, loadOrgMembers]);

    useEffect(() => {
        if (currentUser?.role !== UserRole.ORGANIZER) return;
        void loadOrganizerOpportunities();
        void loadApplications({ organizerId: currentUser.id, page: { limit: 100 } });
    }, [currentUser?.id, currentUser?.role, loadApplications, loadOrganizerOpportunities]);

    const orgId = useMemo(() => orgMembers.find((m) => m.userId === currentUser?.id)?.organizationId ?? null, [currentUser?.id, orgMembers]);

    const myOpportunityIds = useMemo(() => {
        const uid = currentUser?.id;
        if (!uid && !orgId) return new Set<string>();
        return new Set(
            opportunities
                .filter((o) => o.organizerId === uid || (orgId != null && o.organizationId === orgId))
                .map((o) => o.id)
        );
    }, [currentUser?.id, orgId, opportunities]);

    const myApplications = useMemo(() => applications.filter(a => myOpportunityIds.has(a.opportunityId)), [applications, myOpportunityIds]);
    const incoming = useMemo(() => myApplications.filter(a => a.status === ApplicationStatus.PENDING), [myApplications]);
    const approved = useMemo(() => myApplications.filter(a => a.status === ApplicationStatus.APPROVED), [myApplications]);

    const orgVerificationLatest = useMemo(
        () => orgVerifications.filter((r) => r.orgUserId === currentUser?.id).sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1))[0] ?? null,
        [currentUser?.id, orgVerifications]
    );
    const orgVerificationStatus = orgVerificationLatest?.status ?? OrgVerificationStatus.NOT_SUBMITTED;
    const orgTrust = useMemo(() => {
        const uid = currentUser?.id;
        if (!uid) return { rating: null as number | null, count: 0 };

        const directRatings = reviews
            .filter((r) =>
                (r.targetType === ReviewTargetType.ORGANIZATION &&
                    (r.targetId === uid || r.targetId === orgId || myOpportunityIds.has(r.opportunityId))) ||
                (r.targetType === ReviewTargetType.OPPORTUNITY && myOpportunityIds.has(r.opportunityId))
            )
            .map((r) => r.rating)
            .filter((rating) => Number.isFinite(rating));

        if (directRatings.length > 0) {
            const sum = directRatings.reduce((acc, rating) => acc + rating, 0);
            return { rating: Math.round((sum / directRatings.length) * 10) / 10, count: directRatings.length };
        }

        const orgRatings = new Map<string, { rating: number; count: number }>();
        opportunities
            .filter(
                (o) =>
                    (o.organizerId === uid || (orgId != null && o.organizationId === orgId)) &&
                    o.orgAvgRating != null &&
                    Number.isFinite(o.orgAvgRating) &&
                    o.orgReviewCount > 0
            )
            .forEach((o) => {
                const key = o.organizationId || o.organizerId || o.id;
                if (!orgRatings.has(key)) {
                    orgRatings.set(key, { rating: o.orgAvgRating ?? 0, count: o.orgReviewCount });
                }
            });

        const ratedOrganizations = [...orgRatings.values()];
        const totalReviews = ratedOrganizations.reduce((acc, o) => acc + o.count, 0);
        if (totalReviews === 0) return { rating: null as number | null, count: 0 };

        const weighted = ratedOrganizations.reduce(
            (acc, o) => acc + o.rating * o.count,
            0
        );
        return { rating: Math.round((weighted / totalReviews) * 10) / 10, count: totalReviews };
    }, [currentUser?.id, myOpportunityIds, opportunities, orgId, reviews]);
    const myTeam: TeamMember[] = useMemo(() => {
        if (!orgId) return [];
        return orgMembers
            .filter((m) => m.organizationId === orgId)
            .map((m) => {
                const u = users.find((x) => x.id === m.userId);
                const roleKey = `orgTeam.roles.${m.role.toLowerCase()}`;
                return {
                    id: m.id,
                    name: u?.name ?? t('orgTeam.unknownUser'),
                    role: t(roleKey),
                    avatar: u?.avatar ?? '/placeholder.svg',
                    status: 'offline' as const,
                };
            });
    }, [orgId, orgMembers, users, t]);

    return (
        <PageContainer>
             <motion.header initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} className="mb-16">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                    <div>
                        <div className="text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500 mb-3 pl-1">{t('dashboard.org.kicker')}</div>
                        <h1 className="text-5xl md:text-7xl font-serif text-stone-900 dark:text-gray-100 leading-none tracking-tight">
                            {t('dashboard.org.titleLine1')} <br />
                            <span className="italic text-stone-400 dark:text-gray-500">{t('dashboard.org.titleLine2')}</span>
                        </h1>
                    </div>
                    <div className="flex gap-4">
                        <button onClick={() => navigate('/settings')} className="bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-900 dark:text-gray-100 px-8 py-5 rounded-2xl font-medium hover:bg-stone-50 dark:hover:bg-gray-700 transition-all flex items-center gap-3 h-16 shadow-sm">
                            <Settings size={20} /> {t('nav.settings')}
                        </button>
                        <button onClick={() => navigate('/create-event')} className="bg-stone-900 text-white px-10 py-5 rounded-2xl font-medium hover:bg-stone-800 transition-all shadow-xl shadow-stone-900/20 flex items-center gap-3 h-16 group">
                            <Plus size={20} /> 
                            {t('dashboard.org.createEvent')}
                            <ArrowRight size={20} className="opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-300" />
                        </button>
                    </div>
                </div>
                
                {/* Quick Stats Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                     <motion.div role="article" aria-label={`${t('dashboard.org.stats.currentInitiatives')}: ${myOpportunityIds.size}`} whileHover={{y:-5}} className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 flex flex-col justify-between h-48 shadow-sm hover:shadow-xl transition-all">
                        <div className="flex justify-between items-start">
                            <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-700"><Calendar size={24} /></div>
                            <span className="text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide">{t('dashboard.org.stats.active')}</span>
                        </div>
                        <div>
                            <div className="text-5xl font-serif text-stone-900 dark:text-gray-100 mb-1">{myOpportunityIds.size}</div>
                            <div className="text-xs text-stone-500 dark:text-gray-400 font-medium uppercase tracking-wide">{t('dashboard.org.stats.currentInitiatives')}</div>
                        </div>
                     </motion.div>
                     <motion.div role="article" aria-label={`${t('dashboard.org.stats.newApplicants')}: ${incoming.length}`} whileHover={{y:-5}} className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 flex flex-col justify-between h-48 shadow-sm hover:shadow-xl transition-all">
                        <div className="flex justify-between items-start">
                             <div className="p-3 bg-rose-50 rounded-2xl text-rose-700"><Users size={24} /></div>
                            <span className="text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide">{t('dashboard.org.stats.needsAttention')}</span>
                        </div>
                        <div>
                            <div className="text-5xl font-serif text-stone-900 dark:text-gray-100 mb-1">{incoming.length}</div>
                            <div className="text-xs text-stone-500 dark:text-gray-400 font-medium uppercase tracking-wide">{t('dashboard.org.stats.newApplicants')}</div>
                        </div>
                     </motion.div>
                     <motion.div role="article" aria-label={`${t('dashboard.org.stats.fillRate')}: ${Math.min(99, Math.round((approved.length / Math.max(1, incoming.length + approved.length)) * 100))}%`} whileHover={{y:-5}} className="bg-stone-900 p-8 rounded-[2.5rem] text-white flex flex-col justify-between h-48 shadow-2xl shadow-stone-900/20">
                        <div className="flex justify-between items-start">
                             <div className="p-3 bg-white/10 rounded-2xl text-stone-300"><CheckCircle size={24} /></div>
                        </div>
                        <div>
                            <div className="text-5xl font-serif mb-1">{Math.min(99, Math.round((approved.length / Math.max(1, incoming.length + approved.length)) * 100))}%</div>
                            <div className="text-xs text-stone-400 dark:text-gray-500 font-medium uppercase tracking-wide">{t('dashboard.org.stats.fillRate')}</div>
                        </div>
                     </motion.div>
                     <motion.div role="article" aria-label={`${t('dashboard.org.stats.trust')}: ${orgTrust.rating != null ? orgTrust.rating.toFixed(1) : '—'}`} whileHover={{y:-5}} className="bg-amber-100 p-8 rounded-[2.5rem] border border-amber-200 flex flex-col justify-between h-48 shadow-lg shadow-amber-100/50">
                        <div className="flex justify-between items-start">
                             <div className="p-3 bg-amber-200 rounded-2xl text-amber-800"><Star size={24} /></div>
                        </div>
                        <div>
                            <div className="text-5xl font-serif text-amber-900 mb-1 tabular-nums">
                                {orgTrust.rating != null ? orgTrust.rating.toFixed(1) : '—'}
                            </div>
                            <div className="text-xs text-amber-800 font-medium uppercase tracking-wide">{t('dashboard.org.stats.trust')}</div>
                            {orgTrust.count > 0 && (
                                <div className="mt-1 text-[10px] text-amber-800/70 font-semibold uppercase tracking-widest">
                                    {t('profile.reviewsCount', { count: orgTrust.count })}
                                </div>
                            )}
                        </div>
                     </motion.div>
                </div>
            </motion.header>

            {/* Org verification status */}
            <div className="mb-10">
                <div className="flex flex-wrap items-center justify-between gap-4 p-6 bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 rounded-[2rem] shadow-sm">
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-stone-500 dark:text-gray-400">{t('orgVerificationFlow.kicker')}</span>
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                            orgVerificationStatus === OrgVerificationStatus.APPROVED ? 'bg-emerald-50 text-emerald-700' :
                            orgVerificationStatus === OrgVerificationStatus.IN_REVIEW ? 'bg-amber-50 text-amber-800' :
                            orgVerificationStatus === OrgVerificationStatus.REJECTED ? 'bg-red-50 text-red-700' :
                            'bg-stone-100 dark:bg-gray-700 text-stone-600 dark:text-gray-400'
                        }`}>
                            {orgVerificationStatus === OrgVerificationStatus.NOT_SUBMITTED && t('orgVerificationFlow.status.notSubmitted')}
                            {orgVerificationStatus === OrgVerificationStatus.IN_REVIEW && t('orgVerificationFlow.status.inReview')}
                            {orgVerificationStatus === OrgVerificationStatus.APPROVED && t('orgVerificationFlow.status.approved')}
                            {orgVerificationStatus === OrgVerificationStatus.REJECTED && t('orgVerificationFlow.status.rejected')}
                        </span>
                    </div>
                    {(orgVerificationStatus === OrgVerificationStatus.NOT_SUBMITTED || orgVerificationStatus === OrgVerificationStatus.REJECTED) && (
                        <Button onClick={() => navigate('/org/verification')} variant="primary" className="rounded-xl">
                            {t('orgVerificationFlow.ctaSubmit')}
                        </Button>
                    )}
                </div>
            </div>

            {/* TEAM MANAGEMENT SECTION */}
            <div className="mb-20">
                 <SectionHeader 
                    title={t('dashboard.org.teamTitle')} 
                    subtitle={t('dashboard.org.teamSubtitle')} 
                    action={
                        <button type="button" onClick={() => navigate('/org/team')} className="text-xs font-bold uppercase tracking-widest text-stone-900 dark:text-gray-100 border-b border-stone-200 dark:border-gray-700 hover:border-stone-900 dark:hover:border-gray-100 pb-0.5 transition-colors">
                            {t('dashboard.org.manageRoles')}
                        </button>
                    }
                />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {myTeam.length > 0 ? (
                        myTeam.map((member) => (
                            <TeamMemberCard key={member.id} member={member} />
                        ))
                    ) : (
                        <div className="col-span-full md:col-span-3 flex items-center justify-center p-8 border-2 border-dashed border-stone-200 dark:border-gray-700 rounded-[2rem] bg-stone-50/50 dark:bg-gray-800/50 text-stone-500 dark:text-gray-400 text-center">
                            <p className="text-sm font-medium">{t('orgTeam.noMembers')}</p>
                        </div>
                    )}
                    <button type="button" onClick={() => navigate('/org/team')} className="flex items-center justify-center gap-3 p-6 border-2 border-dashed border-stone-200 dark:border-gray-700 rounded-[2rem] text-stone-400 dark:text-gray-500 hover:text-stone-600 dark:hover:text-gray-400 hover:border-stone-400 dark:hover:border-gray-600 transition-colors h-full min-h-[100px] bg-stone-50/50 dark:bg-gray-800/50">
                        <Plus size={24} />
                        <span className="text-sm font-bold uppercase tracking-wider">{t('dashboard.org.invite')}</span>
                    </button>
                </div>
            </div>

            {/* Поток волонтёров — компактный блок со ссылкой на отдельную страницу */}
            <div className="mb-24">
                <SectionHeader title={t('dashboard.org.flowTitle')} subtitle={t('dashboard.org.flowSubtitle')} />
                <motion.div
                    whileHover={{ y: -4 }}
                    className="bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 rounded-[2.5rem] p-8 shadow-sm hover:shadow-xl transition-all flex flex-col md:flex-row md:items-center md:justify-between gap-6"
                >
                    <div className="flex-1">
                        {incoming.length > 0 || approved.length > 0 ? (
                            <p className="text-stone-700 dark:text-gray-300 text-lg font-light leading-relaxed">
                                {t('dashboard.org.flowSummary', { incoming: incoming.length, approved: approved.length })}
                            </p>
                        ) : (
                            <p className="text-stone-500 dark:text-gray-400 text-lg font-light leading-relaxed">
                                {t('dashboard.org.flowSummaryNone')}
                            </p>
                        )}
                        {incoming.length > 0 && (
                            <p className="mt-2 text-sm text-rose-600 font-medium">
                                {t('dashboard.org.flowSummaryNew', { count: incoming.length })}
                            </p>
                        )}
                    </div>
                    <div className="flex-shrink-0">
                        <button
                            type="button"
                            onClick={() => navigate('/org/flow')}
                            className="inline-flex items-center gap-3 bg-stone-900 text-white px-8 py-5 rounded-2xl font-medium hover:bg-stone-800 transition-all shadow-lg shadow-stone-900/20 group"
                        >
                            {t('dashboard.org.goToFlow')}
                            <ArrowRight size={20} className="opacity-80 group-hover:translate-x-1 transition-transform" />
                        </button>
                    </div>
                </motion.div>
            </div>
        </PageContainer>
    );
};

export const Dashboard: React.FC = () => {
    const { currentUser, isLoading } = useAppStore();
    const { t } = useTranslation();

    if (isLoading) {
        return (
            <PageContainer>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <SkeletonCard key={index} />
                    ))}
                </div>
                <div className="bg-white dark:bg-gray-800 p-6 rounded-[2rem] border border-stone-200 dark:border-gray-700">
                    <SkeletonTable rows={5} cols={4} />
                </div>
            </PageContainer>
        );
    }

    if (!currentUser) return <div>{t('common.accessDenied')}</div>;

    return currentUser.role === UserRole.ORGANIZER 
        ? <OrganizerDashboard /> 
        : <VolunteerDashboard />;
};

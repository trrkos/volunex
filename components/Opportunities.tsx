/* eslint-disable react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { motion, AnimatePresence } from 'framer-motion';
import { Filter, MapPin, ArrowRight, Search, Sparkles, Star } from 'lucide-react';
import { ApplicationStatus, Opportunity, OpportunityType, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { useAppStore } from '../store';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, Input, SelectField, SkeletonCard, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { getApiErrorMessage } from '../utils/apiError';
import type { ApiError } from '../api';
import { getVolunteerOpportunityMatch } from '../utils/matching';
import { useABTracking } from '../src/hooks/useABTracking';
import { getCategoryLabel } from '../utils/categoryLabels';
import { formatPublicDate } from '../utils/dateLabels';

// --- Helper Components ---

const normalizeCatalogSearchText = (value: string | null | undefined): string =>
    (value ?? '').toLocaleLowerCase('ru-RU').replace(/\u0451/g, '\u0435').trim();

const getCatalogSearchHaystack = (opportunity: Opportunity): string =>
    [
        opportunity.title,
        opportunity.organization,
        opportunity.description,
        opportunity.location,
        opportunity.category,
        getCategoryLabel(opportunity.category),
        ...(opportunity.tags ?? []),
    ].map(normalizeCatalogSearchText).join(' ');

const CATALOG_SEARCH_STOPWORDS = new Set([
    'хочу',
    'найти',
    'показать',
    'подобрать',
    'проект',
    'проекты',
    'проектов',
    'помощь',
    'помочь',
    'помогать',
    'волонтерство',
    'волонтерства',
    'волонтёрство',
    'волонтёрства',
]);

const getCatalogSearchTerms = (value: string): string[] =>
    Array.from(new Set(
        normalizeCatalogSearchText(value)
            .split(/\s+/)
            .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
            .filter((term) => term.length > 2 && !CATALOG_SEARCH_STOPWORDS.has(term)),
    ));

const getCatalogSearchStem = (term: string): string => {
    if (term.includes('-')) return term;
    if (term.length <= 5) return term;
    return term.replace(/(иями|ями|ами|ого|ему|ыми|ими|ая|ое|ые|ий|ый|ой|ам|ям|ах|ях|ов|ев|ом|ем|е|у|ю|а|я|ы|и)$/u, '');
};

const matchesCatalogSearchQuery = (opportunity: Opportunity, query: string): boolean => {
    const normalizedQuery = normalizeCatalogSearchText(query);
    if (!normalizedQuery) return true;

    const haystack = getCatalogSearchHaystack(opportunity);
    if (haystack.includes(normalizedQuery)) return true;

    const terms = getCatalogSearchTerms(normalizedQuery);
    if (terms.length === 0) return true;

    return terms.every((term) => {
        const stem = getCatalogSearchStem(term);
        return haystack.includes(term) || (stem.length > 2 && haystack.includes(stem));
    });
};

const SEARCH_DEBOUNCE_MS = 350;

const ProgressBar = ({ current, total, minimal = false }: { current: number, total: number, minimal?: boolean }) => {
    const percentage = Math.min(100, (current / total) * 100);
    const isUrgent = percentage > 80;
    const { t } = useTranslation();

    return (
        <div className="w-full">
            {!minimal && (
                <div className="flex justify-between text-[10px] uppercase tracking-wider mb-2 font-medium">
                    <span className={isUrgent ? "text-amber-600" : "text-stone-400 dark:text-gray-500"}>
                        {isUrgent ? t('opportunities.card.spotsUrgent') : t('opportunities.card.participants')}
                    </span>
                    <span className="text-stone-900 dark:text-gray-100">{current} / {total}</span>
                </div>
            )}
            <div className="h-1.5 w-full bg-stone-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={`h-full rounded-full ${isUrgent ? 'bg-amber-500' : 'bg-stone-800 dark:bg-gray-200'}`}
                />
            </div>
        </div>
    );
};

const isUsefulImage = (src?: string | null): src is string => {
    const normalized = (src ?? '').trim();
    return normalized.length > 0 && !normalized.includes('placeholder.svg');
};

const OpportunityImage: React.FC<{ src?: string | null; title: string }> = ({ src, title }) => {
    const [failed, setFailed] = useState(false);

    if (!isUsefulImage(src) || failed) {
        return (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-50 via-amber-50 to-stone-100">
                <div className="text-center">
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 text-emerald-700 shadow-sm">
                        <Sparkles size={22} />
                    </div>
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Доброе дело</p>
                </div>
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
            onError={() => setFailed(true)}
        />
    );
};

// --- Card Component ---
const OpportunityCard: React.FC<{
    opp: Opportunity;
    onClick: () => void;
    index: number;
    applicationStatus?: ApplicationStatus;
    matchScore?: number;
    matchReason?: string;
    onABClick?: (opportunityId: string, position: number) => void;
}> = ({ opp, onClick, index, applicationStatus, matchScore, matchReason, onABClick }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const isUrgent = (opp.spotsFilled / opp.spotsTotal) > 0.8;
    const showHidden = !!opp.isHidden;
    const showArchived = !!opp.isArchived;
    const showClosed = !!opp.isClosed;
    const statusLabel = applicationStatus
        ? {
            [ApplicationStatus.PENDING]: t('opportunities.status.pending'),
            [ApplicationStatus.APPROVED]: t('opportunities.status.approved'),
            [ApplicationStatus.REJECTED]: t('opportunities.status.rejected'),
            [ApplicationStatus.COMPLETED]: t('opportunities.status.completed'),
        }[applicationStatus]
        : null;
    const openCard = () => {
        onABClick?.(opp.id, index);
        onClick();
    };

    return (
        <motion.div 
            role="listitem"
            tabIndex={0}
            aria-label={`${t('common.more')}: ${opp.title}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1, duration: 0.5 }}
            onClick={openCard}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openCard();
                }
            }}
            className="group bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 dark:border-gray-700 overflow-hidden flex flex-col h-full hover:shadow-xl hover:shadow-stone-200/50 hover:border-stone-300 dark:hover:border-gray-600 transition-all duration-300 cursor-pointer relative"
        >
            <div className="relative h-64 overflow-hidden">
                <div className="w-full h-full">
                     <OpportunityImage src={opp.imageUrl} title={opp.title} />
                </div>
                <div className="absolute inset-0 bg-stone-900/0 group-hover:bg-stone-900/10 transition-colors z-10 duration-500" />
                
                <div className="absolute top-4 left-4 z-20 flex flex-wrap gap-2">
                    <span className="px-3 py-1.5 bg-white/95 backdrop-blur-md text-[10px] font-bold text-stone-900 uppercase tracking-wider rounded-full shadow-sm border border-white/50">
                        {getCategoryLabel(opp.category)}
                    </span>
                    <span className="px-3 py-1.5 bg-stone-900/90 text-[10px] font-bold text-white uppercase tracking-wider rounded-full shadow-sm border border-stone-900/40">
                        {opp.type === OpportunityType.REMOTE
                            ? t('opportunities.types.remote')
                            : opp.type === OpportunityType.LONG_TERM
                              ? t('opportunities.types.longTerm')
                              : t('opportunities.types.event')}
                    </span>
                    {statusLabel && (
                        <span
                            className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-full shadow-sm border ${
                                applicationStatus === ApplicationStatus.APPROVED
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                    : applicationStatus === ApplicationStatus.PENDING
                                      ? 'bg-amber-50 text-amber-700 border-amber-100'
                                      : applicationStatus === ApplicationStatus.REJECTED
                                        ? 'bg-stone-100 text-stone-600 border-stone-200'
                                        : 'bg-stone-50 text-stone-700 border-stone-200'
                            }`}
                        >
                            {statusLabel}
                        </span>
                    )}
                    {showHidden && (
                        <span className="px-3 py-1.5 bg-stone-900/90 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider rounded-full shadow-sm border border-stone-900/40">
                            {t('opportunities.badges.hidden')}
                        </span>
                    )}
                    {showArchived && (
                        <span className="px-3 py-1.5 bg-stone-100/95 backdrop-blur-md text-[10px] font-bold text-stone-700 uppercase tracking-wider rounded-full shadow-sm border border-stone-200">
                            {t('opportunities.badges.archived')}
                        </span>
                    )}
                    {showClosed && (
                        <span className="px-3 py-1.5 bg-amber-500/95 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider rounded-full shadow-sm border border-amber-400/40">
                            {t('opportunities.badges.closed')}
                        </span>
                    )}
                    {isUrgent && (
                        <span className="px-3 py-1.5 bg-amber-500/95 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider rounded-full shadow-sm flex items-center gap-1">
                            <Sparkles size={10} fill="currentColor" /> {t('opportunities.card.hot')}
                        </span>
                    )}
                    {matchScore != null && (
                        <span className="px-3 py-1.5 bg-amber-500 text-white text-[11px] font-bold rounded-full shadow-sm tabular-nums" title={matchReason}>
                            {matchScore}%
                        </span>
                    )}
                </div>
            </div>

            <div className="p-6 flex flex-col flex-grow relative bg-white dark:bg-gray-800">
                <div className="flex items-center gap-3 mb-3 flex-wrap">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/profile/${opp.organizerId}`);
                        }}
                        className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400 hover:text-amber-700 flex items-center gap-1"
                        aria-label={t('nav.profile')}
                    >
                        {opp.organization}
                        {opp.orgIsVerified && (
                            <span className="text-emerald-600" title="Верифицированная организация">✓</span>
                        )}
                    </button>
                    {opp.orgAvgRating != null && opp.orgReviewCount > 0 && (
                        <>
                            <span className="w-1 h-1 rounded-full bg-stone-300"></span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                                <Star size={12} className="text-amber-500" />
                                {opp.orgAvgRating.toFixed(1)} ({opp.orgReviewCount})
                            </span>
                        </>
                    )}
                    <span className="w-1 h-1 rounded-full bg-stone-300"></span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-gray-400">{formatPublicDate(opp.date)}</span>
                </div>

                <h3 className="text-xl font-serif text-stone-900 dark:text-gray-100 leading-snug mb-3 group-hover:text-amber-700 transition-colors line-clamp-2">
                    {opp.title}
                </h3>

                <div className="flex items-center text-xs text-stone-500 dark:text-gray-400 gap-2 mb-6">
                    <MapPin size={14} className="shrink-0 text-stone-400 dark:text-gray-500" /> 
                    <span className="truncate">{opp.location}</span>
                </div>

                <div className="mt-auto pt-5 border-t border-stone-100 dark:border-gray-700 flex items-center justify-between">
                    <div className="flex items-center gap-3 w-2/3">
                        <ProgressBar current={opp.spotsFilled} total={opp.spotsTotal} minimal />
                    </div>
                    <div className="w-10 h-10 rounded-full border border-stone-200 dark:border-gray-700 flex items-center justify-center text-stone-400 dark:text-gray-500 group-hover:bg-stone-900 group-hover:text-white group-hover:border-stone-900 transition-all shadow-sm">
                         <ArrowRight size={16} />
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

// --- Main Page ---
export const OpportunitiesPage: React.FC = () => {
    const { currentUser, listOpportunities, trackEvent, applications } = useAppStore();
    const { trackClick: abTrackClick } = useABTracking();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const categories = useMemo(() => ([
        { value: 'all', label: t('opportunities.categories.all') },
        { value: 'ecology', label: getCategoryLabel('ecology') },
        { value: 'children', label: getCategoryLabel('children') },
        { value: 'health', label: getCategoryLabel('health') },
        { value: 'animals', label: getCategoryLabel('animals') },
        { value: 'elderly', label: getCategoryLabel('elderly') },
        { value: 'education', label: getCategoryLabel('education') },
        { value: 'it', label: getCategoryLabel('it') },
        { value: OpportunityType.EVENT, label: t('opportunities.types.event') },
        { value: OpportunityType.REMOTE, label: t('opportunities.types.remote') },
        { value: OpportunityType.LONG_TERM, label: t('opportunities.types.longTerm') },
    ]), [t]);

    const sortOptions = useMemo(() => ([
        { value: 'relevance', label: t('opportunities.sort.relevance') },
        { value: 'urgent', label: t('opportunities.sort.urgent') },
        { value: 'spotsLeft', label: t('opportunities.sort.spotsLeft') },
    ]), [t]);

    const activeCategory = searchParams.get('cat') ?? 'all';
    const searchQuery = searchParams.get('q') ?? '';
    const activeSort = searchParams.get('sort') ?? 'relevance';

    const setParams = (next: { cat?: string; q?: string; sort?: string }) => {
        const sp = new URLSearchParams(searchParams);

        const cat = next.cat ?? activeCategory;
        const q = next.q ?? searchQuery;
        const sort = next.sort ?? activeSort;

        if (!cat || cat === 'all') sp.delete('cat');
        else sp.set('cat', cat);

        if (!q) sp.delete('q');
        else sp.set('q', q);

        if (!sort || sort === 'relevance') sp.delete('sort');
        else sp.set('sort', sort);

        setSearchParams(sp, { replace: true });
    };

    const [items, setItems] = useState<Opportunity[]>([]);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [listError, setListError] = useState<ApiError | null>(null);
    const [searchDraft, setSearchDraft] = useState(searchQuery);
    const myApplicationsByOppId = useMemo(() => {
        if (!currentUser) return new Map<string, ApplicationStatus>();
        const pairs = applications
            .filter((a) => a.volunteerId === currentUser.id)
            .map((a) => [a.opportunityId, a.status] as const);
        return new Map(pairs);
    }, [applications, currentUser]);


    const canSee = (o: Opportunity) => {
        const canSeeHidden = currentUser?.role === UserRole.ADMIN || currentUser?.id === o.organizerId;
        if (o.isHidden && !canSeeHidden) return false;
        const canSeeArchived = currentUser?.role === UserRole.ADMIN || currentUser?.id === o.organizerId;
        if (o.isArchived && !canSeeArchived) return false;
        return true;
    };

    const resolvedType = useMemo(() => {
        if (activeCategory === OpportunityType.EVENT) return OpportunityType.EVENT;
        if (activeCategory === OpportunityType.REMOTE) return OpportunityType.REMOTE;
        if (activeCategory === OpportunityType.LONG_TERM) return OpportunityType.LONG_TERM;
        return null;
    }, [activeCategory]);

    const resolvedCategory = useMemo(() => {
        if (activeCategory === 'all') return null;
        if (resolvedType) return null;
        return activeCategory;
    }, [activeCategory, resolvedType]);

    const loadFirst = async () => {
        setListError(null);
        setIsLoading(true);
        const res = await listOpportunities({
            q: searchQuery.trim() || undefined,
            category: resolvedCategory ?? undefined,
            type: resolvedType ?? undefined,
            page: { limit: 24, cursor: null },
        });
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            setListError(res.error);
            setItems([]);
            setNextCursor(null);
            setIsLoading(false);
            return;
        }
        setItems(res.page.items);
        setNextCursor(res.page.nextCursor ?? null);
        setIsLoading(false);
    };

    const loadMore = async () => {
        if (!nextCursor || isLoadingMore) return;
        setIsLoadingMore(true);
        const res = await listOpportunities({
            q: searchQuery.trim() || undefined,
            category: resolvedCategory ?? undefined,
            type: resolvedType ?? undefined,
            page: { limit: 24, cursor: nextCursor },
        });
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            setIsLoadingMore(false);
            return;
        }
        setItems((prev) => [...prev, ...res.page.items]);
        setNextCursor(res.page.nextCursor ?? null);
        setIsLoadingMore(false);
    };

    useEffect(() => {
        void loadFirst();
    }, [activeCategory, searchQuery, activeSort]);

    useEffect(() => {
        setSearchDraft(searchQuery);
    }, [searchQuery]);

    useEffect(() => {
        const nextQuery = searchDraft.trim();
        if (nextQuery === searchQuery) return;

        const timeoutId = window.setTimeout(() => {
            setParams({ q: nextQuery });
        }, SEARCH_DEBOUNCE_MS);

        return () => window.clearTimeout(timeoutId);
    }, [searchDraft, searchQuery, activeCategory, activeSort]);

    const filtered = useMemo(() => {
        const q = normalizeCatalogSearchText(searchQuery);
        const cat = activeCategory;

        const backendSearchActive = q.length > 0;

        // Server already filters by q/cat/type. Keep client guardrails for visibility and tab filters,
        // but do not re-apply phrase matching to backend-filtered q results.
        const list = items.filter((o) => {
            if (!canSee(o)) return false;
            const matchesType = cat === 'all' || o.type === cat || o.category === cat;
            const matchesSearch = backendSearchActive ? true : matchesCatalogSearchQuery(o, q);
            return matchesType && matchesSearch;
        });

        const sorted = [...list];
        if (activeSort === 'urgent') {
            sorted.sort((a, b) => (b.spotsFilled / b.spotsTotal) - (a.spotsFilled / a.spotsTotal));
        } else if (activeSort === 'spotsLeft') {
            sorted.sort((a, b) => (a.spotsTotal - a.spotsFilled) - (b.spotsTotal - b.spotsFilled));
        }
        return sorted;
    }, [items, activeCategory, activeSort, searchQuery, currentUser]);

    const displayList = useMemo(() => {
        if (!currentUser) {
            return filtered.map((opp) => ({ opp, matchScore: undefined as number | undefined, matchReason: undefined as string | undefined }));
        }
        const withMatch = filtered.map((opp) => {
            const { score, reasonKey } = getVolunteerOpportunityMatch(currentUser, opp);
            return { opp, matchScore: score, reasonKey };
        });
        if (activeSort === 'relevance') {
            withMatch.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
        }
        return withMatch.map(({ opp, matchScore, reasonKey }) => ({ opp, matchScore, matchReason: t(reasonKey) }));
    }, [filtered, currentUser, activeSort, t]);

    return (
        <PageContainer>
            <Helmet>
                <title>{t('opportunities.docTitle')}</title>
            </Helmet>
            <div className="mb-10 text-center md:text-left">
                <h1 className="text-5xl md:text-7xl font-serif text-stone-900 dark:text-gray-100 mb-6 tracking-tight">
                    {t('opportunities.title')}
                </h1>
                <p className="text-stone-500 dark:text-gray-400 max-w-2xl text-lg font-light leading-relaxed">
                    {t('opportunities.subtitle')}
                </p>
            </div>

            <div className="sticky top-[80px] z-40 -mx-4 md:-mx-8 px-4 md:px-8 py-5 bg-stone-50/80 dark:bg-gray-900/80 backdrop-blur-xl border border-stone-200/60 dark:border-gray-700/60 mb-10 shadow-sm transition-all duration-300 rounded-[2rem]">
                <div className="max-w-7xl mx-auto flex flex-col gap-4">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div className="w-full">
                            <div role="group" aria-label={t('opportunities.filterLabel', 'Filter opportunities')} className="flex flex-wrap gap-2">
                                {categories.map(({ value, label }) => (
                                    <Button
                                        key={value}
                                        onClick={() => setParams({ cat: value })}
                                        variant={activeCategory === value ? 'primary' : 'secondary'}
                                        size="sm"
                                        aria-pressed={activeCategory === value}
                                        className="whitespace-nowrap px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider border"
                                    >
                                        {label}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
                        <div className="w-full">
                            <Input
                                aria-label={t('opportunities.searchAria')}
                                icon={Search}
                                type="text"
                                placeholder={t('opportunities.searchPlaceholder')}
                                value={searchDraft}
                                onChange={(e) => setSearchDraft(e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-56">
                            <SelectField
                                label={t('opportunities.sortLabel')}
                                value={activeSort}
                                onChange={(v) => setParams({ sort: v })}
                                options={sortOptions}
                            />
                        </div>
                    </div>
                </div>
                <div className="max-w-7xl mx-auto mt-3 flex items-center justify-between text-xs text-stone-500 dark:text-gray-400">
                    <div>{t('opportunities.results', { count: filtered.length })}</div>
                    {(activeCategory !== 'all' || searchDraft || activeSort !== 'relevance') && (
                        <button
                            type="button"
                            className="text-amber-700 hover:text-amber-800 font-bold uppercase tracking-widest"
                            onClick={() => {
                                setSearchDraft('');
                                setParams({ cat: 'all', q: '', sort: 'relevance' });
                            }}
                        >
                            {t('opportunities.resetFilters')}
                        </button>
                    )}
                </div>
            </div>

            <div aria-live="polite" aria-busy={isLoading} className="sr-only">
                {isLoading ? t('common.loading') : t('opportunities.results', { count: filtered.length })}
            </div>

            {!isLoading && (
                <div role="list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-16">
                    <AnimatePresence>
                        {displayList.map(({ opp, matchScore, matchReason }, index) => (
                            <OpportunityCard
                                key={opp.id}
                                opp={opp}
                                applicationStatus={myApplicationsByOppId.get(opp.id)}
                                matchScore={matchScore}
                                matchReason={matchReason}
                                onABClick={abTrackClick}
                                onClick={() => {
                                    void trackEvent('OPPORTUNITY_OPEN', { opportunityId: opp.id });
                                    navigate(`/opportunities/${opp.id}`);
                                }}
                                index={index}
                            />
                        ))}
                    </AnimatePresence>
                </div>
            )}

            {isLoading && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-16">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <SkeletonCard key={index} />
                    ))}
                </div>
            )}

            {!isLoading && nextCursor && filtered.length > 0 && (
                <div className="pb-24 flex justify-center">
                    <Button variant="secondary" onClick={() => void loadMore()} disabled={isLoadingMore}>
                        {isLoadingMore ? t('common.loading') : t('opportunities.loadMore')}
                    </Button>
                </div>
            )}

            {!isLoading && filtered.length === 0 && (
                <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
                  <EmptyState
                    icon={Filter}
                    title={listError ? getApiErrorMessage(t, listError) : t('opportunities.emptyTitle')}
                    description={listError ? t('errors.retryHint') : t('opportunities.emptyDesc')}
                    action={
                      listError ? (
                        <Button variant="primary" onClick={() => void loadFirst()}>
                          {t('files.retry')}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setSearchDraft('');
                            setParams({ cat: 'all', q: '', sort: 'relevance' });
                          }}
                          className="text-amber-600 text-sm font-bold uppercase tracking-wider hover:text-amber-700 border-b-2 border-amber-100 hover:border-amber-400 pb-1 rounded-none px-0"
                        >
                          {t('opportunities.resetFilters')}
                        </Button>
                      )
                    }
                  />
                </motion.div>
            )}
        </PageContainer>
    );
};

/* eslint-disable @typescript-eslint/no-explicit-any -- see LINT-WARNINGS.md */
import React, { useState, useEffect } from 'react';
import { PageContainer } from './ui/Layouts';
import { useAppStore } from '../store';
import { UserRole, ReviewTargetType } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Calendar, MapPin, CheckCircle, Clock, XCircle, ArrowRight, Download,
    MoreHorizontal, Users, Eye, Edit, Archive, MessageCircle, Ban, Loader2, Share2, Star, LayoutList, ArrowLeft
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getMyAreaPath } from '../config/roleAccess';
import { Button, IconButton, PillTabs, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { getApiErrorMessage } from '../utils/apiError';
import { fetchOrganizerFunnel } from '../api';
import { formatPublicDate } from '../utils/dateLabels';
import { getCategoryLabel } from '../utils/categoryLabels';

// --- Types ---
interface ProjectTab {
    id: string;
    label: string;
}

// --- Helper Components ---
// 2. Status Badge
const StatusBadge = ({ status }: { status: string }) => {
    const { t } = useTranslation();
    switch (status) {
        case 'APPROVED':
            return <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"><CheckCircle size={12} /> {t('myProjects.status.approved')}</span>;
        case 'PENDING':
            return <span className="bg-amber-50 text-amber-700 border border-amber-100 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"><Clock size={12} /> {t('myProjects.status.pending')}</span>;
        case 'REJECTED':
             return <span className="bg-stone-50 text-stone-500 border border-stone-200 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"><XCircle size={12} /> {t('myProjects.status.rejected')}</span>;
        case 'COMPLETED':
             return <span className="bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"><CheckCircle size={12} /> {t('myProjects.status.completed')}</span>;
        case 'WAITLISTED':
             return <span className="bg-sky-50 text-sky-700 border border-sky-100 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"><Clock size={12} /> {t('myProjects.status.waitlisted')}</span>;
        default:
            return null;
    }
};

// 3. Volunteer Card
interface VolunteerCardProps {
    item: any;
    onDownload: () => void;
    onCancel: () => void;
    onWrite: () => void;
    onDetails: () => void;
    isDownloading: boolean;
    reviewExists: boolean;
    isReviewOpen: boolean;
    reviewRating: number;
    reviewText: string;
    onToggleReview: () => void;
    onReviewRating: (rating: number) => void;
    onReviewText: (value: string) => void;
    onSubmitReview: () => void;
}

const VolunteerCard: React.FC<VolunteerCardProps> = ({
    item,
    onDownload,
    onCancel,
    onWrite,
    onDetails,
    isDownloading,
    reviewExists,
    isReviewOpen,
    reviewRating,
    reviewText,
    onToggleReview,
    onReviewRating,
    onReviewText,
    onSubmitReview
}) => {
    const { t } = useTranslation();
    return (
        <motion.div 
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="bg-white rounded-2xl border border-stone-200 p-4 hover:border-stone-300 transition-all hover:shadow-sm group flex flex-col sm:flex-row gap-5 items-start"
        >
            {/* Compact Image */}
            <div className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-stone-100 shrink-0 relative self-start cursor-pointer" onClick={onDetails}>
                <img src={item.opportunity?.imageUrl} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-stone-900/0 group-hover:bg-stone-900/5 transition-colors" />
            </div>
            
            <div className="flex-grow w-full min-w-0">
                <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-2 mb-2">
                    <div>
                         <h3 className="text-lg font-serif text-stone-900 font-medium leading-tight mb-1 truncate pr-4 cursor-pointer hover:text-amber-700 transition-colors" onClick={onDetails}>{item.opportunity?.title}</h3>
                         <p className="text-xs text-stone-500 font-medium">{item.opportunity?.organization}</p>
                    </div>
                    <div className="flex items-center justify-between md:justify-end gap-3 mt-1 md:mt-0">
                        <span className="text-[10px] text-stone-400 tabular-nums">{formatPublicDate(item.appliedDate)}</span>
                        <StatusBadge status={item.status} />
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mb-4 mt-3">
                    <span className="flex items-center gap-1.5 bg-stone-50 px-2 py-1 rounded-md text-stone-600"><Calendar size={12}/> {formatPublicDate(item.opportunity?.date)}</span>
                    <span className="flex items-center gap-1.5 bg-stone-50 px-2 py-1 rounded-md text-stone-600"><MapPin size={12}/> {item.opportunity?.location}</span>
                </div>

                <div className="pt-3 border-t border-stone-50 flex items-center justify-end gap-2">
                    {item.status === 'COMPLETED' ? (
                        <>
                            <IconButton aria-label="Поделиться" variant="ghost" className="p-2 text-stone-400 hover:text-stone-900 bg-stone-50 rounded-lg hover:bg-stone-100">
                                <Share2 size={16} />
                            </IconButton>
                            <Button
                                onClick={onDownload}
                                disabled={isDownloading}
                                variant="ghost"
                                className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-amber-100 transition-colors border border-amber-100 disabled:opacity-70 disabled:cursor-wait"
                            >
                                {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                {isDownloading ? t('myProjects.downloading') : t('myProjects.certificate')}
                            </Button>
                            <Button
                                onClick={onToggleReview}
                                variant="secondary"
                                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider"
                                disabled={reviewExists}
                            >
                                <Star size={14} /> {reviewExists ? t('myProjects.reviewSubmitted') : t('myProjects.reviewLeave')}
                            </Button>
                        </>
                    ) : item.status === 'PENDING' ? (
                        <>
                            <Button
                                onClick={onCancel}
                                variant="ghost"
                                className="flex items-center gap-1.5 px-3 py-1.5 text-stone-400 rounded-lg text-xs font-medium hover:text-red-600 hover:bg-red-50 transition-colors mr-auto"
                            >
                                <Ban size={14} /> {t('common.cancel')}
                            </Button>
                             <Button onClick={onWrite} variant="secondary" className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider">
                                <MessageCircle size={14} /> {t('myProjects.write')}
                            </Button>
                        </>
                    ) : (
                        <Button onClick={onDetails} variant="ghost" className="text-stone-500 hover:text-stone-900 text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1 py-2 px-2 rounded-none">
                            {t('myProjects.details')} <ArrowRight size={14} />
                        </Button>
                    )}
                </div>
                {item.status === 'COMPLETED' && isReviewOpen && !reviewExists && (
                    <div className="mt-4 bg-stone-50 border border-stone-200 rounded-xl p-4">
                        <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
                            {t('myProjects.reviewTitle')}
                        </div>
                        <div className="mt-3 flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => onReviewRating(value)}
                                    className={`p-1 rounded-md transition-colors ${
                                        value <= reviewRating ? 'text-amber-500' : 'text-stone-300 hover:text-stone-500'
                                    }`}
                                    aria-label={t('myProjects.reviewRating', { count: value })}
                                >
                                    <Star size={18} />
                                </button>
                            ))}
                            <span className="ml-2 text-xs text-stone-500">{t('myProjects.reviewHint')}</span>
                        </div>
                        <textarea
                            className="mt-3 w-full min-h-[80px] rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 focus:outline-none focus:ring-2 focus:ring-stone-200"
                            placeholder={t('myProjects.reviewPlaceholder')}
                            value={reviewText}
                            onChange={(e) => onReviewText(e.target.value)}
                        />
                        <div className="mt-3 flex items-center justify-end">
                            <Button
                                onClick={onSubmitReview}
                                disabled={reviewRating === 0}
                                className="text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-lg"
                            >
                                {t('myProjects.reviewSend')}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </motion.div>
    );
}

// 4. Organizer Card
interface OrganizerCardProps {
    item: any;
    funnel?: { views: number; viewToApply: number };
    onArchive: () => void;
    onEdit: () => void;
    onManage: () => void;
    onFlow: () => void;
    onToggleClosed: () => void;
}

const OrganizerCard: React.FC<OrganizerCardProps> = ({ item, funnel, onArchive, onEdit, onManage, onFlow, onToggleClosed }) => {
    const { t } = useTranslation();
    const conversionRate = funnel?.viewToApply ?? 0;
    const conversionBadgeClass =
      conversionRate >= 20
        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
        : conversionRate >= 8
          ? 'bg-amber-100 text-amber-700 border-amber-200'
          : 'bg-rose-100 text-rose-700 border-rose-200';
    return (
        <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-[1.5rem] border border-stone-200 p-6 flex flex-col md:flex-row gap-6 hover:border-amber-200 transition-colors hover:shadow-lg group"
        >
            <div className="w-full md:w-32 h-32 rounded-xl overflow-hidden bg-stone-100 shrink-0 relative">
                <img src={item.imageUrl} alt="" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                <div className="absolute inset-0 flex items-center justify-center bg-stone-900/10">
                    <span className="bg-white/95 backdrop-blur px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm border border-white/50">
                        {getCategoryLabel(item.category)}
                    </span>
                </div>
            </div>

            <div className="flex-grow">
                <div className="flex justify-between items-start">
                    <div>
                        <h3 className="text-lg font-serif text-stone-900 mb-1 group-hover:text-amber-700 transition-colors">{item.title}</h3>
                        <div className="flex items-center gap-2 text-xs text-stone-500 mb-4">
                            {item.isDraft ? (
                                <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-medium">{t('myProjects.draftBadge')}</span>
                            ) : (
                                <>
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    {t('myProjects.active')}
                                    <span className="text-stone-300">|</span>
                                    {t('myProjects.publishedRecently')}
                                </>
                            )}
                        </div>
                    </div>
                    <IconButton aria-label="Меню" variant="ghost" className="text-stone-400 hover:text-stone-900 p-2 hover:bg-stone-50 rounded-lg transition-colors">
                        <MoreHorizontal size={20} />
                    </IconButton>
                </div>

                <div className="grid grid-cols-3 gap-4 py-4 border-t border-b border-stone-100 mb-4">
                    <div>
                        <div className="text-xs text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Users size={12}/> {t('myProjects.applications')}</div>
                        <div className="text-xl font-serif text-stone-900">{item.spotsFilled} <span className="text-stone-400 text-sm">/ {item.spotsTotal}</span></div>
                    </div>
                    <div>
                        <div className="text-xs text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Eye size={12}/> {t('myProjects.views')}</div>
                        <div className="text-xl font-serif text-stone-900 tabular-nums">
                          {(funnel?.views ?? 0).toLocaleString('ru-RU')}
                        </div>
                    </div>
                    <div>
                        <div className="text-xs text-stone-400 uppercase tracking-wider mb-1">{t('myProjects.conversion')}</div>
                        <div className="pt-1">
                          <span className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${conversionBadgeClass}`}>
                            {conversionRate.toFixed(1)}%
                          </span>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <Button onClick={onFlow} variant="secondary" className="py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2">
                        <LayoutList size={16} /> {t('myProjects.goToFlow')}
                    </Button>
                    <Button onClick={onManage} className="flex-1 py-2.5 rounded-xl text-sm font-medium shadow-lg shadow-stone-900/10 flex items-center justify-center gap-2 min-w-0">
                        <Users size={16} /> {t('myProjects.manageApplicants')}
                    </Button>
                <IconButton aria-label={t('myProjects.closeRecruitment')} onClick={onToggleClosed} variant="outline" className="p-2.5 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-50" title={t('myProjects.closeRecruitment')}>
                    <Ban size={18}/>
                </IconButton>
                    <IconButton aria-label="Редактировать" onClick={onEdit} variant="outline" className="p-2.5 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-50" title="Редактировать">
                        <Edit size={18}/>
                    </IconButton>
                    <IconButton aria-label="В архив" onClick={onArchive} variant="outline" className="p-2.5 rounded-xl text-stone-500 hover:text-red-600 hover:bg-red-50 hover:border-red-100" title="В архив">
                        <Archive size={18}/>
                    </IconButton>
                </div>
            </div>
        </motion.div>
    );
};

// --- Main Page Component ---

const MyProjectsPageInternal = () => {
    const { currentUser, applications, opportunities, cancelApplication, conversations, updateOpportunity, reviews, addReview, loadOrganizerOpportunities, loadApplications, ensureConversationForApplication } = useAppStore();
    const [activeTab, setActiveTab] = useState('active');
    const [funnelByOpportunityId, setFunnelByOpportunityId] = useState<Record<string, { views: number; viewToApply: number }>>({});
    const navigate = useNavigate();

    useEffect(() => {
        if (currentUser?.role !== UserRole.ORGANIZER) return;
        void loadOrganizerOpportunities();
        void loadApplications({ organizerId: currentUser.id, page: { limit: 100 } });
    }, [currentUser?.id, currentUser?.role, loadApplications, loadOrganizerOpportunities]);

    useEffect(() => {
        let cancelled = false;
        if (currentUser?.role !== UserRole.ORGANIZER) {
            setFunnelByOpportunityId({});
            return;
        }
        fetchOrganizerFunnel()
            .then((data) => {
                if (cancelled) return;
                const next: Record<string, { views: number; viewToApply: number }> = {};
                for (const opp of data.opportunities) {
                    next[opp.opportunityId] = {
                        views: opp.funnel.views,
                        viewToApply: opp.conversionRates.viewToApply,
                    };
                }
                setFunnelByOpportunityId(next);
            })
            .catch(() => {
                if (!cancelled) setFunnelByOpportunityId({});
            });
        return () => {
            cancelled = true;
        };
    }, [currentUser?.id, currentUser?.role]);
    const { t } = useTranslation();
    
    // UI States
    const [isDownloading, setIsDownloading] = useState<string | null>(null);
    const [reviewOpenId, setReviewOpenId] = useState<string | null>(null);
    const [reviewRating, setReviewRating] = useState(0);
    const [reviewText, setReviewText] = useState('');

    // Hydrate applications with Opportunity Data from the store
    const myApplications = applications
        .filter(app => app.volunteerId === currentUser?.id)
        .map(app => {
            const opp = opportunities.find(o => o.id === app.opportunityId);
            return { ...app, opportunity: opp };
        })
        .filter(app => app.opportunity); // Ensure opp exists

    const myReviewsByOppId = reviews
        .filter((r) => r.authorId === currentUser?.id)
        .reduce((map, r) => {
            map.set(r.opportunityId, r);
            return map;
        }, new Map<string, typeof reviews[number]>());

    // Organizer initiatives are filtered by organizerId
    const myInitiatives = currentUser?.role === UserRole.ORGANIZER
        ? opportunities.filter(o => o.organizerId === currentUser.id)
        : [];

    // Actions
    const handleDownloadCertificate = (id: string) => {
        setIsDownloading(id);
        setTimeout(() => {
            setIsDownloading(null);
            toast.success(t('toast.certificateSaved'), { title: t('common.done') });
        }, 1500);
    };

    const handleCancelApplication = async (appId: string) => {
        if (window.confirm(t('myProjects.confirmCancelApplication'))) {
            const res = await cancelApplication(appId);
            if (res.ok) toast.info(t('myProjects.applicationCancelled'));
            else if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
        }
    };

    const handleWriteOrganizer = async (applicationId: string) => {
        const conv = conversations.find(c => c.applicationId === applicationId);
        if (conv) {
            navigate('/messages', { state: { conversationId: conv.id } });
            return;
        }
        const app = applications.find((a) => a.id === applicationId);
        if (!app) {
            navigate('/messages', { state: { applicationId } });
            return;
        }
        const res = await ensureConversationForApplication(app);
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            return;
        }
        navigate('/messages', { state: { conversationId: res.conversation.id } });
    };

    const handleArchiveInitiative = async (id: string) => {
         if (window.confirm(t('myProjects.confirmArchive'))) {
            const res = await updateOpportunity(id, { isArchived: true, archivedAt: new Date().toISOString() });
            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
            else toast.info(t('myProjects.archivedDemo'));
        }
    };

    const handleEditInitiative = (id: string) => {
        navigate(`/org/opportunities/${id}/edit`);
    };

    const handleManageInitiative = (id: string) => {
        navigate(`/org/opportunities/${id}/applicants`);
    };

    const handleFlowInitiative = (id: string) => {
        navigate('/org/flow', { state: { initialOpportunityId: id } });
    };

    const handleToggleClosed = async (id: string, isClosed?: boolean) => {
        const next = !isClosed;
        const res = await updateOpportunity(id, { isClosed: next, closedAt: next ? new Date().toISOString() : undefined });
        if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
        else toast.info(next ? t('myProjects.closed') : t('myProjects.reopened'));
    };

    const handleSubmitReview = (item: any) => {
        if (!currentUser || !item.opportunity) return;
        if (reviewRating === 0) return;
        const next = {
            id: `rev_${Date.now()}`,
            authorId: currentUser.id,
            targetId: item.opportunity.organizerId,
            targetType: ReviewTargetType.ORGANIZATION,
            opportunityId: item.opportunity.id,
            rating: reviewRating,
            text: reviewText.trim() || undefined,
            createdAt: new Date().toISOString(),
        };
        addReview(next);
        setReviewOpenId(null);
        setReviewRating(0);
        setReviewText('');
        toast.success(t('myProjects.reviewThanks'));
    };

    if (!currentUser) return null;

    const isOrg = currentUser.role === UserRole.ORGANIZER;

    const activeCount = myInitiatives.filter((o) => !o.isDraft && !o.isArchived).length;
    const draftsCount = myInitiatives.filter((o) => o.isDraft).length;
    const tabs: ProjectTab[] = isOrg 
        ? [
            { id: 'active', label: t('myProjects.tabs.activeWithCount', { count: activeCount }) },
            { id: 'drafts', label: draftsCount > 0 ? t('myProjects.tabs.draftsWithCount', { count: draftsCount }) : t('myProjects.tabs.drafts') },
            { id: 'archive', label: t('myProjects.tabs.archive') }
          ]
        : [
            { id: 'active', label: t('myProjects.tabs.current') },
            { id: 'history', label: t('myProjects.tabs.history') },
            { id: 'saved', label: t('myProjects.tabs.saved') }
          ];

    // Filtering
    const filteredVolunteerItems = myApplications.filter(item => {
        if (activeTab === 'active') return item.status === 'PENDING' || item.status === 'APPROVED';
        if (activeTab === 'history') return item.status === 'COMPLETED' || item.status === 'REJECTED';
        if (activeTab === 'saved') return false; 
        return false;
    });

    const filteredOrganizerItems = myInitiatives.filter((o) => {
        if (activeTab === 'active') return !o.isDraft && !o.isArchived;
        if (activeTab === 'drafts') return !!o.isDraft;
        if (activeTab === 'archive') return !!o.isArchived;
        return false;
    }); 

    const volunteerEmptyState =
        activeTab === 'history'
            ? {
                title: t('myProjects.emptyHistoryTitle'),
                desc: t('myProjects.emptyHistoryDesc'),
                cta: t('myProjects.findOpportunity'),
              }
            : activeTab === 'saved'
              ? {
                  title: t('myProjects.emptySavedTitle'),
                  desc: t('myProjects.emptySavedDesc'),
                  cta: t('myProjects.pickOpportunities'),
                }
              : {
                  title: t('myProjects.emptyCurrentTitle'),
                  desc: t('myProjects.emptyCurrentDesc'),
                  cta: t('myProjects.goToCatalog'),
                };

    const dashboardPath = isOrg ? '/org' : '/app';

    return (
        <PageContainer>
            <div className="max-w-4xl mx-auto mb-20">
                <Link
                    to={dashboardPath}
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
                >
                    <ArrowLeft size={16} />
                    {t('nav.dashboard')}
                </Link>
                <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-serif text-stone-900 mb-4">
                            {isOrg ? t('myProjects.orgTitle') : t('myProjects.volTitle')}
                        </h1>
                        <p className="text-stone-500 font-light text-lg max-w-xl">
                            {isOrg 
                                ? t('myProjects.orgSubtitle')
                                : t('myProjects.volSubtitle')}
                        </p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="mb-8">
                    <PillTabs tabs={tabs} value={activeTab} onChange={setActiveTab} layoutId="activeTab" />
                </div>

                {/* Content */}
                <div className="space-y-4 min-h-[420px]">
                    <AnimatePresence mode="wait" initial={false}>
                        {isOrg ? (
                            // ORGANIZER VIEW
                            <motion.div 
                                key={activeTab}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-4"
                                layout="position"
                            >
                                {activeTab === 'active' ? (
                                    filteredOrganizerItems.length > 0 ? (
                                        filteredOrganizerItems.map(item => (
                                            <OrganizerCard 
                                                key={item.id} 
                                                item={item} 
                                                funnel={funnelByOpportunityId[item.id]}
                                                onArchive={() => handleArchiveInitiative(item.id)}
                                                onEdit={() => handleEditInitiative(item.id)}
                                                onManage={() => handleManageInitiative(item.id)}
                                                onFlow={() => handleFlowInitiative(item.id)}
                                                onToggleClosed={() => handleToggleClosed(item.id, item.isClosed)}
                                            />
                                        ))
                                    ) : (
                                        <motion.div layout className="text-center py-20 border-2 border-dashed border-stone-200 rounded-[2rem] bg-white/70">
                                            <p className="text-stone-400 font-serif text-lg">{t('myProjects.emptyOrgActive')}</p>
                                        </motion.div>
                                    )
                                ) : activeTab === 'drafts' ? (
                                    filteredOrganizerItems.length > 0 ? (
                                        filteredOrganizerItems.map(item => (
                                            <OrganizerCard 
                                                key={item.id} 
                                                item={item} 
                                                funnel={funnelByOpportunityId[item.id]}
                                                onArchive={() => handleArchiveInitiative(item.id)}
                                                onEdit={() => handleEditInitiative(item.id)}
                                                onManage={() => handleManageInitiative(item.id)}
                                                onFlow={() => handleFlowInitiative(item.id)}
                                                onToggleClosed={() => handleToggleClosed(item.id, item.isClosed)}
                                            />
                                        ))
                                    ) : (
                                        <motion.div layout className="text-center py-20 border-2 border-dashed border-stone-200 rounded-[2rem] bg-white/70">
                                            <p className="text-stone-400 font-serif text-lg">{t('myProjects.emptyDrafts')}</p>
                                        </motion.div>
                                    )
                                ) : activeTab === 'archive' ? (
                                    filteredOrganizerItems.length > 0 ? (
                                        filteredOrganizerItems.map(item => (
                                            <OrganizerCard 
                                                key={item.id} 
                                                item={item} 
                                                funnel={funnelByOpportunityId[item.id]}
                                                onArchive={() => handleArchiveInitiative(item.id)}
                                                onEdit={() => handleEditInitiative(item.id)}
                                                onManage={() => handleManageInitiative(item.id)}
                                                onFlow={() => handleFlowInitiative(item.id)}
                                                onToggleClosed={() => handleToggleClosed(item.id, item.isClosed)}
                                            />
                                        ))
                                    ) : (
                                        <motion.div layout className="text-center py-20 border-2 border-dashed border-stone-200 rounded-[2rem] bg-white/70">
                                            <p className="text-stone-400 font-serif text-lg">{t('myProjects.emptyArchive')}</p>
                                        </motion.div>
                                    )
                                ) : (
                                    <motion.div layout className="text-center py-20 border-2 border-dashed border-stone-200 rounded-[2rem] bg-white/70">
                                        <p className="text-stone-400 font-serif text-lg">{t('myProjects.emptySection')}</p>
                                    </motion.div>
                                )}
                            </motion.div>
                        ) : (
                            // VOLUNTEER VIEW
                            <motion.div 
                                key={activeTab}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-4"
                                layout="position"
                            >
                                {filteredVolunteerItems.length > 0 ? (
                                    filteredVolunteerItems.map((item) => (
                                        (() => {
                                            const review = myReviewsByOppId.get(item.opportunity?.id);
                                            const isOpen = reviewOpenId === item.id;
                                            return (
                                        <VolunteerCard 
                                            key={item.id} 
                                            item={item} 
                                            onDownload={() => handleDownloadCertificate(item.id)}
                                            onCancel={() => handleCancelApplication(item.id)}
                                            onWrite={() => void handleWriteOrganizer(item.id)}
                                            onDetails={() => navigate(`/opportunities/${item.opportunity?.id}`)}
                                            isDownloading={isDownloading === item.id}
                                            reviewExists={!!review}
                                            isReviewOpen={isOpen}
                                            reviewRating={isOpen ? reviewRating : 0}
                                            reviewText={isOpen ? reviewText : ''}
                                            onToggleReview={() => {
                                                const next = isOpen ? null : item.id;
                                                setReviewOpenId(next);
                                                setReviewRating(0);
                                                setReviewText('');
                                            }}
                                            onReviewRating={setReviewRating}
                                            onReviewText={setReviewText}
                                            onSubmitReview={() => handleSubmitReview(item)}
                                        />
                                            );
                                        })()
                                    ))
                                ) : (
                                    <motion.div layout className="text-center py-20 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50">
                                        <div className="mb-4 inline-flex p-4 bg-white rounded-full text-stone-300 shadow-sm"><CheckCircle size={32}/></div>
                                        <p className="text-stone-900 font-serif text-xl mb-2">{volunteerEmptyState.title}</p>
                                        <p className="text-stone-500 text-sm mb-6">{volunteerEmptyState.desc}</p>
                                        <Button onClick={() => navigate('/opportunities')} variant="ghost" className="text-amber-600 text-sm font-bold uppercase tracking-wider hover:text-amber-700 border-b border-amber-200 pb-0.5 rounded-none px-0">
                                            {volunteerEmptyState.cta}
                                        </Button>
                                    </motion.div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </PageContainer>
    );
};

export const MyApplicationsPage = () => <MyProjectsPageInternal />;
export const MyInitiativesPage = () => <MyProjectsPageInternal />;

export const MyProjectsRedirectPage = () => {
    const { currentUser } = useAppStore();
    if (!currentUser) return <Navigate to="/login" replace />;
    return <Navigate to={getMyAreaPath(currentUser.role)} replace />;
};

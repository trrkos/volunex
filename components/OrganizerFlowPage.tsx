/* eslint-disable react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Mail, Plus, CheckCircle, Calendar, Search, Pencil, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../store';
import { PageContainer } from './ui/Layouts';
import { Application, ApplicationMethod, ApplicationStatus, UserRole } from '../types';
import { Button, Input, SelectField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { getApplicantMatch } from '../utils/matching';

const FLOW_PAGE_SIZE = 20;

const ApplicantCard = ({ name, role, matchScore, matchReason, status, onProfileClick, onWrite, onApprove, onReject, app, isExpanded, onToggleExpand }: {
    name: string;
    role: string;
    matchScore?: number;
    matchReason?: string;
    status: ApplicationStatus;
    onProfileClick: () => void;
    onWrite: () => void;
    onApprove: () => void;
    onReject: () => void;
    app?: Application;
    isExpanded?: boolean;
    onToggleExpand?: () => void;
    key?: React.Key;
}) => {
    const { t } = useTranslation();
    const hasForm = app?.form && Object.values(app.form).some(v => v != null && String(v).trim() !== '');

    if (status === ApplicationStatus.APPROVED) {
        return (
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-6 rounded-[2rem] border border-emerald-100 text-center shadow-sm mb-4"
            >
                <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                    <CheckCircle size={28} />
                </div>
                <div className="font-serif text-xl text-stone-900 font-medium">{t('dashboard.org.applicant.approvedTitle')}</div>
                <div className="text-sm text-stone-600 mt-1">{t('dashboard.org.applicant.approvedSubtitle', { name })}</div>
            </motion.div>
        );
    }

    if (status === ApplicationStatus.REJECTED) return null;

    return (
        <motion.div exit={{ opacity: 0, height: 0 }} className="bg-white p-5 rounded-[2rem] border border-stone-100 shadow-sm mb-4 cursor-pointer hover:shadow-xl hover:border-amber-200 transition-all group relative overflow-hidden">
            <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-4">
                    <div className="h-12 w-12 shrink-0 rounded-full bg-stone-100 overflow-hidden">
                        <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div>
                        <h4 className="font-serif font-bold text-stone-900 text-base leading-tight">{name}</h4>
                        <p className="text-xs text-stone-500 mt-1 font-medium">{role}</p>
                    </div>
                </div>
                {matchScore != null && (
                    <div className="flex flex-col items-end pt-1 text-right max-w-[140px]">
                        <span className={`text-sm font-bold tabular-nums ${matchScore > 80 ? 'text-emerald-600' : 'text-amber-600'}`}>{matchScore}%</span>
                        <span className="text-[8px] uppercase text-stone-400 font-bold tracking-wider">{t('match.relevanceLabel')}</span>
                        {matchReason && <span className="text-[10px] text-stone-500 mt-0.5 line-clamp-2">{matchReason}</span>}
                    </div>
                )}
            </div>
            {(hasForm || app?.form) && onToggleExpand && (
                <div className="mb-3">
                    <button type="button" onClick={onToggleExpand} className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 hover:text-stone-700">
                        <FileText size={14} />
                        {t('orgApplicants.detailsTitle')}
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {isExpanded && (
                        <div className="mt-3 p-3 rounded-xl bg-stone-50 border border-stone-100 text-sm text-left">
                            {!hasForm ? (
                                <div className="text-stone-500">{t('orgApplicants.detailsEmpty')}</div>
                            ) : (
                                <div className="grid grid-cols-1 gap-2">
                                    {app?.form?.phone && <div><span className="text-stone-400">{t('orgApplicants.formLabels.phone')}:</span> <span className="text-stone-800">{app.form.phone}</span></div>}
                                    {app?.form?.motivation && <div><span className="text-stone-400 block mb-1">{t('orgApplicants.formLabels.motivation')}</span><div className="text-stone-800 whitespace-pre-wrap">{app.form.motivation}</div></div>}
                                    {app?.form?.availability && <div><span className="text-stone-400">{t('orgApplicants.formLabels.availability')}:</span> <span className="text-stone-800">{app.form.availability}</span></div>}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
            <div className="flex gap-2 mt-4 pt-4 border-t border-stone-50">
                <button onClick={onProfileClick} className="flex-1 py-2.5 text-[10px] font-bold uppercase tracking-wider bg-stone-50 hover:bg-stone-100 rounded-xl text-stone-600 transition-colors">{t('dashboard.org.applicant.profile')}</button>
                <button onClick={onWrite} className="p-2.5 bg-stone-50 rounded-xl text-stone-400 hover:text-stone-900 hover:bg-stone-100 transition-colors flex items-center justify-center" aria-label={t('dashboard.org.applicant.write')}>
                    <Mail size={18} />
                </button>
                <button onClick={onReject} className="py-2.5 px-3 text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors border border-red-100">{t('dashboard.org.applicant.reject')}</button>
                <button onClick={onApprove} className="flex-1 py-2.5 text-[10px] font-bold uppercase tracking-wider bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition-colors shadow-lg shadow-stone-900/10">{t('dashboard.org.applicant.approve')}</button>
            </div>
        </motion.div>
    );
};

const KanbanColumn = ({ title, count, children = null, color = "bg-stone-100", onAdd, addLabel, showVisible, showTotal, onShowMore, emptyMessage }: {
    title: string;
    count: number;
    children?: React.ReactNode;
    color?: string;
    onAdd?: () => void;
    addLabel?: string;
    showVisible?: number;
    showTotal?: number;
    onShowMore?: () => void;
    emptyMessage?: string;
}) => {
    const { t } = useTranslation();
    const hasMore = showTotal != null && showVisible != null && showTotal > showVisible;
    const isEmpty = count === 0;
    return (
        <div className="flex-1 min-w-[340px]">
            <div className="flex items-center justify-between mb-6 px-2">
                <h3 className="font-serif text-xl text-stone-900">{title}</h3>
                <span className="text-xs bg-white border border-stone-200 px-3 py-1 rounded-full text-stone-600 font-bold shadow-sm">{count}</span>
            </div>
            <div className={`p-4 rounded-[2.5rem] min-h-[600px] ${color} border border-transparent/50`}>
                {isEmpty && emptyMessage && (
                    <div className="py-8 text-center text-stone-400 text-sm font-medium rounded-[2rem] bg-white/40 border border-dashed border-stone-200/80">
                        {emptyMessage}
                    </div>
                )}
                <AnimatePresence>
                    {children}
                </AnimatePresence>
                {hasMore && onShowMore && (
                    <button
                        type="button"
                        onClick={onShowMore}
                        className="w-full py-3 mt-2 rounded-[2rem] text-stone-500 text-xs font-bold uppercase tracking-wider hover:text-stone-700 hover:bg-white/50 border border-stone-200/70 transition-colors"
                    >
                        {t('dashboard.org.kanban.showMore')} (+{Math.min(FLOW_PAGE_SIZE, showTotal - showVisible)})
                    </button>
                )}
                {onAdd && (
                    <button
                        type="button"
                        onClick={onAdd}
                        className="w-full py-5 border-2 border-dashed border-stone-300/50 rounded-[2rem] text-stone-400 text-sm font-medium hover:border-stone-400 hover:text-stone-600 transition-colors flex items-center justify-center gap-2 mt-2 bg-white/30 backdrop-blur-sm"
                    >
                        <Plus size={18} /> {addLabel ?? t('dashboard.org.kanban.addManual')}
                    </button>
                )}
            </div>
        </div>
    );
};

export const OrganizerFlowPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t } = useTranslation();
    const { currentUser, users, applications, opportunities, conversations, ensureConversationForApplication, setApplicationStatus, loadOrganizerOpportunities, loadApplications } = useAppStore();

    React.useEffect(() => {
        if (currentUser?.role !== UserRole.ORGANIZER) return;
        void loadOrganizerOpportunities();
        void loadApplications({ organizerId: currentUser.id, page: { limit: 100 } });
    }, [currentUser?.id, currentUser?.role, loadApplications, loadOrganizerOpportunities]);

    const myOpportunities = useMemo(() => {
        const uid = currentUser?.id;
        if (!uid) return [];
        return opportunities
            .filter(o => o.organizerId === uid)
            .slice()
            .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }, [currentUser?.id, opportunities]);

    const appCountsByOpp = useMemo(() => {
        const m: Record<string, { pending: number; approved: number; rejected: number }> = {};
        myOpportunities.forEach(o => { m[o.id] = { pending: 0, approved: 0, rejected: 0 }; });
        applications.forEach(a => {
            if (!m[a.opportunityId]) return;
            if (a.status === ApplicationStatus.PENDING) m[a.opportunityId].pending += 1;
            else if (a.status === ApplicationStatus.APPROVED) m[a.opportunityId].approved += 1;
            else if (a.status === ApplicationStatus.REJECTED) m[a.opportunityId].rejected += 1;
        });
        return m;
    }, [applications, myOpportunities]);

    const [selectedOppId, setSelectedOppId] = useState<string | null>(null);
    const effectiveOppId = selectedOppId && myOpportunities.some(o => o.id === selectedOppId) ? selectedOppId : (myOpportunities[0]?.id ?? null);

    const initialOppId = (location.state as { initialOpportunityId?: string })?.initialOpportunityId;
    React.useEffect(() => {
        if (initialOppId && myOpportunities.some(o => o.id === initialOppId)) setSelectedOppId(initialOppId);
    }, [initialOppId, myOpportunities]);

    const projectApplications = useMemo(() => {
        if (!effectiveOppId) return [];
        return applications.filter(a => a.opportunityId === effectiveOppId);
    }, [applications, effectiveOppId]);

    const incoming = useMemo(() => projectApplications.filter(a => a.status === ApplicationStatus.PENDING), [projectApplications]);
    const approved = useMemo(() => projectApplications.filter(a => a.status === ApplicationStatus.APPROVED), [projectApplications]);

    const [flowSearch, setFlowSearch] = useState('');
    const [flowSort, setFlowSort] = useState<'relevance' | 'name' | 'dateNew' | 'dateOld'>('relevance');
    const [flowMethod, setFlowMethod] = useState<'all' | 'oneClick' | 'form'>('all');
    const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
    const [visibleInbox, setVisibleInbox] = useState(FLOW_PAGE_SIZE);
    const [visibleTeam, setVisibleTeam] = useState(FLOW_PAGE_SIZE);

    const filterByMethod = (list: Application[]) => {
        if (flowMethod === 'all') return list;
        if (flowMethod === 'oneClick') return list.filter(a => (a.method ?? ApplicationMethod.ONE_CLICK) === ApplicationMethod.ONE_CLICK);
        return list.filter(a => (a.method ?? ApplicationMethod.ONE_CLICK) === ApplicationMethod.FORM);
    };
    const selectedOpportunityForSort = useMemo(() => opportunities.find(o => o.id === effectiveOppId), [opportunities, effectiveOppId]);
    const filterAndSort = (list: Application[]) => {
        const byMethod = filterByMethod(list);
        const q = flowSearch.trim().toLowerCase();
        let out = q ? byMethod.filter(a => (a.volunteerName ?? '').toLowerCase().includes(q)) : byMethod;
        if (flowSort === 'relevance' && selectedOpportunityForSort && users.length > 0) {
            out = out.slice().sort((a, b) => {
                const volA = users.find(u => u.id === a.volunteerId) ?? null;
                const volB = users.find(u => u.id === b.volunteerId) ?? null;
                const scoreA = getApplicantMatch(selectedOpportunityForSort, a, volA).score;
                const scoreB = getApplicantMatch(selectedOpportunityForSort, b, volB).score;
                return scoreB - scoreA;
            });
        } else if (flowSort === 'name') out = out.slice().sort((a, b) => (a.volunteerName ?? '').localeCompare(b.volunteerName ?? ''));
        else if (flowSort === 'dateNew') out = out.slice().sort((a, b) => (b.appliedDate ?? '').localeCompare(a.appliedDate ?? ''));
        else if (flowSort === 'dateOld') out = out.slice().sort((a, b) => (a.appliedDate ?? '').localeCompare(b.appliedDate ?? ''));
        return out;
    };
    const incomingFiltered = useMemo(() => filterAndSort(incoming), [incoming, flowSearch, flowSort, flowMethod, selectedOpportunityForSort, users]);
    const approvedFiltered = useMemo(() => filterAndSort(approved), [approved, flowSearch, flowSort, flowMethod, selectedOpportunityForSort, users]);

    const rejectedCount = useMemo(() => {
        if (!effectiveOppId) return 0;
        return (appCountsByOpp[effectiveOppId]?.rejected ?? 0);
    }, [effectiveOppId, appCountsByOpp]);

    // Reset pagination when switching project or search
    React.useEffect(() => {
        setVisibleInbox(FLOW_PAGE_SIZE);
        setVisibleTeam(FLOW_PAGE_SIZE);
    }, [effectiveOppId, flowSearch]);
    React.useEffect(() => { setExpandedCardId(null); }, [effectiveOppId]);

    const handleWriteToApplicant = async (applicationId: string) => {
        const conv = conversations.find(c => c.applicationId === applicationId);
        if (conv) {
            navigate('/messages', { state: { conversationId: conv.id } });
            return;
        }
        const app = applications.find(a => a.id === applicationId);
        if (!app) {
            navigate('/messages', { state: { applicationId } });
            return;
        }
        const res = await ensureConversationForApplication(app);
        navigate('/messages', { state: 'error' in res ? { applicationId } : { conversationId: res.conversation.id } });
    };

    const handleOpenApplicants = (initialTab: 'pending' | 'approved' | 'rejected' | 'waitlist' = 'pending') => {
        if (!effectiveOppId) return;
        navigate(`/org/opportunities/${effectiveOppId}/applicants`, { state: { initialTab } });
    };

    const selectedOpportunity = useMemo(() => opportunities.find(o => o.id === effectiveOppId), [opportunities, effectiveOppId]);

    if (!currentUser || currentUser.role !== UserRole.ORGANIZER) {
        return (
            <PageContainer>
                <div className="max-w-3xl">
                    <Button variant="ghost" onClick={() => navigate('/org')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
                        <ArrowLeft size={16} />
                        {t('common.back')}
                    </Button>
                    <p className="mt-6 text-stone-600">{t('common.accessDenied')}</p>
                </div>
            </PageContainer>
        );
    }

    if (myOpportunities.length === 0) {
        return (
            <PageContainer className="pb-20">
                <div className="mb-8">
                    <Button variant="ghost" onClick={() => navigate('/org')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
                        <ArrowLeft size={16} />
                        {t('common.back')}
                    </Button>
                </div>
                <div className="max-w-xl">
                    <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('dashboard.org.flowTitle')}</div>
                    <h1 className="mt-3 text-3xl font-serif text-stone-900">{t('dashboard.org.flowPageTitle')}</h1>
                    <p className="mt-6 text-stone-600">{t('dashboard.org.flowNoProjects')}</p>
                    <Button className="mt-6" onClick={() => navigate('/create-event')}>
                        {t('dashboard.org.createEvent')}
                    </Button>
                </div>
            </PageContainer>
        );
    }

    const projectOptions = myOpportunities.map(o => {
        const counts = appCountsByOpp[o.id] ?? { pending: 0, approved: 0, rejected: 0 };
        const total = counts.pending + counts.approved + (counts.rejected ?? 0);
        const label = total > 0 ? `${o.title} (${total})` : o.title;
        return { value: o.id, label };
    });

    return (
        <PageContainer className="pb-20">
            <div className="mb-8 flex items-center justify-between gap-4">
                <Button variant="ghost" onClick={() => navigate('/org')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
                    <ArrowLeft size={16} />
                    {t('common.back')}
                </Button>
            </div>

            <div className="mb-8">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('dashboard.org.flowTitle')}</div>
                <h1 className="mt-3 text-3xl md:text-4xl font-serif text-stone-900 tracking-tight">{t('dashboard.org.flowPageTitle')}</h1>
                <p className="mt-2 text-stone-600 font-light">{t('dashboard.org.flowSubtitle')}</p>
            </div>

            <div className="mb-8 rounded-[1.5rem] border border-stone-200 bg-white p-4 shadow-sm">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                    <SelectField
                        label={t('dashboard.org.flowPickProject')}
                        ariaLabel={t('dashboard.org.flowPickProject')}
                        options={projectOptions}
                        value={effectiveOppId ?? ''}
                        onChange={(id) => setSelectedOppId(id)}
                        className="min-w-0"
                        buttonClassName="min-h-[56px] rounded-2xl bg-stone-50 pr-12 text-base"
                        menuClassName="w-full max-w-full rounded-2xl"
                        optionClassName="whitespace-normal py-3 leading-snug"
                    />
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                        <span className="inline-flex items-center rounded-full bg-stone-100 px-3 py-2 text-xs font-bold uppercase tracking-wider text-stone-500">
                            {t('dashboard.org.flowSummaryInbox', { count: incoming.length })}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                            {t('dashboard.org.flowSummaryTeam', { count: approved.length })}
                        </span>
                    </div>
                </div>
            </div>

            {selectedOpportunity && (
                <>
                    <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-stone-100 rounded-xl text-stone-600">
                                <Calendar size={20} />
                            </div>
                            <div>
                                <h2 className="font-serif text-xl text-stone-900">{selectedOpportunity.title}</h2>
                                <p className="text-sm text-stone-500">{t('dashboard.org.flowForEvent')}</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 bg-stone-100 px-3 py-1.5 rounded-full">
                                {t('dashboard.org.flowSummaryInbox', { count: incoming.length })}
                            </span>
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full">
                                {t('dashboard.org.flowSummaryTeam', { count: approved.length })}
                            </span>
                            {rejectedCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => navigate(`/org/opportunities/${effectiveOppId}/applicants`, { state: { initialTab: 'rejected' } })}
                                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 hover:text-stone-800 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-50 transition-colors"
                                >
                                    {t('dashboard.org.flowRejectedLink', { count: rejectedCount })}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => navigate(`/org/opportunities/${effectiveOppId}/edit`)}
                                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-stone-900 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-white transition-colors"
                            >
                                <Pencil size={14} />
                                {t('dashboard.org.flowEditEvent')}
                            </button>
                        </div>
                    </div>

                    <div className="mb-6 flex flex-col sm:flex-row gap-4 sm:items-end flex-wrap">
                        <div className="w-full sm:max-w-[260px]">
                            <Input
                                aria-label={t('dashboard.org.flowSearchPlaceholder')}
                                icon={Search}
                                value={flowSearch}
                                onChange={(e) => setFlowSearch(e.target.value)}
                                placeholder={t('dashboard.org.flowSearchPlaceholder')}
                            />
                        </div>
                        <div className="w-full sm:w-[180px]">
                            <SelectField
                                label={t('orgApplicants.methodFilter')}
                                options={[t('orgApplicants.methodAll'), t('orgApplicants.methodOneClick'), t('orgApplicants.methodForm')]}
                                value={flowMethod === 'all' ? t('orgApplicants.methodAll') : flowMethod === 'oneClick' ? t('orgApplicants.methodOneClick') : t('orgApplicants.methodForm')}
                                onChange={(v) => {
                                    if (v === t('orgApplicants.methodOneClick')) setFlowMethod('oneClick');
                                    else if (v === t('orgApplicants.methodForm')) setFlowMethod('form');
                                    else setFlowMethod('all');
                                }}
                            />
                        </div>
                        <div className="w-full sm:w-[200px]">
                            <SelectField
                                label={t('dashboard.org.flowSortLabel')}
                                options={[t('dashboard.org.flowSortRelevance'), t('dashboard.org.flowSortName'), t('dashboard.org.flowSortDateNew'), t('dashboard.org.flowSortDateOld')]}
                                value={flowSort === 'relevance' ? t('dashboard.org.flowSortRelevance') : flowSort === 'name' ? t('dashboard.org.flowSortName') : flowSort === 'dateOld' ? t('dashboard.org.flowSortDateOld') : t('dashboard.org.flowSortDateNew')}
                                onChange={(v) => {
                                    if (v === t('dashboard.org.flowSortRelevance')) setFlowSort('relevance');
                                    else if (v === t('dashboard.org.flowSortName')) setFlowSort('name');
                                    else if (v === t('dashboard.org.flowSortDateOld')) setFlowSort('dateOld');
                                    else setFlowSort('dateNew');
                                }}
                            />
                        </div>
                    </div>

                    <div className="flex gap-8 overflow-x-auto pb-12 -mx-4 px-4 scrollbar-thin">
                        <KanbanColumn title={t('dashboard.org.kanban.inbox')} count={incomingFiltered.length} color="bg-stone-100" onAdd={() => handleOpenApplicants('pending')} showVisible={visibleInbox} showTotal={incomingFiltered.length} onShowMore={() => setVisibleInbox(v => v + FLOW_PAGE_SIZE)} emptyMessage={t('dashboard.org.flowColumnEmpty')}>
                            {incomingFiltered.slice(0, visibleInbox).map((app) => {
                                const opp = opportunities.find(o => o.id === app.opportunityId);
                                const volunteer = users.find(u => u.id === app.volunteerId) ?? null;
                                const match = opp ? getApplicantMatch(opp, app, volunteer) : null;
                                const name = app.volunteerName ?? t('roles.volunteer');
                                return (
                                    <ApplicantCard
                                        key={app.id}
                                        name={name}
                                        role={opp?.title ?? ''}
                                        status={app.status}
                                        matchScore={match?.score}
                                        matchReason={match ? t(match.reasonKey) : undefined}
                                        app={app}
                                        isExpanded={expandedCardId === app.id}
                                        onToggleExpand={() => setExpandedCardId(expandedCardId === app.id ? null : app.id)}
                                        onProfileClick={() => navigate(`/profile/${app.volunteerId}`)}
                                        onWrite={() => void handleWriteToApplicant(app.id)}
                                        onApprove={async () => {
                                            const res = await setApplicationStatus(app.id, ApplicationStatus.APPROVED);
                                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                        }}
                                        onReject={async () => {
                                            const res = await setApplicationStatus(app.id, ApplicationStatus.REJECTED);
                                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                        }}
                                    />
                                );
                            })}
                        </KanbanColumn>
                        <KanbanColumn title={t('dashboard.org.kanban.interview')} count={0} color="bg-amber-50/50" onAdd={() => handleOpenApplicants('pending')} emptyMessage={t('dashboard.org.flowColumnEmpty')}>
                            {/* reserved for future */}
                        </KanbanColumn>
                        <KanbanColumn title={t('dashboard.org.kanban.team')} count={approvedFiltered.length} color="bg-emerald-50/50" onAdd={() => handleOpenApplicants('approved')} showVisible={visibleTeam} showTotal={approvedFiltered.length} onShowMore={() => setVisibleTeam(v => v + FLOW_PAGE_SIZE)} emptyMessage={t('dashboard.org.flowColumnEmpty')}>
                            {approvedFiltered.slice(0, visibleTeam).map((app) => {
                                const opp = opportunities.find(o => o.id === app.opportunityId);
                                const volunteer = users.find(u => u.id === app.volunteerId) ?? null;
                                const match = opp ? getApplicantMatch(opp, app, volunteer) : null;
                                const name = app.volunteerName ?? t('roles.volunteer');
                                return (
                                    <ApplicantCard
                                        key={app.id}
                                        name={name}
                                        role={opp?.title ?? ''}
                                        status={app.status}
                                        matchScore={match?.score}
                                        matchReason={match ? t(match.reasonKey) : undefined}
                                        app={app}
                                        onProfileClick={() => navigate(`/profile/${app.volunteerId}`)}
                                        onWrite={() => void handleWriteToApplicant(app.id)}
                                        onApprove={async () => {
                                            const res = await setApplicationStatus(app.id, ApplicationStatus.APPROVED);
                                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                        }}
                                        onReject={async () => {
                                            const res = await setApplicationStatus(app.id, ApplicationStatus.REJECTED);
                                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                        }}
                                    />
                                );
                            })}
                        </KanbanColumn>
                    </div>
                </>
            )}
        </PageContainer>
    );
};

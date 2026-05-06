/* eslint-disable @typescript-eslint/no-explicit-any -- see LINT-WARNINGS.md */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Award, MessageCircle, Search, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { getApiClient } from '../api';
import type { BadgeItem } from '../api';
import { ApplicationMethod, ApplicationStatus } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, IconButton, Input, PillTabs, SelectField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { getApplicantMatch } from '../utils/matching';
import { getVisibleMlReasons } from '../utils/mlReasons';
import { DNAResult } from '../src/components/dna/DNAResult';

const APPLICANTS_PAGE_SIZE = 25;
const APPLICANT_BADGES_SHOW = 3;

const ApplicantBadges: React.FC<{ volunteerId: string }> = ({ volunteerId }) => {
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  useEffect(() => {
    getApiClient().getUserBadges(volunteerId).then(setBadges).catch(() => setBadges([]));
  }, [volunteerId]);
  if (badges.length === 0) return null;
  const show = badges.slice(0, APPLICANT_BADGES_SHOW);
  const rest = badges.length - show.length;
  return (
    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
      {show.map((b) => (
        <span
          key={b.id}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-stone-200 bg-stone-50 text-stone-600"
          title={`${b.name}: ${b.description}`}
        >
          <Award size={16} aria-hidden />
        </span>
      ))}
      {rest > 0 && (
        <span className="text-xs text-stone-500 font-medium ml-0.5" title={badges.slice(APPLICANT_BADGES_SHOW).map((b) => b.name).join(', ')}>
          +{rest} {rest === 1 ? 'ещё' : 'ещё'}
        </span>
      )}
    </div>
  );
};

export const ManageApplicantsPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { currentUser, users, opportunities, applications, conversations, setApplicationStatus, ensureConversationForApplication } = useAppStore();

  const opportunity = useMemo(() => opportunities.find(o => o.id === id), [opportunities, id]);
  const isOwner = !!(currentUser && opportunity && currentUser.id === opportunity.organizerId);

  const initialTab = (location.state as { initialTab?: 'pending' | 'approved' | 'rejected' | 'waitlist' })?.initialTab;
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected' | 'waitlist'>(initialTab ?? 'pending');

  useEffect(() => {
    if (initialTab && ['pending', 'approved', 'rejected', 'waitlist'].includes(initialTab)) setTab(initialTab);
  }, [id, initialTab]);
  const [q, setQ] = useState('');
  const [method, setMethod] = useState<'all' | 'oneClick' | 'form'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'date'>('relevance');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(APPLICANTS_PAGE_SIZE);

  const allForOpp = useMemo(() => {
    if (!opportunity) return [];
    return applications.filter(a => a.opportunityId === opportunity.id);
  }, [applications, opportunity]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const byStatus = allForOpp.filter(a => {
      if (tab === 'pending') return a.status === ApplicationStatus.PENDING;
      if (tab === 'approved') return a.status === ApplicationStatus.APPROVED;
      if (tab === 'waitlist') return a.status === ApplicationStatus.WAITLISTED;
      return a.status === ApplicationStatus.REJECTED;
    });
    const byMethod = byStatus.filter((a) => {
      if (method === 'all') return true;
      if (method === 'oneClick') return (a.method ?? ApplicationMethod.ONE_CLICK) === ApplicationMethod.ONE_CLICK;
      return (a.method ?? ApplicationMethod.ONE_CLICK) === ApplicationMethod.FORM;
    });
    if (!query) return byMethod;
    return byMethod.filter(a => (a.volunteerName ?? '').toLowerCase().includes(query));
  }, [allForOpp, q, tab, method]);

  const sorted = useMemo(() => {
    if (sortBy === 'date') return [...filtered].sort((a, b) => (b.appliedDate ?? '').localeCompare(a.appliedDate ?? ''));
    if (!opportunity || users.length === 0) return filtered;
    return [...filtered].sort((a, b) => {
      const volA = users.find(u => u.id === a.volunteerId) ?? null;
      const volB = users.find(u => u.id === b.volunteerId) ?? null;
      const scoreA = getApplicantMatch(opportunity, a, volA).score;
      const scoreB = getApplicantMatch(opportunity, b, volB).score;
      return scoreB - scoreA;
    });
  }, [filtered, sortBy, opportunity, users]);

  useEffect(() => { setVisibleCount(APPLICANTS_PAGE_SIZE); }, [tab, q, method, sortBy]);

  const visibleList = useMemo(() => sorted.slice(0, visibleCount), [sorted, visibleCount]);
  const hasMore = sorted.length > visibleCount;

  if (!opportunity) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <Button variant="ghost" onClick={() => navigate('/my-initiatives')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
          <h1 className="mt-8 text-3xl font-serif text-stone-900">{t('orgApplicants.notFoundTitle')}</h1>
          <p className="mt-3 text-stone-600">{t('orgApplicants.notFoundDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  if (!isOwner) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <Button variant="ghost" onClick={() => navigate('/org')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
          <h1 className="mt-8 text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
          <p className="mt-3 text-stone-600">{t('orgApplicants.accessDeniedDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  const waitlistCount = allForOpp.filter(a => a.status === ApplicationStatus.WAITLISTED).length;
  const tabs = [
    { id: 'pending', label: t('orgApplicants.tabs.pending', { count: allForOpp.filter(a => a.status === ApplicationStatus.PENDING).length }) },
    { id: 'approved', label: t('orgApplicants.tabs.approved', { count: allForOpp.filter(a => a.status === ApplicationStatus.APPROVED).length }) },
    { id: 'rejected', label: t('orgApplicants.tabs.rejected', { count: allForOpp.filter(a => a.status === ApplicationStatus.REJECTED).length }) },
    { id: 'waitlist', label: t('orgApplicants.tabs.waitlist', { count: waitlistCount, defaultValue: `Ожидание (${waitlistCount})` }) },
  ];

  return (
    <PageContainer className="pb-20">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
          <ArrowLeft size={16} />
          {t('common.back')}
        </Button>
      </div>

      <div className="max-w-6xl mx-auto">
        <div className="mb-10">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgApplicants.kicker')}</div>
          <h1 className="mt-3 text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">{opportunity.title}</h1>
          <p className="mt-4 text-stone-600 text-lg font-light leading-relaxed">{t('orgApplicants.subtitle')}</p>
        </div>

        <div className="mb-6 flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
          <div className="w-full md:w-auto">
            <PillTabs
              tabs={tabs}
              value={tab}
              onChange={(v) => setTab(v as any)}
              layoutId="orgApplicantsTab"
            />
          </div>
          <div className="w-full md:max-w-[720px] grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
                {t('common.search')}
              </label>
              <Input
                aria-label={t('orgApplicants.searchAria')}
                icon={Search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('orgApplicants.searchPlaceholder')}
                className="h-[58px] rounded-2xl bg-white"
              />
            </div>
            <SelectField
              label={t('orgApplicants.methodFilter')}
              options={[t('orgApplicants.methodAll'), t('orgApplicants.methodOneClick'), t('orgApplicants.methodForm')]}
              value={
                method === 'form'
                  ? t('orgApplicants.methodForm')
                  : method === 'oneClick'
                    ? t('orgApplicants.methodOneClick')
                    : t('orgApplicants.methodAll')
              }
              onChange={(v) => {
                const next = v === t('orgApplicants.methodForm') ? 'form' : v === t('orgApplicants.methodOneClick') ? 'oneClick' : 'all';
                setMethod(next);
              }}
            />
            <SelectField
              label={t('dashboard.org.flowSortLabel')}
              options={[t('match.sortByRelevance'), t('dashboard.org.flowSortDateNew')]}
              value={sortBy === 'relevance' ? t('match.sortByRelevance') : t('dashboard.org.flowSortDateNew')}
              onChange={(v) => setSortBy(v === t('match.sortByRelevance') ? 'relevance' : 'date')}
            />
          </div>
        </div>

        <div className="space-y-3">
          {visibleList.map((app) => {
            const name = app.volunteerName ?? t('orgApplicants.unknownVolunteer');
            const conv = conversations.find(c => c.applicationId === app.id);
            const volunteer = users.find(u => u.id === app.volunteerId) ?? null;
            const match = opportunity ? getApplicantMatch(opportunity, app, volunteer) : null;
            const isExpanded = expandedId === app.id;
            const hasForm = !!app.form && Object.values(app.form).some((v) => v != null && String(v).trim() !== '');
            const methodLabel = (app.method ?? ApplicationMethod.ONE_CLICK) === ApplicationMethod.FORM ? t('orgApplicants.methodForm') : t('orgApplicants.methodOneClick');
            const visibleMlReason = getVisibleMlReasons(app.mlReasons)[0];
            return (
              <div key={app.id} className="bg-white border border-stone-200 rounded-[1.5rem] p-5">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex-grow min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/profile/${app.volunteerId}`)}
                    className="text-left text-lg font-serif text-stone-900 truncate hover:underline"
                    aria-label={t('orgApplicants.openProfile')}
                    title={t('orgApplicants.openProfile')}
                  >
                    {name}
                  </button>
                  <ApplicantBadges volunteerId={app.volunteerId} />
                  <div className="mt-2">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-1">ML рейтинг</div>
                    {app.mlScore !== null && app.mlScore !== undefined ? (
                      <div className="flex flex-col items-start gap-1">
                        <div
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            app.mlScore >= 0.7
                              ? 'bg-green-100 text-green-700'
                              : app.mlScore >= 0.4
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {Math.min(99, Math.round(app.mlScore * 100))}% релевантность
                        </div>
                        {visibleMlReason && (
                          <span className="text-xs text-gray-400">{visibleMlReason}</span>
                        )}
                      </div>
                    ) : match ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-sm font-bold tabular-nums ${match.score > 80 ? 'text-emerald-600' : 'text-amber-600'}`}>{match.score}%</span>
                        <span className="text-xs text-stone-500">{t(match.reasonKey)}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </div>
                  <div className="mt-2">
                    <DNAResult userId={app.volunteerId} size="sm" />
                  </div>
                  <div className="text-xs text-stone-500 font-medium mt-1">
                    {t('orgApplicants.applicationId')}: <span className="tabular-nums">{app.id}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                      {methodLabel}
                    </span>
                    {app.status === ApplicationStatus.WAITLISTED && (
                      <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-amber-200 bg-amber-50 text-amber-700">
                        #{app.waitlistPosition ?? '—'} {t('waitlist.badge', { defaultValue: 'Очередь' })}
                      </span>
                    )}
                    <button
                      type="button"
                      className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                      onClick={() => setExpandedId(isExpanded ? null : app.id)}
                    >
                      <FileText size={14} className="inline -mt-0.5 mr-2" />
                      {t('orgApplicants.detailsTitle')}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <IconButton
                    aria-label={t('orgApplicants.openChat')}
                    variant="secondary"
                    className="p-2.5 rounded-xl"
                    onClick={() => {
                      void (async () => {
                        if (!conv) {
                          const res = await ensureConversationForApplication(app);
                          navigate('/messages', { state: 'error' in res ? { applicationId: app.id } : { conversationId: res.conversation.id } });
                          return;
                        }
                        navigate('/messages', { state: { conversationId: conv.id } });
                      })();
                    }}
                  >
                    <MessageCircle size={18} />
                  </IconButton>

                  {app.status === ApplicationStatus.PENDING && (
                    <>
                      <Button
                        variant="ghost"
                        className="text-xs px-3 py-2 rounded-full text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-rose-200/70"
                        onClick={async () => {
                          const res = await setApplicationStatus(app.id, ApplicationStatus.REJECTED);
                          if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                        }}
                      >
                        {t('dashboard.org.applicant.reject')}
                      </Button>
                      <Button
                        variant="ghost"
                        className="text-xs px-3 py-2 rounded-full text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border border-emerald-200/70"
                        onClick={async () => {
                          const res = await setApplicationStatus(app.id, ApplicationStatus.APPROVED);
                          if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                        }}
                      >
                        {t('dashboard.org.applicant.approve')}
                      </Button>
                    </>
                  )}
                  {app.status === ApplicationStatus.WAITLISTED && (
                    <Button
                      variant="ghost"
                      className="text-xs px-3 py-2 rounded-full text-amber-700 hover:text-amber-800 hover:bg-amber-50 border border-amber-200/70"
                      onClick={async () => {
                        const res = await setApplicationStatus(app.id, ApplicationStatus.PENDING);
                        if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                      }}
                    >
                      {t('waitlist.moveToPending', { defaultValue: 'Перевести в ожидающие' })}
                    </Button>
                  )}
                </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 border-t border-stone-100 pt-4">
                    {!hasForm ? (
                      <div className="text-sm text-stone-500">{t('orgApplicants.detailsEmpty')}</div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        {app.form?.phone && (
                          <div><span className="text-stone-400">{t('orgApplicants.formLabels.phone')}:</span> <span className="text-stone-900 font-semibold">{app.form.phone}</span></div>
                        )}
                        {app.form?.availability && (
                          <div className="md:col-span-2">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('orgApplicants.formLabels.availability')}</div>
                            <div className="text-stone-800">{app.form.availability}</div>
                          </div>
                        )}
                        {app.form?.motivation && (
                          <div className="md:col-span-2">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('orgApplicants.formLabels.motivation')}</div>
                            <div className="text-stone-800 whitespace-pre-wrap">{app.form.motivation}</div>
                          </div>
                        )}
                        {app.form?.experience && (
                          <div className="md:col-span-2">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('orgApplicants.formLabels.experience')}</div>
                            <div className="text-stone-800 whitespace-pre-wrap">{app.form.experience}</div>
                          </div>
                        )}
                        {app.form?.attachments?.length ? (
                          <div className="md:col-span-2">
                            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2">{t('orgApplicants.formLabels.attachments')}</div>
                            <div className="flex flex-wrap gap-2">
                              {app.form.attachments.map((a) => (
                                <a
                                  key={a.id}
                                  href={a.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-stone-50 border border-stone-200 text-stone-700 hover:bg-white"
                                >
                                  <FileText size={16} className="text-stone-400" />
                                  <span className="text-xs font-semibold max-w-[260px] truncate">{a.name}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {hasMore && (
            <div className="flex flex-col items-center gap-3 py-6">
              <p className="text-sm text-stone-500">{t('orgApplicants.showingCount', { visible: visibleCount, total: sorted.length })}</p>
              <Button
                variant="secondary"
                className="rounded-full px-6"
                onClick={() => setVisibleCount(v => v + APPLICANTS_PAGE_SIZE)}
              >
                {t('orgApplicants.showMore')}
              </Button>
            </div>
          )}

          {sorted.length === 0 && (
            <div className="text-center py-16 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50">
              <div className="text-stone-900 font-serif text-xl">{t('orgApplicants.emptyTitle')}</div>
              <div className="mt-2 text-stone-500 text-sm">{t('orgApplicants.emptyDesc')}</div>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
};

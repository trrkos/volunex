import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { MapPin, Calendar, Users, ArrowLeft, ArrowRight, Star, CheckCircle2, ChevronRight, Flag, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, SkeletonBox, SkeletonText, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import type { ApiError } from '../api';
import { ApplicationStatus, ModerationTargetType, ReviewTargetType, UserRole } from '../types';
import type { Opportunity } from '../types';
import { ReportModal } from './ReportModal';
import { getVolunteerOpportunityMatch } from '../utils/matching';
import { ReviewForm } from './reviews/ReviewForm';
import { SentimentBadge } from './reviews/SentimentBadge';
import type { OpportunitySentiment } from '../api/contracts';
import { useABTracking } from '../src/hooks/useABTracking';
import { calendarApi, groupsApi } from '../api/client';
import type { ConflictResult, VolunteerGroupInfo } from '../api/client';
import { getCategoryLabel } from '../utils/categoryLabels';

const isUsefulImage = (src?: string | null): src is string => {
  const normalized = (src ?? '').trim();
  return normalized.length > 0 && !normalized.includes('placeholder.svg');
};

const OpportunityDetailImage: React.FC<{ src?: string | null; title: string }> = ({ src, title }) => {
  const [failed, setFailed] = useState(false);

  if (!isUsefulImage(src) || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-50 via-amber-50 to-stone-100">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/90 text-emerald-700 shadow-sm">
            <Sparkles size={24} />
          </div>
          <p className="text-sm font-medium text-stone-700">Доброе дело</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      loading="lazy"
      className="w-full h-full object-cover"
      onError={() => setFailed(true)}
    />
  );
};

export const OpportunityDetailsPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { opportunities, currentUser, applications, applyToOpportunity, cancelApplication, reviews, loadOpportunity, loadOpportunitySentiment, isLoading } = useAppStore();
  const [reportOpen, setReportOpen] = useState(false);
  const [isLoadingOpportunity, setIsLoadingOpportunity] = useState(false);
  const [loadOpportunityError, setLoadOpportunityError] = useState<ApiError | null>(null);
  const [sentiment, setSentiment] = useState<OpportunitySentiment | null>(null);
  const [conflict, setConflict] = useState<ConflictResult | null>(null);
  const [conflictDismissed, setConflictDismissed] = useState(false);
  const [myGroups, setMyGroups] = useState<VolunteerGroupInfo[]>([]);
  const [groupApplyOpen, setGroupApplyOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [groupApplying, setGroupApplying] = useState(false);
  const { trackApplication: abTrackApplication } = useABTracking();
  const [loadedOpportunity, setLoadedOpportunity] = useState<Opportunity | null>(null);
  const loadOpportunityRequestRef = useRef(0);

  const opportunity = useMemo(
    () => opportunities.find((o) => o.id === id) ?? (loadedOpportunity?.id === id ? loadedOpportunity : null),
    [opportunities, id, loadedOpportunity],
  );
  const myApplication = useMemo(() => {
    if (!currentUser || !opportunity) return null;
    return applications.find((a) => a.opportunityId === opportunity.id && a.volunteerId === currentUser.id) ?? null;
  }, [applications, currentUser, opportunity]);
  const myApplied = !!myApplication;
  const isWaitlisted = myApplication?.status === ApplicationStatus.WAITLISTED;
  const myStatusLabel = myApplication
    ? {
        [ApplicationStatus.PENDING]: t('opportunities.status.pending'),
        [ApplicationStatus.APPROVED]: t('opportunities.status.approved'),
        [ApplicationStatus.REJECTED]: t('opportunities.status.rejected'),
        [ApplicationStatus.COMPLETED]: t('opportunities.status.completed'),
        [ApplicationStatus.WAITLISTED]: t('opportunities.status.waitlisted', { defaultValue: 'В очереди ожидания' }),
      }[myApplication.status]
    : null;
  const waitlistCount = useMemo(
    () => (opportunity ? applications.filter((a) => a.opportunityId === opportunity.id && a.status === ApplicationStatus.WAITLISTED).length : 0),
    [applications, opportunity],
  );
  const isFull = !!(opportunity && opportunity.spotsTotal > 0 && opportunity.spotsFilled >= opportunity.spotsTotal);

  useEffect(() => {
    if (!id || opportunity) return;
    const requestId = loadOpportunityRequestRef.current + 1;
    loadOpportunityRequestRef.current = requestId;
    setIsLoadingOpportunity(true);
    setLoadOpportunityError(null);
    loadOpportunity(id).then((res) => {
      if (loadOpportunityRequestRef.current !== requestId) return;
      setIsLoadingOpportunity(false);
      if ('error' in res) setLoadOpportunityError(res.error);
      else setLoadedOpportunity(res.opportunity);
    });
  }, [id, opportunity, loadOpportunity]);

  const organizerReviews = useMemo(() => {
    if (!opportunity) return [];
    return reviews.filter(
      (r) => r.targetId === opportunity.organizerId && r.targetType === ReviewTargetType.ORGANIZATION
    );
  }, [opportunity, reviews]);

  const organizerAvg = useMemo(() => {
    if (!organizerReviews.length) return 0;
    const sum = organizerReviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / organizerReviews.length) * 10) / 10;
  }, [organizerReviews]);

  const matchResult = useMemo(
    () => (currentUser && opportunity ? getVolunteerOpportunityMatch(currentUser, opportunity) : null),
    [currentUser, opportunity],
  );

  useEffect(() => {
    if (!opportunity?.id) return;
    loadOpportunitySentiment(opportunity.id).then((res) => {
      if (res.ok) setSentiment(res.sentiment);
    });
  }, [opportunity?.id, loadOpportunitySentiment]);

  useEffect(() => {
    if (currentUser?.role === UserRole.VOLUNTEER) {
      groupsApi.getMyGroups().then(setMyGroups).catch(() => {});
    }
  }, [currentUser]);

  const canReview =
    currentUser?.role === UserRole.VOLUNTEER &&
    myApplication &&
    (myApplication.status === ApplicationStatus.APPROVED || myApplication.status === ApplicationStatus.COMPLETED);
  const refetchSentiment = () => {
    if (opportunity?.id) {
      loadOpportunitySentiment(opportunity.id).then((res) => {
        if (res.ok) setSentiment(res.sentiment);
      });
    }
  };

  const API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

  const renderStars = (rating: number) => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} size={14} className={value <= rating ? 'text-amber-500' : 'text-stone-300'} />
      ))}
    </div>
  );

  if (!opportunity && (isLoading || isLoadingOpportunity)) {
    return (
      <PageContainer className="pb-20">
        <div className="mb-8">
          <SkeletonBox className="h-10 w-36" />
        </div>
        <div className="space-y-8">
          <SkeletonBox className="h-[360px] w-full rounded-[2.5rem]" />
          <SkeletonBox className="h-12 w-3/4" />
          <SkeletonText lines={3} />
        </div>
      </PageContainer>
    );
  }

  if (!opportunity) {
    return (
      <PageContainer>
        <EmptyState
          title={t('details.notFoundTitle')}
          description={loadOpportunityError ? getApiErrorMessage(t, loadOpportunityError) : t('details.notFoundDesc')}
          action={
            <Button variant="secondary" onClick={() => navigate('/opportunities')}>
              <ArrowLeft size={18} />
              {t('details.backToCatalog')}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const canSeeHidden = currentUser?.role === UserRole.ADMIN || currentUser?.id === opportunity.organizerId;
  if (opportunity.isHidden && !canSeeHidden) {
    return (
      <PageContainer>
        <EmptyState
          title={t('common.accessDenied')}
          description={t('details.hiddenDesc')}
          action={
            <Button variant="secondary" onClick={() => navigate('/opportunities')}>
              <ArrowLeft size={18} />
              {t('details.backToCatalog')}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const fillPct = Math.min(100, Math.round((opportunity.spotsFilled / opportunity.spotsTotal) * 100));
  const isClosed = !!opportunity.isClosed;

  return (
    <PageContainer className="pb-20">
      <Helmet>
        <title>{t('opportunities.detailDocTitle', { title: opportunity.title })}</title>
        <meta name="description" content={(opportunity.description ?? '').slice(0, 160)} />
        <meta property="og:title" content={opportunity.title} />
        <meta property="og:description" content={opportunity.description?.slice(0, 160) ?? ''} />
        <meta property="og:image" content={`${API_URL}/og-image/opportunity/${opportunity.id}`} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={`${API_URL}/og-image/opportunity/${opportunity.id}`} />
      </Helmet>
      <div className="mb-8">
        <Button variant="ghost" onClick={() => navigate(-1)} aria-label={t('details.backToCatalog')} className="px-0 rounded-none text-stone-500 hover:text-stone-900 dark:text-gray-400 dark:hover:text-gray-100">
          <ArrowLeft size={16} />
          {t('common.back')}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7">
          {opportunity.isHidden && canSeeHidden && (
            <div className="mb-6 bg-amber-50 border border-amber-100 rounded-[1.75rem] p-5">
              <div className="text-xs font-bold uppercase tracking-widest text-amber-800">{t('opportunities.badges.hidden')}</div>
              <div className="mt-2 text-sm text-amber-900">
                {t('details.hiddenDesc')}
                {opportunity.hiddenReason ? (
                  <>
                    {' '}
                    <span className="font-semibold">{opportunity.hiddenReason}</span>
                  </>
                ) : null}
              </div>
              {opportunity.hiddenAt && (
                <div className="mt-2 text-xs text-amber-800/80 tabular-nums">{new Date(opportunity.hiddenAt).toLocaleString()}</div>
              )}
            </div>
          )}
          {opportunity.isArchived && canSeeHidden && (
            <div className="mb-6 bg-stone-50 border border-stone-200 rounded-[1.75rem] p-5">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('opportunities.badges.archived')}</div>
            </div>
          )}
          <div className="bg-white dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 overflow-hidden shadow-sm">
            <div className="relative h-[360px] bg-stone-100 dark:bg-gray-700">
              <OpportunityDetailImage src={opportunity.imageUrl} title={opportunity.title} />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950/60 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-8">
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="px-3 py-1.5 bg-white/95 dark:bg-gray-800/95 backdrop-blur text-[10px] font-bold uppercase tracking-wider rounded-full border border-white/50 text-stone-900 dark:text-gray-100">
                    {getCategoryLabel(opportunity.category)}
                  </span>
                </div>
                <h1 className="text-4xl md:text-6xl font-serif text-white tracking-tight leading-[1]">
                  {opportunity.title}
                </h1>
                <div className="mt-5 flex flex-wrap gap-3 text-sm text-stone-200">
                  <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 px-3 py-2 rounded-full">
                    <MapPin size={16} />
                    {opportunity.location}
                  </span>
                  <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 px-3 py-2 rounded-full">
                    <Calendar size={16} />
                    {opportunity.date}
                  </span>
                  <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 px-3 py-2 rounded-full">
                    <Users size={16} />
                    {opportunity.spotsFilled}/{opportunity.spotsTotal}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-8 md:p-10">
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500">
                {t('details.organizer')}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="text-2xl font-serif text-stone-900 dark:text-gray-100">{opportunity.organization}</div>
                {organizerReviews.length > 0 && (
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-gray-400">
                    {renderStars(Math.round(organizerAvg))}
                    <span className="font-semibold text-stone-700 dark:text-gray-300 tabular-nums">{organizerAvg}</span>
                    <span>({organizerReviews.length})</span>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center gap-4">
                <Link
                  to={`/profile/${opportunity.organizerId}`}
                  className="text-xs font-bold uppercase tracking-widest text-amber-700 hover:text-amber-800"
                >
                  {t('details.seeOrganizerProfile')}
                </Link>
                {currentUser && currentUser.id !== opportunity.organizerId && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300 flex items-center gap-1.5"
                  >
                    <Flag size={12} />
                    {t('reportModal.reportButton')}
                  </button>
                )}
              </div>
              {reportOpen && (
                <ReportModal
                  targetType={ModerationTargetType.OPPORTUNITY}
                  targetId={opportunity.id}
                  targetLabel={opportunity.title}
                  onClose={() => setReportOpen(false)}
                />
              )}

              {matchResult && matchResult.score > 0 && (
                <div className="mt-8 p-5 rounded-[1.75rem] bg-amber-50 border border-amber-100">
                  <div className="text-xs font-bold uppercase tracking-widest text-amber-800">
                    {t('match.matchWithProfile')}
                  </div>
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-serif text-stone-900 dark:text-gray-100 tabular-nums">{matchResult.score}%</span>
                    <span className="text-sm text-stone-600 dark:text-gray-300">{t(matchResult.reasonKey)}</span>
                  </div>
                </div>
              )}

              {sentiment && (
                <div className="mt-8">
                  <SentimentBadge
                    label={sentiment.label}
                    score={sentiment.overallScore}
                    reviewCount={sentiment.reviewCount}
                  />
                </div>
              )}

              {canReview && (
                <div className="mt-8">
                  <ReviewForm opportunityId={opportunity.id} onSuccess={refetchSentiment} />
                </div>
              )}

              <div className="mt-8">
                <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                  {t('details.aboutTitle')}
                </h2>
                <p className="mt-4 text-stone-700 dark:text-gray-300 font-light leading-relaxed text-lg">
                  {opportunity.description}
                </p>
              </div>

              {opportunity.tags?.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {opportunity.tags.map((tag) => (
                    <span key={tag} className="px-3 py-1.5 bg-stone-50 dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-stone-600 dark:text-gray-300 rounded-lg text-xs font-medium">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-[110px] space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200/80 dark:border-gray-700/80 p-6 shadow-sm shadow-stone-100">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[11px] font-medium uppercase tracking-widest text-stone-400 dark:text-gray-500">
                  {t('details.teamFill')}
                </span>
                <span className="text-sm font-medium text-stone-600 dark:text-gray-300 tabular-nums">{fillPct}%</span>
              </div>
              <div className="h-2 bg-stone-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-stone-700 transition-[width] duration-500 ease-out"
                  style={{ width: `${fillPct}%` }}
                />
              </div>

              <div className="mt-6 pt-5 border-t border-stone-100 dark:border-gray-700">
                {isWaitlisted ? (
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-50">
                      <Users className="text-amber-600" size={18} />
                    </div>
                    <p className="font-serif text-base text-stone-800 dark:text-gray-200">
                      {t('waitlist.yourPosition', {
                        position: myApplication?.waitlistPosition ?? '—',
                        defaultValue: `Вы #${myApplication?.waitlistPosition ?? '—'} в очереди ожидания`,
                      })}
                    </p>
                    <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                      {t('opportunities.status.waitlisted', { defaultValue: 'В очереди ожидания' })}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!myApplication) return;
                        const res = await cancelApplication(myApplication.id);
                        if (res && 'error' in res) {
                          toast.error(getApiErrorMessage(t, (res as { error: ApiError }).error));
                          return;
                        }
                        toast.success(t('waitlist.leftWaitlist', { defaultValue: 'Вы вышли из очереди ожидания' }));
                      }}
                      className="text-xs font-medium text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200 underline underline-offset-2 transition-colors"
                    >
                      {t('waitlist.leave', { defaultValue: 'Выйти из очереди' })}
                    </button>
                  </div>
                ) : myApplied ? (
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50">
                      <CheckCircle2 className="text-emerald-600" size={18} />
                    </div>
                    <p className="font-serif text-base text-stone-800 dark:text-gray-200">
                      {t('details.alreadyApplied')}
                    </p>
                    {myStatusLabel && (
                      <span
                        className={`text-xs font-medium px-3 py-1.5 rounded-full ${
                          myApplication?.status === ApplicationStatus.APPROVED
                            ? 'bg-emerald-50 text-emerald-700'
                            : myApplication?.status === ApplicationStatus.PENDING
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-stone-100 dark:bg-gray-700 text-stone-600 dark:text-gray-300'
                        }`}
                      >
                        {myStatusLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/my-applications')}
                      className="mt-1 flex items-center gap-2 rounded-full border border-stone-200 dark:border-gray-700 bg-stone-50/80 dark:bg-gray-800/80 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-gray-300 hover:bg-stone-100 dark:hover:bg-gray-700 hover:border-stone-300 dark:hover:border-gray-600 transition-colors"
                    >
                      {t('apply.goToMyProjects')}
                      <ChevronRight size={14} className="text-stone-400 dark:text-gray-500" />
                    </button>
                  </div>
                ) : isClosed ? (
                  <div className="space-y-2">
                    <Button disabled className="w-full justify-center bg-stone-100 dark:bg-gray-700 text-stone-600 dark:text-gray-300 border border-stone-200 dark:border-gray-700">
                      {t('details.closed')}
                    </Button>
                    <p className="text-center text-xs text-stone-500 dark:text-gray-400">
                      {t('details.closedHint', { defaultValue: 'Набор временно закрыт' })}
                    </p>
                  </div>
                ) : isFull ? (
                  <div className="space-y-3">
                    <Button
                      aria-label={t('waitlist.joinAria', { title: opportunity.title, defaultValue: `Join waitlist for ${opportunity.title}` })}
                      onClick={async () => {
                        if (!currentUser) {
                          navigate('/login');
                          return;
                        }
                        const res = await applyToOpportunity(opportunity.id);
                        if ('error' in res) {
                          toast.error(
                            getApiErrorMessage(t, res.error, {
                              CONFLICT: 'apply.errors.alreadyApplied',
                              UNAUTHORIZED: 'apply.errors.unauthorized',
                              NOT_FOUND: 'apply.errors.notFound',
                              UNKNOWN: 'apply.errors.unknown',
                            })
                          );
                          return;
                        }
                        toast.success(t('waitlist.joined', { defaultValue: 'Вы добавлены в очередь ожидания' }));
                      }}
                      className="w-full justify-center bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
                    >
                      <Users size={18} className="opacity-80" />
                      {t('waitlist.join', { defaultValue: 'Встать в очередь ожидания' })}
                    </Button>
                    {waitlistCount > 0 && (
                      <p className="text-center text-xs text-stone-500 dark:text-gray-400">
                        {t('waitlist.peopleWaiting', { count: waitlistCount, defaultValue: `${waitlistCount} чел. в очереди` })}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    {conflict?.hasConflict && !conflictDismissed && (
                      <div className="mb-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50">
                        <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                          {t('calendar.conflictWarning', {
                            title: conflict.conflictingOpportunity?.title,
                            defaultValue: `У вас уже есть "${conflict.conflictingOpportunity?.title}" в это же время`,
                          })}
                        </p>
                        <div className="mt-3 flex gap-2">
                          <Button
                            variant="primary"
                            className="text-xs px-4 py-2"
                            onClick={async () => {
                              setConflictDismissed(true);
                              abTrackApplication(opportunity.id);
                              const res = await applyToOpportunity(opportunity.id, { force: true });
                              if ('error' in res) {
                                toast.error(getApiErrorMessage(t, res.error, {
                                  CONFLICT: 'apply.errors.alreadyApplied',
                                  UNAUTHORIZED: 'apply.errors.unauthorized',
                                  NOT_FOUND: 'apply.errors.notFound',
                                  UNKNOWN: 'apply.errors.unknown',
                                }));
                                return;
                              }
                              toast.success(t('apply.toastApplied'));
                              navigate('/my-applications');
                            }}
                          >
                            {t('calendar.applyAnyway', { defaultValue: 'Подать заявку всё равно' })}
                          </Button>
                          <Button
                            variant="secondary"
                            className="text-xs px-4 py-2"
                            onClick={() => { setConflict(null); setConflictDismissed(false); }}
                          >
                            {t('common.cancel', { defaultValue: 'Отмена' })}
                          </Button>
                        </div>
                      </div>
                    )}

                    <Button
                      aria-label={t('apply.applyAria', { title: opportunity.title, defaultValue: `Apply to ${opportunity.title}` })}
                      onClick={async () => {
                        if (!currentUser) {
                          navigate('/login');
                          return;
                        }
                        if (!conflictDismissed) {
                          try {
                            const check = await calendarApi.checkConflict(opportunity.id);
                            if (check.hasConflict) {
                              setConflict(check);
                              return;
                            }
                          } catch { /* proceed without conflict check */ }
                        }
                        abTrackApplication(opportunity.id);
                        const res = await applyToOpportunity(opportunity.id);
                        if ('error' in res) {
                          toast.error(
                            getApiErrorMessage(t, res.error, {
                              CONFLICT: 'apply.errors.alreadyApplied',
                              UNAUTHORIZED: 'apply.errors.unauthorized',
                              NOT_FOUND: 'apply.errors.notFound',
                              UNKNOWN: 'apply.errors.unknown',
                            })
                          );
                          return;
                        }
                        toast.success(t('apply.toastApplied'));
                        navigate('/my-applications');
                      }}
                      className="w-full justify-center"
                    >
                      {t('apply.oneClick')}
                      <ArrowRight size={18} className="opacity-70" />
                    </Button>

                    <Link to={`/opportunities/${opportunity.id}/apply`}>
                      <Button variant="secondary" className="w-full justify-center">
                        {t('apply.openForm')}
                      </Button>
                    </Link>

                    {myGroups.length > 0 && (
                      <Button
                        variant="secondary"
                        className="w-full justify-center mt-2"
                        onClick={() => { setGroupApplyOpen(true); setSelectedGroupId(myGroups[0].id); }}
                      >
                        <Users size={18} className="opacity-70" />
                        Подать заявку группой
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="bg-stone-50 dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 p-8">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                {t('details.tipTitle')}
              </div>
              <p className="mt-3 text-sm text-stone-600 dark:text-gray-300 leading-relaxed">
                {t('details.tipDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>
      {groupApplyOpen && opportunity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setGroupApplyOpen(false)}>
          <div
            className="relative w-full max-w-md bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setGroupApplyOpen(false)} className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300">
              <ArrowLeft size={18} />
            </button>
            <h3 className="text-xl font-serif text-stone-900 dark:text-gray-100 mb-4">Подать заявку группой</h3>

            <div className="mb-4">
              <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400 mb-2">
                Выберите группу
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-gray-600 bg-stone-50 dark:bg-gray-700 text-stone-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
              >
                {myGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.memberCount} чел.)
                  </option>
                ))}
              </select>
            </div>

            {(() => {
              const selectedGroup = myGroups.find((g) => g.id === selectedGroupId);
              if (!selectedGroup) return null;
              const spotsAvailable = opportunity.spotsTotal - opportunity.spotsFilled;
              const hasEnoughSpots = opportunity.spotsTotal === 0 || selectedGroup.memberCount <= spotsAvailable;
              return (
                <>
                  <div className="mb-4 space-y-1">
                    <p className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">Участники</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedGroup.members.map((m) => (
                        <span key={m.id} className="inline-flex items-center gap-1.5 bg-stone-50 dark:bg-gray-700 px-2.5 py-1 rounded-full text-xs text-stone-600 dark:text-gray-300">
                          {m.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {!hasEnoughSpots && (
                    <p className="mb-4 text-sm text-red-600 dark:text-red-400">
                      Недостаточно мест: нужно {selectedGroup.memberCount}, свободно {Math.max(0, spotsAvailable)}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={groupApplying || !hasEnoughSpots || selectedGroup.myRole !== 'LEADER'}
                    onClick={async () => {
                      setGroupApplying(true);
                      try {
                        await groupsApi.applyAsGroup(selectedGroup.id, opportunity.id);
                        toast.success(`Групповая заявка отправлена (${selectedGroup.memberCount} чел.)`);
                        setGroupApplyOpen(false);
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : 'Ошибка');
                      } finally {
                        setGroupApplying(false);
                      }
                    }}
                    className="w-full px-6 py-3 rounded-xl bg-stone-900 dark:bg-gray-100 text-white dark:text-gray-900 font-medium hover:bg-stone-800 dark:hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {groupApplying
                      ? 'Отправка...'
                      : selectedGroup.myRole !== 'LEADER'
                        ? 'Только лидер может подать заявку'
                        : `Подать заявку группой (${selectedGroup.memberCount} чел.)`}
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </PageContainer>
  );
};

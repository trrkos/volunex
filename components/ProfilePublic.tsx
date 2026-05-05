import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, ShieldCheck, Sparkles, Star, Trophy, ChevronRight, Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { getApiClient } from '../api';
import type { BadgeItem } from '../api';
import { ApplicationStatus, ModerationTargetType, ReviewTargetType, type Opportunity, type User, UserRole } from '../types';
import { ReportModal } from './ReportModal';
import { PageContainer } from './ui/Layouts';
import { Badge } from './ui/Badge';
import { Button } from './ui';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ДБ';
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

export const ProfilePublicPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { users, opportunities, reviews, applications, currentUser } = useAppStore();
  const [reportOpen, setReportOpen] = useState(false);
  const [profileBadges, setProfileBadges] = useState<BadgeItem[]>([]);
  const [fetchedProfile, setFetchedProfile] = useState<User | null>(null);
  const [fetchedInitiatives, setFetchedInitiatives] = useState<Opportunity[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const isHttpMode = getApiClient().mode === 'http';

  const storeProfile = useMemo(() => (isHttpMode ? null : users.find(u => u.id === id)), [isHttpMode, users, id]);
  const profile = fetchedProfile ?? storeProfile;

  useEffect(() => {
    if (!id || (!isHttpMode && storeProfile)) {
      setFetchedProfile(null);
      setProfileLoading(false);
      setProfileLoadFailed(false);
      return;
    }

    let active = true;
    setFetchedProfile(null);
    setFetchedInitiatives([]);
    setProfileLoading(true);
    setProfileLoadFailed(false);
    getApiClient()
      .getUser(id)
      .then((user) => {
        if (!active) return;
        setFetchedProfile(user);
        if (user.role === UserRole.ORGANIZER) {
          const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
          const params = new URLSearchParams({ organizerId: user.id, limit: '100' });
          fetch(`${baseUrl}/opportunities?${params.toString()}`, { credentials: 'include' })
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
            .then((page: { items?: Opportunity[] }) => {
              if (active) setFetchedInitiatives(page.items ?? []);
            })
            .catch(() => {
              if (active) setFetchedInitiatives([]);
            });
        }
      })
      .catch(() => {
        if (active) setProfileLoadFailed(true);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isHttpMode, storeProfile]);

  useEffect(() => {
    if (profile?.role === UserRole.VOLUNTEER && profile.id) {
      getApiClient().getUserBadges(profile.id).then(setProfileBadges).catch(() => setProfileBadges([]));
    } else {
      setProfileBadges([]);
    }
  }, [profile?.id, profile?.role]);

  const volunteerStats = useMemo(() => {
    if (!profile || profile.role !== UserRole.VOLUNTEER) return null;
    const volunteers = users.filter((u) => u.role === UserRole.VOLUNTEER);
    const sorted = [...volunteers].sort((a, b) => (b.impactHours ?? 0) - (a.impactHours ?? 0));
    const rank = sorted.findIndex((u) => u.id === profile.id) + 1;
    if (rank === 0) return null;
    const total = sorted.length;
    const missionsCount = applications.filter(
      (a) => a.volunteerId === profile.id && (a.status === ApplicationStatus.APPROVED || a.status === ApplicationStatus.COMPLETED)
    ).length;
    const topPercent = total > 0 ? Math.round((rank / total) * 100) : 0;
    return { rank, total, missionsCount, topPercent };
  }, [profile, users, applications]);

  const initiatives = useMemo(() => {
    if (!profile) return [];
    if (profile.role !== UserRole.ORGANIZER) return [];
    const owned = opportunities.filter(o => o.organizerId === profile.id);
    return owned.length > 0 ? owned : fetchedInitiatives;
  }, [fetchedInitiatives, opportunities, profile]);

  const orgOppIds = useMemo(() => new Set(initiatives.map((o) => o.id)), [initiatives]);

  const reviewItems = useMemo(() => {
    if (!profile || profile.role !== UserRole.ORGANIZER) return [];
    return reviews.filter(
      (r) => r.targetType === ReviewTargetType.OPPORTUNITY && orgOppIds.has(r.opportunityId),
    );
  }, [profile, reviews, orgOppIds]);

  const avgRating = useMemo(() => {
    if (!reviewItems.length) return 0;
    const sum = reviewItems.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / reviewItems.length) * 10) / 10;
  }, [reviewItems]);

  const orgIsVerified = useMemo(
    () => initiatives.some((o) => o.orgIsVerified),
    [initiatives],
  );

  useEffect(() => {
    setFetchedInitiatives([]);
  }, [profile?.id]);

  useEffect(() => {
    if (!profile || profile.role !== UserRole.ORGANIZER || initiatives.length > 0) return;
    let active = true;
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    const params = new URLSearchParams({ organizerId: profile.id, limit: '100' });
    fetch(`${baseUrl}/opportunities?${params.toString()}`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((page: { items?: Opportunity[] }) => {
        if (active) setFetchedInitiatives(page.items ?? []);
      })
      .catch(() => {
        if (active) setFetchedInitiatives([]);
      });
    return () => {
      active = false;
    };
  }, [initiatives.length, profile]);

  const primaryOrganization = useMemo(() => {
    if (!profile || profile.role !== UserRole.ORGANIZER) return null;
    return initiatives.find((o) => o.organization) ?? null;
  }, [initiatives, profile]);

  const profileDisplayName = profile?.role === UserRole.ORGANIZER && primaryOrganization
    ? primaryOrganization.organization
    : profile?.name ?? '';
  const displayReviewCount = primaryOrganization?.orgReviewCount ?? reviewItems.length;
  const displayRating = primaryOrganization?.orgAvgRating ?? avgRating;
  const displayRatingValue = displayRating ?? 0;
  const hasOrganizerReviews = profile?.role === UserRole.ORGANIZER && displayReviewCount > 0 && displayRating != null;
  const isOwnProfile = Boolean(currentUser && profile && currentUser.id === profile.id);
  const showPersonalRecommendations = Boolean(profile?.role === UserRole.VOLUNTEER && isOwnProfile);

  if (!profile && profileLoading) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
          <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
            <div className="h-7 w-56 rounded-full bg-stone-200 animate-pulse" />
            <div className="mt-4 h-4 w-80 max-w-full rounded-full bg-stone-100 animate-pulse" />
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!profile || profileLoadFailed) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
          <h1 className="mt-8 text-3xl font-serif text-stone-900">{t('profile.notFoundTitle')}</h1>
          <p className="mt-3 text-stone-600">{t('profile.notFoundDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="pb-20">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
        </div>

        <div className="bg-white rounded-[3rem] border border-stone-200 shadow-xl shadow-stone-200/20 overflow-hidden">
          <div className="h-48 bg-stone-100 border-b border-stone-100 relative">
            <div className="absolute inset-0 bg-stone-200/30" />
            <div className="absolute inset-0 bg-gradient-to-r from-stone-200/50 to-stone-100/50" />
          </div>

          <div className="px-10 pb-12">
            <div className="relative -mt-20 mb-10 flex flex-col md:flex-row items-center md:items-end gap-8">
              <div className="relative flex w-40 h-40 items-center justify-center rounded-[2rem] bg-stone-200 overflow-hidden shadow-xl text-4xl font-bold text-stone-600">
                <span>{getInitials(profileDisplayName)}</span>
                <img
                  src={profile.avatar}
                  alt={profileDisplayName}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div className="text-center md:text-left mb-2">
                <h1 className="text-4xl md:text-5xl font-serif font-bold text-stone-900 tracking-tight">{profileDisplayName}</h1>
                {profile.role === UserRole.ORGANIZER && primaryOrganization && (
                  <p className="mt-2 text-sm text-stone-500">
                    Публичный профиль организатора · {initiatives.length} инициатив
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 justify-center md:justify-start">
                  <span className="px-3 py-1.5 rounded-full bg-stone-100 text-stone-700 text-xs font-bold uppercase tracking-wider">
                    {profile.role === UserRole.ORGANIZER ? t('roles.organizer') : t('roles.volunteer')}
                  </span>
                  {profile.role === UserRole.ORGANIZER && orgIsVerified && (
                    <span className="px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center gap-1.5 border border-emerald-200">
                      <ShieldCheck size={14} />
                      {t('profile.verified', 'Проверено')}
                    </span>
                  )}
                  {profile.city && (
                    <span className="px-3 py-1.5 rounded-full bg-white border border-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-2">
                      <MapPin size={14} className="text-stone-400" />
                      {profile.city}
                    </span>
                  )}
                  {volunteerStats && volunteerStats.rank === 1 && (
                    <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1.5">
                      <Trophy size={14} className="text-amber-600" />
                      {t('profile.firstPlace')}
                    </span>
                  )}
                  {volunteerStats && volunteerStats.rank <= 3 && volunteerStats.rank > 1 && (
                    <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                      {t('profile.inTopThree')}
                    </span>
                  )}
                  {volunteerStats && volunteerStats.total > 4 && volunteerStats.topPercent <= 10 && volunteerStats.rank > 3 && (
                    <span className="px-3 py-1.5 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold">
                      {t('profile.topPercent', { percent: volunteerStats.topPercent })}
                    </span>
                  )}
                  <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                    <ShieldCheck size={14} />
                    {t('profile.trustBadge')}
                  </span>
                </div>
              </div>

              <div className="md:ml-auto mb-4 flex items-center gap-3">
                {currentUser && currentUser.id !== profile.id && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="text-sm font-medium text-stone-400 hover:text-stone-600 flex items-center gap-2 px-4 py-2 rounded-2xl border border-stone-200 hover:border-stone-300 transition-colors"
                  >
                    <Flag size={16} />
                    {t('reportModal.reportButton')}
                  </button>
                )}
                {showPersonalRecommendations && (
                  <Button
                    variant="secondary"
                    onClick={() => navigate('/recommendations')}
                    className="rounded-2xl"
                  >
                    <Sparkles size={18} />
                    {t('profile.seeRecommendations')}
                  </Button>
                )}
              </div>
              {reportOpen && (
                  <ReportModal
                    targetType={ModerationTargetType.USER}
                    targetId={profile.id}
                    targetLabel={profileDisplayName}
                    onClose={() => setReportOpen(false)}
                  />
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="lg:col-span-2 space-y-8">
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2">
                    {t('profile.about')}
                  </div>
                  <div className="text-stone-700 leading-relaxed bg-stone-50 border border-stone-100 rounded-2xl p-6">
                    {profile.bio ? profile.bio : <span className="text-stone-400 italic">{t('profile.aboutEmpty')}</span>}
                  </div>
                </div>

                {profile.role === UserRole.ORGANIZER && (
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
                      {t('profile.initiatives')}
                    </div>
                    <div className="space-y-3">
                      {initiatives.map((opp) => (
                        <button
                          key={opp.id}
                          type="button"
                          onClick={() => navigate(`/opportunities/${opp.id}`)}
                          className="w-full text-left bg-white border border-stone-200 rounded-2xl p-5 hover:shadow-md hover:border-stone-300 transition-all"
                        >
                          <div className="font-serif text-lg text-stone-900">{opp.title}</div>
                          <div className="mt-1 text-sm text-stone-500">{opp.location}</div>
                        </button>
                      ))}
                      {initiatives.length === 0 && (
                        <div className="text-sm text-stone-500 bg-stone-50 border border-stone-100 rounded-2xl p-6">
                          {t('profile.initiativesEmpty')}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-8">
                <div className="bg-white border border-stone-200 rounded-2xl p-6">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
                    {t('profile.skills')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {profile.skills?.length ? (
                      profile.skills.map((s) => (
                        <span key={s} className="px-3 py-2 bg-stone-100 text-stone-700 rounded-xl text-sm font-bold">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-stone-400 italic">{t('profile.skillsEmpty')}</span>
                    )}
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-6">
                  {profile.role === UserRole.ORGANIZER ? (
                    <>
                      <div className="text-xs font-bold uppercase tracking-widest text-amber-800/70 mb-2">
                        Инициативы
                      </div>
                      <div className="text-4xl font-serif text-amber-900 tabular-nums">
                        {initiatives.length}
                      </div>
                      <div className="text-sm text-amber-900/70 mt-1">активных и прошедших инициатив</div>
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-bold uppercase tracking-widest text-amber-800/70 mb-2">
                        {t('profile.impact')}
                      </div>
                      <div className="text-4xl font-serif text-amber-900 tabular-nums">
                        {profile.impactHours ?? 0}
                      </div>
                      <div className="text-sm text-amber-900/70 mt-1">{t('profile.hours')}</div>
                    </>
                  )}
                </div>

                {profile.role === UserRole.VOLUNTEER && (
                  <div className="bg-white border border-stone-200 rounded-2xl p-6">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
                      <Trophy size={14} className="text-amber-500" />
                      {t('profile.achievements', 'Достижения')} ({profileBadges.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {profileBadges.map((b) => (
                        <Badge key={b.id} badge={b} size="sm" />
                      ))}
                      {profileBadges.length === 0 && (
                        <span className="text-sm text-stone-400 italic">{t('profile.achievementsEmpty', 'Пока нет достижений')}</span>
                      )}
                    </div>
                    {currentUser?.id === profile.id && (
                      <Link
                        to="/achievements"
                        className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-stone-100 text-stone-700 text-sm font-medium hover:bg-stone-200 transition-colors"
                      >
                        {t('profile.viewAllAchievements', 'Посмотреть все')}
                        <ChevronRight size={16} />
                      </Link>
                    )}
                  </div>
                )}

                {profile.role === UserRole.VOLUNTEER && volunteerStats && (
                  <div className="bg-white border border-stone-200 rounded-2xl p-6">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500 mb-3">
                      <Trophy size={14} className="text-amber-500" />
                      {t('profile.volunteerStats')}
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-stone-600">{t('profile.placeInLeaderboard', { rank: volunteerStats.rank, total: volunteerStats.total })}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                        <span className="text-sm text-stone-600">{t('profile.missionsCompleted')}</span>
                        <span className="font-semibold text-stone-900 tabular-nums">{volunteerStats.missionsCount}</span>
                      </div>
                      {volunteerStats.total > 4 && (
                        <p className="text-xs text-stone-500 pt-1">
                          {t('profile.topPercent', { percent: volunteerStats.topPercent })}
                        </p>
                      )}
                    </div>
                    <Link
                      to="/app/leaderboard"
                      className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-stone-100 text-stone-700 text-sm font-medium hover:bg-stone-200 transition-colors"
                    >
                      {t('profile.seeLeaderboard')}
                      <ChevronRight size={16} />
                    </Link>
                  </div>
                )}

                {profile.role === UserRole.ORGANIZER && (
                  <div className="bg-white border border-stone-200 rounded-2xl p-6">
                    <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
                      Отзывы об организаторе
                    </div>
                    {hasOrganizerReviews ? (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="text-3xl font-serif text-stone-900 tabular-nums">{displayRatingValue.toFixed(1)}</div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((v) => (
                              <Star
                                key={v}
                                size={16}
                                className={v <= Math.round(displayRatingValue) ? 'text-amber-500 fill-amber-500' : 'text-stone-300'}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="mt-2 text-xs text-stone-500">
                          {t('profile.reviewsCount', { count: displayReviewCount })}
                        </div>
                        {reviewItems.length ? (
                          <div className="mt-4 space-y-3">
                            {reviewItems.slice(0, 3).map((r) => (
                              <div key={r.id} className="bg-stone-50 border border-stone-100 rounded-xl p-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-0.5">
                                    {[1, 2, 3, 4, 5].map((v) => (
                                      <Star
                                        key={v}
                                        size={12}
                                        className={v <= r.rating ? 'text-amber-500 fill-amber-500' : 'text-stone-300'}
                                      />
                                    ))}
                                  </div>
                                  <div className="text-[10px] text-stone-400 uppercase tracking-widest">
                                    {new Date(r.createdAt).toLocaleDateString('ru-RU')}
                                  </div>
                                </div>
                                {r.text && <div className="mt-2 text-xs text-stone-600">{r.text}</div>}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-4 text-sm text-stone-500">
                            Отзывы учтены в рейтинге организатора и связаны с завершёнными инициативами.
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-sm text-stone-500">{t('profile.reviewsEmpty')}</div>
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </PageContainer>
  );
};

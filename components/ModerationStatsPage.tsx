import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ArrowLeft, Clock, Flag, CheckCircle2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { useAppStore } from '../store';
import { ModerationReportStatus, ModerationTargetType, UserRole } from '../types';

function hoursAgo(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60);
}

export const ModerationStatsContent: React.FC = () => {
  const { t } = useTranslation();
  const { moderationReports, platformSettings } = useAppStore();
  const slaHours = platformSettings?.moderationSettings?.slaHours ?? 24;

  const stats = useMemo(() => {
    const open = moderationReports.filter((r) => r.status === ModerationReportStatus.OPEN);
    const review = moderationReports.filter((r) => r.status === ModerationReportStatus.IN_REVIEW);
    const resolved = moderationReports.filter((r) => r.status === ModerationReportStatus.RESOLVED);
    const rejected = moderationReports.filter((r) => r.status === ModerationReportStatus.REJECTED);
    const overdue = moderationReports.filter(
      (r) =>
        (r.status === ModerationReportStatus.OPEN || r.status === ModerationReportStatus.IN_REVIEW) &&
        hoursAgo(r.createdAt) >= slaHours
    );
    const byType = {
      user: moderationReports.filter((r) => r.targetType === ModerationTargetType.USER).length,
      opportunity: moderationReports.filter((r) => r.targetType === ModerationTargetType.OPPORTUNITY).length,
      message: moderationReports.filter((r) => r.targetType === ModerationTargetType.MESSAGE).length,
    };
    const last7d = moderationReports.filter((r) => hoursAgo(r.createdAt) <= 24 * 7);
    const resolved7d = last7d.filter((r) => r.status === ModerationReportStatus.RESOLVED || r.status === ModerationReportStatus.REJECTED);
    return {
      total: moderationReports.length,
      open: open.length,
      review: review.length,
      resolved: resolved.length,
      rejected: rejected.length,
      overdue: overdue.length,
      byType,
      processed7d: resolved7d.length,
      new7d: last7d.filter((r) => r.status === ModerationReportStatus.OPEN || r.status === ModerationReportStatus.IN_REVIEW).length,
    };
  }, [moderationReports, slaHours]);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
            <Flag size={14} />
            {t('pages.moderationStats.total')}
          </div>
          <div className="mt-3 text-3xl font-serif text-stone-900 tabular-nums">{stats.total}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
            <Clock size={14} />
            {t('pages.moderationStats.overdue')}
          </div>
          <div className="mt-3 text-3xl font-serif text-amber-700 tabular-nums">{stats.overdue}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
            <CheckCircle2 size={14} />
            {t('pages.moderationStats.resolved')}
          </div>
          <div className="mt-3 text-3xl font-serif text-emerald-700 tabular-nums">{stats.resolved}</div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
            <XCircle size={14} />
            {t('pages.moderationStats.rejected')}
          </div>
          <div className="mt-3 text-3xl font-serif text-stone-600 tabular-nums">{stats.rejected}</div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
            <BarChart3 size={14} />
            {t('pages.moderationStats.byType')}
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex justify-between text-sm text-stone-700">
              <span>{t('moderationFlow.filters.users')}</span>
              <span className="font-semibold tabular-nums">{stats.byType.user}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-700">
              <span>{t('moderationFlow.filters.opportunities')}</span>
              <span className="font-semibold tabular-nums">{stats.byType.opportunity}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-700">
              <span>{t('moderationFlow.filters.messages')}</span>
              <span className="font-semibold tabular-nums">{stats.byType.message}</span>
            </div>
          </div>
        </div>
        <div className="rounded-[2rem] border border-stone-200 p-5 bg-white">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            {t('pages.moderationStats.last7d')}
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm text-stone-700">
              <span>{t('pages.moderationStats.processed7d')}</span>
              <span className="font-semibold tabular-nums">{stats.processed7d}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-700">
              <span>{t('pages.moderationStats.new7d')}</span>
              <span className="font-semibold tabular-nums">{stats.new7d}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export const ModerationStatsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser } = useAppStore();

  if (!currentUser || ![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) {
    return (
      <PageContainer>
        <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
      </PageContainer>
    );
  }

  const backTo = currentUser.role === UserRole.ADMIN ? '/admin/moderation' : '/moderation';

  return (
    <PageContainer>
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        {t('common.back')}
      </Link>
      <div className="mb-10">
        <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
          {t('pages.moderationStats.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
          {t('pages.moderationStats.subtitle')}
        </p>
      </div>
      <ModerationStatsContent />
    </PageContainer>
  );
};

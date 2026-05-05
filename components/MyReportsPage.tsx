import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Flag, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { EmptyState } from './ui';
import { useAppStore } from '../store';
import { ModerationReportStatus, ModerationTargetType } from '../types';
import { cn } from '../utils/cn';

export const MyReportsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, moderationReports, listModerationReports } = useAppStore();

  useEffect(() => {
    if (currentUser) void listModerationReports();
  }, [currentUser, listModerationReports]);

  const myReports = useMemo(() => {
    if (!currentUser) return [];
    return moderationReports
      .filter((r) => r.reporterId === currentUser.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [currentUser, moderationReports]);

  if (!currentUser) return null;

  return (
    <PageContainer>
      <Link
        to="/app"
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        {t('common.back')}
      </Link>

      <div className="mb-10">
        <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
          {t('pages.myReports.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
          {t('pages.myReports.subtitle')}
        </p>
      </div>

      <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
        {myReports.length === 0 ? (
          <EmptyState
            icon={Flag}
            title={t('pages.myReports.emptyTitle')}
            description={t('pages.myReports.emptyDesc')}
            className="bg-stone-50/50"
          />
        ) : (
          <div className="space-y-3">
            {myReports.map((r) => (
              <div
                key={r.id}
                className="rounded-[1.5rem] border border-stone-200 p-5 hover:border-stone-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-lg text-stone-900 truncate">{r.targetLabel}</div>
                    <div className="mt-1 text-sm text-stone-600">{r.reason}</div>
                    <div className="mt-2 text-xs text-stone-400">
                      {t('moderationFlow.typeLabel', { type: r.targetType })} · {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest',
                      r.status === ModerationReportStatus.OPEN && 'border border-amber-200 bg-amber-50 text-amber-800',
                      r.status === ModerationReportStatus.IN_REVIEW && 'border border-blue-200 bg-blue-50 text-blue-800',
                      r.status === ModerationReportStatus.RESOLVED && 'border border-emerald-200 bg-emerald-50 text-emerald-800',
                      r.status === ModerationReportStatus.REJECTED && 'border border-stone-200 bg-stone-100 text-stone-700'
                    )}
                  >
                    {r.status === ModerationReportStatus.OPEN
                      ? t('moderationFlow.status.open')
                      : r.status === ModerationReportStatus.IN_REVIEW
                        ? t('moderationFlow.status.review')
                        : r.status === ModerationReportStatus.RESOLVED
                          ? t('moderationFlow.status.resolved')
                          : t('moderationFlow.status.rejected')}
                  </span>
                </div>
                {r.targetType === ModerationTargetType.USER && (
                  <Link
                    to={`/profile/${r.targetId}`}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"
                  >
                    {t('pages.myReports.viewTarget')} →
                  </Link>
                )}
                {r.targetType === ModerationTargetType.OPPORTUNITY && (
                  <Link
                    to={`/opportunities/${r.targetId}`}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"
                  >
                    {t('pages.myReports.viewTarget')} →
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

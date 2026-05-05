import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { History, ArrowLeft, CheckCircle2, XCircle, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { EmptyState } from './ui';
import { useAppStore } from '../store';
import { ModerationReportStatus, UserRole } from '../types';
import type { ModerationReportHistoryEntry } from '../types';
import { getUserDisplayName } from '../utils/userLabels';

type ActionWithReport = ModerationReportHistoryEntry & { report: { id: string; targetLabel: string; targetType: string; status: string } };

export const ModerationMyActionsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, moderationReports, users } = useAppStore();

  const myActions = useMemo(() => {
    if (!currentUser || ![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) return [];
    const flat: ActionWithReport[] = [];
    for (const r of moderationReports) {
      for (const h of r.history ?? []) {
        if (h.actorId === currentUser.id) {
          flat.push({
            ...h,
            report: { id: r.id, targetLabel: r.targetLabel, targetType: r.targetType, status: r.status },
          });
        }
      }
    }
    return flat.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [currentUser, moderationReports]);

  if (!currentUser) return null;
  if (![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) return null;

  const actionIcon = (action: string) => {
    if (action === ModerationReportStatus.RESOLVED) return CheckCircle2;
    if (action === ModerationReportStatus.REJECTED) return XCircle;
    if (action === 'ASSIGNED') return UserPlus;
    return History;
  };

  const actionLabel = (action: string) => {
    if (action === ModerationReportStatus.RESOLVED) return t('moderationFlow.status.resolved');
    if (action === ModerationReportStatus.REJECTED) return t('moderationFlow.status.rejected');
    if (action === 'ASSIGNED') return t('pages.moderationMyActions.actionAssigned');
    if (action === ModerationReportStatus.IN_REVIEW) return t('moderationFlow.status.review');
    if (action === ModerationReportStatus.OPEN) return t('moderationFlow.status.open');
    return action;
  };

  const actionNote = (action: ActionWithReport) => {
    if (action.action !== 'ASSIGNED') return action.note;
    if (!action.note) return t('messages.assignment.unassigned');
    const assignee = users.find((u) => u.id === action.note) ?? (currentUser?.id === action.note ? currentUser : null);
    return assignee ? getUserDisplayName(assignee) : action.note;
  };

  return (
    <PageContainer>
      <Link
        to="/moderation"
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        {t('common.back')}
      </Link>

      <div className="mb-10">
        <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
          {t('pages.moderationMyActions.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
          {t('pages.moderationMyActions.subtitle')}
        </p>
      </div>

      <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
        {myActions.length === 0 ? (
          <EmptyState
            icon={History}
            title={t('pages.moderationMyActions.emptyTitle')}
            description={t('pages.moderationMyActions.emptyDesc')}
            className="bg-stone-50/50"
          />
        ) : (
          <div className="space-y-3">
            {myActions.map((a) => {
              const Icon = actionIcon(a.action);
              return (
                <Link
                  key={a.id}
                  to="/moderation"
                  className="block rounded-[1.5rem] border border-stone-200 p-5 hover:border-stone-300 hover:bg-stone-50/50 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center shrink-0">
                      <Icon size={18} className="text-stone-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif text-lg text-stone-900 truncate">{a.report.targetLabel}</div>
                      <div className="mt-1 text-sm text-stone-600">
                        {actionLabel(a.action)}
                        {actionNote(a) && <span className="text-stone-500"> · {actionNote(a)}</span>}
                      </div>
                      <div className="mt-2 text-xs text-stone-400">
                        {new Date(a.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

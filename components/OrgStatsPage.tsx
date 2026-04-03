import React, { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { Button } from './ui';
import { useAppStore } from '../store';
import {
  getApiClient,
  fetchOrganizerFunnel,
  fetchOrganizerStats,
  type OrganizerFunnelOpportunity,
} from '../api';

type OpportunityStat = {
  id: string;
  title: string;
  totalApplications: number;
  byStatus: { pending: number; approved: number; rejected: number };
  fillRate: number | null;
};

export const OrgStatsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, opportunities, applications, reviews } = useAppStore();
  const [stats, setStats] = useState<{ opportunities: OpportunityStat[] } | null>(null);
  const [funnel, setFunnel] = useState<OrganizerFunnelOpportunity[]>([]);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const api = getApiClient();
    if (api.mode === 'http') {
      Promise.all([fetchOrganizerStats(), fetchOrganizerFunnel()])
        .then(([statsData, funnelData]) => {
          if (!cancelled) setStats(statsData);
          if (!cancelled) setFunnel(funnelData.opportunities);
        })
        .catch((e) => {
          if (!cancelled) setError(e?.message ?? 'Failed to load');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      if (!currentUser) {
        setLoading(false);
        return;
      }
      const myOpps = opportunities.filter((o) => o.organizerId === currentUser.id);
      const opportunitiesWithStats: OpportunityStat[] = myOpps.map((opp) => {
        const oppApps = applications.filter((a) => a.opportunityId === opp.id);
        const pending = oppApps.filter((a) => a.status === 'PENDING').length;
        const approved = oppApps.filter((a) => a.status === 'APPROVED' || a.status === 'COMPLETED').length;
        const rejected = oppApps.filter((a) => a.status === 'REJECTED').length;
        const capacity = opp.spotsTotal ?? 0;
        const fillRate = capacity > 0 ? Math.round((approved / capacity) * 100) : null;
        return {
          id: opp.id,
          title: opp.title,
          totalApplications: oppApps.length,
          byStatus: { pending, approved, rejected },
          fillRate,
        };
      });
      const localFunnel: OrganizerFunnelOpportunity[] = myOpps.map((opp) => {
        const oppApps = applications.filter((a) => a.opportunityId === opp.id);
        const accepted = oppApps.filter((a) => a.status === 'APPROVED' || a.status === 'COMPLETED').length;
        const attended = oppApps.filter((a) => a.status === 'COMPLETED').length;
        const completedVolunteerIds = new Set(
          oppApps.filter((a) => a.status === 'COMPLETED').map((a) => a.volunteerId),
        );
        const reviewed = reviews.filter(
          (r) => r.opportunityId === opp.id && completedVolunteerIds.has(r.authorId),
        ).length;
        const applicationsCount = oppApps.length;
        return {
          opportunityId: opp.id,
          title: opp.title,
          funnel: {
            views: 0,
            applications: applicationsCount,
            accepted,
            attended,
            reviewed,
          },
          conversionRates: {
            viewToApply: 0,
            applyToAccept: applicationsCount > 0 ? Math.round((accepted / applicationsCount) * 1000) / 10 : 0,
            acceptToAttend: accepted > 0 ? Math.round((attended / accepted) * 1000) / 10 : 0,
            attendToReview: attended > 0 ? Math.round((reviewed / attended) * 1000) / 10 : 0,
          },
          avgTimeToApprove: 0,
          dropOffStage: 'View → Apply stage',
        };
      });
      setStats({ opportunities: opportunitiesWithStats });
      setFunnel(localFunnel);
      setLoading(false);
    }
    return () => { cancelled = true; };
  }, [currentUser, opportunities, applications, reviews]);

  const selectedFunnel = useMemo(() => {
    if (funnel.length === 0) return null;
    if (selectedOpportunityId !== 'all') {
      return funnel.find((item) => item.opportunityId === selectedOpportunityId) ?? null;
    }

    const totals = funnel.reduce(
      (acc, item) => {
        acc.views += item.funnel.views;
        acc.applications += item.funnel.applications;
        acc.accepted += item.funnel.accepted;
        acc.attended += item.funnel.attended;
        acc.reviewed += item.funnel.reviewed;
        acc.weightedTime += item.avgTimeToApprove * item.funnel.accepted;
        acc.acceptedTotal += item.funnel.accepted;
        return acc;
      },
      {
        views: 0,
        applications: 0,
        accepted: 0,
        attended: 0,
        reviewed: 0,
        weightedTime: 0,
        acceptedTotal: 0,
      },
    );

    const viewToApply = totals.views > 0 ? Math.round((totals.applications / totals.views) * 1000) / 10 : 0;
    const applyToAccept = totals.applications > 0 ? Math.round((totals.accepted / totals.applications) * 1000) / 10 : 0;
    const acceptToAttend = totals.accepted > 0 ? Math.round((totals.attended / totals.accepted) * 1000) / 10 : 0;
    const attendToReview = totals.attended > 0 ? Math.round((totals.reviewed / totals.attended) * 1000) / 10 : 0;
    const dropCandidates = [
      { stage: 'View → Apply stage', value: Math.max(totals.views - totals.applications, 0) },
      { stage: 'Apply → Accept stage', value: Math.max(totals.applications - totals.accepted, 0) },
      { stage: 'Accept → Attend stage', value: Math.max(totals.accepted - totals.attended, 0) },
      { stage: 'Attend → Review stage', value: Math.max(totals.attended - totals.reviewed, 0) },
    ];
    const dropOffStage = dropCandidates.reduce((max, current) => (current.value > max.value ? current : max)).stage;

    return {
      opportunityId: 'all',
      title: 'All opportunities',
      funnel: {
        views: totals.views,
        applications: totals.applications,
        accepted: totals.accepted,
        attended: totals.attended,
        reviewed: totals.reviewed,
      },
      conversionRates: { viewToApply, applyToAccept, acceptToAttend, attendToReview },
      avgTimeToApprove:
        totals.acceptedTotal > 0 ? Math.round((totals.weightedTime / totals.acceptedTotal) * 10) / 10 : 0,
      dropOffStage,
    } satisfies OrganizerFunnelOpportunity;
  }, [funnel, selectedOpportunityId]);

  const funnelRows = useMemo(() => {
    if (!selectedFunnel) return [];
    return [
      {
        key: 'views',
        label: '👁️ Views',
        count: selectedFunnel.funnel.views,
        percentText: '',
        colorClass: 'bg-emerald-300',
      },
      {
        key: 'applications',
        label: '📋 Applications',
        count: selectedFunnel.funnel.applications,
        percentText: `${selectedFunnel.conversionRates.viewToApply.toFixed(1)}% of views`,
        colorClass: 'bg-emerald-400',
      },
      {
        key: 'accepted',
        label: '✅ Accepted',
        count: selectedFunnel.funnel.accepted,
        percentText: `${selectedFunnel.conversionRates.applyToAccept.toFixed(1)}% of applications`,
        colorClass: 'bg-emerald-500',
      },
      {
        key: 'attended',
        label: '🎯 Attended',
        count: selectedFunnel.funnel.attended,
        percentText: `${selectedFunnel.conversionRates.acceptToAttend.toFixed(1)}% of accepted`,
        colorClass: 'bg-emerald-600',
      },
      {
        key: 'reviewed',
        label: '⭐ Reviewed',
        count: selectedFunnel.funnel.reviewed,
        percentText: `${selectedFunnel.conversionRates.attendToReview.toFixed(1)}% of attended`,
        colorClass: 'bg-emerald-700',
      },
    ];
  }, [selectedFunnel]);

  const maxFunnelValue = Math.max(...funnelRows.map((row) => row.count), 1);

  const handleExportCsv = () => {
    if (!stats) return;
    const headers = ['title', 'total', 'pending', 'approved', 'rejected', 'fillRate'];
    const rows = stats.opportunities.map((o) =>
      [o.title, o.totalApplications, o.byStatus.pending, o.byStatus.approved, o.byStatus.rejected, o.fillRate ?? ''].join(','),
    );
    const csv = [headers.join(','), ...rows].map((r) => r.replace(/"/g, '""')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `organizer-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!currentUser) return <Navigate to="/login" replace />;

  return (
    <PageContainer>
      <div className="mb-8">
        <h1 className="text-3xl font-serif text-stone-900">{t('orgStats.title', 'Статистика')}</h1>
        <p className="mt-1 text-stone-500">{t('orgStats.subtitle', 'Заявки по инициативам')}</p>
      </div>

      {loading && <p className="text-stone-500">{t('common.loading', 'Загрузка…')}</p>}
      {error && <p className="text-rose-600">{error}</p>}

      {!loading && !error && stats && (
        <>
          <div className="mb-6 flex justify-end">
            <Button variant="secondary" onClick={handleExportCsv} className="gap-2">
              <Download size={18} />
              {t('orgStats.exportCsv', 'Export CSV')}
            </Button>
          </div>

          {stats.opportunities.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-stone-50/50 p-12 text-center">
              <p className="text-stone-600">{t('orgStats.empty', 'Нет опубликованных инициатив')}</p>
            </div>
          ) : (
            <>
              <div className="mb-8 h-80 rounded-2xl border border-stone-200 bg-white p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.opportunities.map((o) => ({
                      name: o.title.length > 20 ? o.title.slice(0, 20) + '…' : o.title,
                      fullTitle: o.title,
                      pending: o.byStatus.pending,
                      approved: o.byStatus.approved,
                      rejected: o.byStatus.rejected,
                    }))}
                    margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                    <XAxis dataKey="name" angle={-35} textAnchor="end" height={80} tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(value: number) => [value, '']}
                      labelFormatter={(_, payload) => payload[0]?.payload?.fullTitle ?? ''}
                    />
                    <Legend />
                    <Bar dataKey="pending" name={t('opportunities.status.pending', 'На рассмотрении')} fill="#f59e0b" stackId="a" />
                    <Bar dataKey="approved" name={t('opportunities.status.approved', 'Одобрено')} fill="#10b981" stackId="a" />
                    <Bar dataKey="rejected" name={t('opportunities.status.rejected', 'Отклонено')} fill="#ef4444" stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80">
                      <th className="px-4 py-3 font-semibold text-stone-700">{t('orgStats.tableTitle', 'Инициатива')}</th>
                      <th className="px-4 py-3 font-semibold text-stone-700 tabular-nums">{t('orgStats.tableTotal', 'Всего')}</th>
                      <th className="px-4 py-3 font-semibold text-stone-700 tabular-nums">{t('opportunities.status.pending', 'На рассмотрении')}</th>
                      <th className="px-4 py-3 font-semibold text-stone-700 tabular-nums">{t('opportunities.status.approved', 'Одобрено')}</th>
                      <th className="px-4 py-3 font-semibold text-stone-700 tabular-nums">{t('opportunities.status.rejected', 'Отклонено')}</th>
                      <th className="px-4 py-3 font-semibold text-stone-700 tabular-nums">{t('orgStats.fillRate', 'Заполняемость %')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.opportunities.map((o) => (
                      <tr key={o.id} className="border-b border-stone-100 hover:bg-stone-50/50">
                        <td className="px-4 py-3 text-stone-900">{o.title}</td>
                        <td className="px-4 py-3 tabular-nums text-stone-600">{o.totalApplications}</td>
                        <td className="px-4 py-3 tabular-nums text-amber-700">{o.byStatus.pending}</td>
                        <td className="px-4 py-3 tabular-nums text-emerald-700">{o.byStatus.approved}</td>
                        <td className="px-4 py-3 tabular-nums text-rose-600">{o.byStatus.rejected}</td>
                        <td className="px-4 py-3 tabular-nums text-stone-600">{o.fillRate != null ? `${o.fillRate}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-stone-900">
                      {t('orgStats.funnelTitle', 'Funnel')}
                    </h2>
                    <p className="text-sm text-stone-500">
                      {t('orgStats.funnelSubtitle', 'Путь от просмотра инициативы до отзыва')}
                    </p>
                  </div>
                  <label className="text-sm text-stone-600">
                    <span className="mb-1 block">{t('orgStats.funnelSelector', 'Инициатива')}</span>
                    <select
                      value={selectedOpportunityId}
                      onChange={(e) => setSelectedOpportunityId(e.target.value)}
                      className="w-64 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-700 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="all">{t('orgStats.allOpportunities', 'All opportunities')}</option>
                      {funnel.map((item) => (
                        <option key={item.opportunityId} value={item.opportunityId}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {selectedFunnel ? (
                  <>
                    <div className="space-y-3">
                      {funnelRows.map((row) => {
                        const widthPercent = Math.max((row.count / maxFunnelValue) * 100, row.count > 0 ? 8 : 0);
                        return (
                          <div key={row.key} className="rounded-xl border border-stone-200 p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="font-medium text-stone-800">{row.label}</span>
                              <span className="tabular-nums text-stone-700">
                                {row.count.toLocaleString('ru-RU')}
                                {row.percentText ? ` (${row.percentText})` : ''}
                              </span>
                            </div>
                            <div className="h-3 rounded-full bg-emerald-100">
                              <div
                                className={`h-3 rounded-full ${row.colorClass} transition-all`}
                                style={{ width: `${widthPercent}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-medium text-stone-900">
                        {t('orgStats.dropOffTitle', 'Most drop-off happens at')}: {selectedFunnel.dropOffStage}
                      </p>
                      <p className="mt-1 text-sm text-stone-600">
                        {selectedFunnel.dropOffStage === 'View → Apply stage'
                          ? t('orgStats.dropOffTipViewApply', 'Tip: Add more photos and clearer description')
                          : selectedFunnel.dropOffStage === 'Apply → Accept stage'
                            ? t('orgStats.dropOffTipApplyAccept', 'Tip: Speed up first response and simplify screening')
                            : selectedFunnel.dropOffStage === 'Accept → Attend stage'
                              ? t('orgStats.dropOffTipAcceptAttend', 'Tip: Send reminders and logistics details earlier')
                              : t('orgStats.dropOffTipAttendReview', 'Tip: Ask for feedback right after event completion')}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-stone-500">
                    {t('orgStats.funnelEmpty', 'Нет данных по воронке')}
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </PageContainer>
  );
};

import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { Button } from './ui';
import { useAppStore } from '../store';
import { getApiClient, fetchOrganizerStats } from '../api';

type OpportunityStat = {
  id: string;
  title: string;
  totalApplications: number;
  byStatus: { pending: number; approved: number; rejected: number };
  fillRate: number | null;
};

export const OrgStatsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, opportunities, applications } = useAppStore();
  const [stats, setStats] = useState<{ opportunities: OpportunityStat[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const api = getApiClient();
    if (api.mode === 'http') {
      fetchOrganizerStats()
        .then((data) => {
          if (!cancelled) setStats(data);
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
      setStats({ opportunities: opportunitiesWithStats });
      setLoading(false);
    }
    return () => { cancelled = true; };
  }, [currentUser, opportunities, applications]);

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
            </>
          )}
        </>
      )}
    </PageContainer>
  );
};

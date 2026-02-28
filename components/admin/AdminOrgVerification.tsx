import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store';
import { OrgVerificationStatus, UserRole } from '../../types';
import { Button, PillTabs, TextField, toast } from '../ui';
import { getApiErrorMessage } from '../../utils/apiError';

type TabId = 'in_review' | 'approved' | 'rejected' | 'all';

export const AdminOrgVerificationPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, users, orgVerifications, setOrgVerificationStatus } = useAppStore();
  const [tab, setTab] = useState<TabId>('in_review');
  const [selectedId, setSelectedId] = useState<string | null>(orgVerifications[0]?.id ?? null);
  const [note, setNote] = useState('');

  const tabs = useMemo(
    () => [
      { id: 'in_review', label: t('admin.orgVerification.tabs.inReview') },
      { id: 'approved', label: t('admin.orgVerification.tabs.approved') },
      { id: 'rejected', label: t('admin.orgVerification.tabs.rejected') },
      { id: 'all', label: t('admin.orgVerification.tabs.all') },
    ],
    [t]
  );

  const rows = useMemo(() => {
    const sorted = [...orgVerifications].sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
    return sorted.filter((r) => {
      if (tab === 'all') return true;
      if (tab === 'in_review') return r.status === OrgVerificationStatus.IN_REVIEW;
      if (tab === 'approved') return r.status === OrgVerificationStatus.APPROVED;
      return r.status === OrgVerificationStatus.REJECTED;
    });
  }, [orgVerifications, tab]);

  const selected = useMemo(() => rows.find((r) => r.id === selectedId) ?? null, [rows, selectedId]);
  const orgUser = useMemo(() => (selected ? users.find((u) => u.id === selected.orgUserId) ?? null : null), [selected, users]);

  if (!currentUser) return null;
  if (currentUser.role !== UserRole.ADMIN) {
    return (
      <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
        <div className="text-2xl font-serif text-stone-900">{t('common.accessDenied')}</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-2xl font-serif text-stone-900">{t('admin.orgVerification.title')}</div>
          <div className="mt-2 text-stone-600">{t('admin.orgVerification.subtitle')}</div>
        </div>
        <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
          {t('admin.orgVerification.count', { count: rows.length })}
        </div>
      </div>

      <div className="mt-5">
        <PillTabs tabs={tabs} value={tab} onChange={(id) => setTab(id as TabId)} layoutId="adminOrgVerTabs" />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {rows.map((r) => {
            const active = r.id === selectedId;
            const label =
              r.status === OrgVerificationStatus.APPROVED
                ? t('orgVerificationFlow.status.approved')
                : r.status === OrgVerificationStatus.REJECTED
                  ? t('orgVerificationFlow.status.rejected')
                  : t('orgVerificationFlow.status.inReview');
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedId(r.id);
                  setNote(r.reviewerNote ?? '');
                }}
                className={`w-full text-left border rounded-[1.5rem] p-5 transition-all ${
                  active ? 'border-stone-900 shadow-md' : 'border-stone-200 hover:border-stone-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-lg text-stone-900 truncate">{r.orgName}</div>
                    <div className="mt-1 text-sm text-stone-500 truncate">{r.contactEmail}</div>
                    <div className="mt-2 text-[10px] font-mono text-stone-400 truncate">{r.id}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500">{label}</div>
                    <div className="mt-2 text-[10px] text-stone-400 tabular-nums">{new Date(r.updatedAt).toLocaleString()}</div>
                  </div>
                </div>
              </button>
            );
          })}

          {rows.length === 0 && (
            <div className="text-center py-16 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 text-stone-500">
              {t('admin.orgVerification.empty')}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {!selected ? (
            <div className="h-full border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 flex items-center justify-center text-stone-500 p-10 text-center">
              {t('admin.orgVerification.selectHint')}
            </div>
          ) : (
            <div className="border border-stone-200 rounded-[2rem] p-6">
              <div className="flex items-center gap-3 text-stone-700">
                <ShieldCheck size={18} />
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('admin.orgVerification.details')}</div>
              </div>

              <div className="mt-4">
                <div className="font-serif text-2xl text-stone-900">{selected.orgName}</div>
                <div className="mt-2 text-sm text-stone-600">
                  {t('admin.orgVerification.orgUser')}: {orgUser?.name ?? selected.orgUserId}
                </div>
                <div className="mt-1 text-sm text-stone-600">
                  {t('admin.orgVerification.contact')}: {selected.contactName} · {selected.contactEmail}
                </div>
                {selected.website && <div className="mt-1 text-sm text-stone-600">{t('admin.orgVerification.website')}: {selected.website}</div>}
                {selected.inn && <div className="mt-1 text-sm text-stone-600">{t('admin.orgVerification.inn')}: {selected.inn}</div>}
              </div>

              <div className="mt-6">
                <TextField
                  label={t('admin.orgVerification.reviewerNote')}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    const res = await setOrgVerificationStatus(selected.id, OrgVerificationStatus.IN_REVIEW, note.trim() || undefined);
                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                    else toast.success(t('admin.orgVerification.toast.updated'));
                  }}
                >
                  {t('admin.orgVerification.actions.inReview')}
                </Button>
                <Button
                  onClick={async () => {
                    const res = await setOrgVerificationStatus(selected.id, OrgVerificationStatus.APPROVED, note.trim() || undefined);
                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                    else toast.success(t('admin.orgVerification.toast.updated'));
                  }}
                >
                  {t('admin.orgVerification.actions.approve')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    const res = await setOrgVerificationStatus(selected.id, OrgVerificationStatus.REJECTED, note.trim() || undefined);
                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                    else toast.success(t('admin.orgVerification.toast.updated'));
                  }}
                >
                  {t('admin.orgVerification.actions.reject')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


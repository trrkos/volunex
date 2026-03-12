import React, { useMemo, useState } from 'react';
import { AlertTriangle, FileText, Paperclip, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { Attachment, OrgVerificationStatus, UserRole } from '../types';
import { DEFAULT_FILE_CONSTRAINTS, formatBytes, validateFiles } from '../utils/files';
import { getApiErrorMessage } from '../utils/apiError';
import { PageContainer } from './ui/Layouts';
import { Button, TextField, toast } from './ui';

export const OrgVerificationPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, orgVerifications, submitOrgVerification } = useAppStore();

  const latest = useMemo(() => {
    if (!currentUser) return null;
    return orgVerifications
      .filter((r) => r.orgUserId === currentUser.id)
      .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1))[0] ?? null;
  }, [currentUser, orgVerifications]);

  type PendingAttachment = Attachment & { status: 'uploading' | 'ready' | 'failed'; progress: number; error?: string; file?: File };
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [orgName, setOrgName] = useState(latest?.orgName ?? currentUser?.name ?? '');
  const [website, setWebsite] = useState(latest?.website ?? '');
  const [inn, setInn] = useState(latest?.inn ?? '');
  const [contactName, setContactName] = useState(latest?.contactName ?? currentUser?.name ?? '');
  const [contactEmail, setContactEmail] = useState(latest?.contactEmail ?? currentUser?.email ?? '');
  const [contactPhone, setContactPhone] = useState(latest?.contactPhone ?? '');

  if (!currentUser) return null;
  if (![UserRole.ORGANIZER, UserRole.ADMIN].includes(currentUser.role)) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
          <p className="mt-3 text-stone-600">{t('orgVerificationFlow.accessDeniedDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  const status = latest?.status ?? OrgVerificationStatus.NOT_SUBMITTED;
  const statusLabel =
    status === OrgVerificationStatus.NOT_SUBMITTED
      ? t('orgVerificationFlow.status.notSubmitted')
      : status === OrgVerificationStatus.IN_REVIEW
      ? t('orgVerificationFlow.status.inReview')
      : status === OrgVerificationStatus.APPROVED
      ? t('orgVerificationFlow.status.approved')
      : t('orgVerificationFlow.status.rejected');

  const canSubmit = status === OrgVerificationStatus.NOT_SUBMITTED || status === OrgVerificationStatus.REJECTED;
  const hasUploading = attachments.some((a) => a.status === 'uploading');
  const hasFailed = attachments.some((a) => a.status === 'failed');

  return (
    <PageContainer>
      <div className="mb-10">
        <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
          {t('pages.orgVerification.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
          {t('pages.orgVerification.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-[2rem] border border-stone-200 p-10 shadow-sm">
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-center gap-3 text-stone-700">
              <ShieldCheck size={18} />
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
                  {t('orgVerificationFlow.kicker')}
                </div>
                <div className="mt-2 text-2xl font-serif text-stone-900">
                  {t('orgVerificationFlow.title')}
                </div>
              </div>
            </div>
            <div className={`px-4 py-2 rounded-full text-xs font-bold border ${
              status === OrgVerificationStatus.APPROVED
                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                : status === OrgVerificationStatus.IN_REVIEW
                ? 'bg-amber-50 text-amber-800 border-amber-100'
                : status === OrgVerificationStatus.REJECTED
                ? 'bg-red-50 text-red-700 border-red-100'
                : 'bg-stone-50 text-stone-700 border-stone-200'
            }`}>
              {statusLabel}
            </div>
          </div>

          {latest?.reviewerNote && (
            <div className="mt-6 bg-stone-50 border border-stone-200 rounded-2xl p-5 text-sm text-stone-700">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2">
                {t('orgVerificationFlow.reviewerNote')}
              </div>
              {latest.reviewerNote}
            </div>
          )}

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <TextField
              label={t('orgVerificationFlow.form.orgName')}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              disabled={!canSubmit}
            />
            <TextField
              label={t('orgVerificationFlow.form.inn')}
              value={inn}
              onChange={(e) => setInn(e.target.value)}
              disabled={!canSubmit}
            />
            <TextField
              label={t('orgVerificationFlow.form.website')}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              disabled={!canSubmit}
            />
            <TextField
              label={t('orgVerificationFlow.form.contactName')}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              disabled={!canSubmit}
            />
            <TextField
              label={t('orgVerificationFlow.form.contactEmail')}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              disabled={!canSubmit}
            />
            <TextField
              label={t('orgVerificationFlow.form.contactPhone')}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              disabled={!canSubmit}
            />
          </div>

          <div className="mt-4">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 ml-1">
              {t('orgVerificationFlow.form.documents')}
            </div>
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <input
                  id="org_docs"
                  type="file"
                  className="hidden"
                  multiple
                  disabled={!canSubmit}
                  onChange={(e) => {
                    const files = e.target.files ? (Array.from(e.target.files) as File[]) : [];
                    if (!files.length) return;
                    const { accepted, rejected, constraints } = validateFiles(files, {
                      existingCount: attachments.length,
                      constraints: DEFAULT_FILE_CONSTRAINTS,
                    });
                    for (const r of rejected) {
                      const msg =
                        r.reason === 'too_many'
                          ? t('files.tooMany', { max: constraints.maxFiles })
                          : r.reason === 'too_large'
                          ? t('files.tooLarge', { name: r.file.name, max: formatBytes(constraints.maxSizeBytes) })
                          : t('files.typeNotAllowed', { name: r.file.name });
                      toast.error(msg);
                    }
                    const mapped: PendingAttachment[] = accepted.map((f) => ({
                      id: `att_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                      kind: f.type.startsWith('image/') ? 'image' : 'file',
                      name: f.name,
                      mimeType: f.type || 'application/octet-stream',
                      size: f.size,
                      file: f,
                      ...(() => {
                        try {
                          return { url: URL.createObjectURL(f), status: 'uploading' as const, progress: 0 };
                        } catch (err) {
                          return { url: '', status: 'failed' as const, progress: 0, error: String(err) };
                        }
                      })(),
                    }));
                    setAttachments((prev) => [...prev, ...mapped]);
                    mapped.filter((m) => m.status === 'uploading').forEach((m) => {
                      const totalMs = 900;
                      const start = Date.now();
                      const timer = window.setInterval(() => {
                        const p = Math.min(100, Math.round(((Date.now() - start) / totalMs) * 100));
                        setAttachments((prev) => prev.map((x) => (x.id === m.id ? { ...x, progress: p } : x)));
                        if (p >= 100) {
                          window.clearInterval(timer);
                          setAttachments((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'ready', progress: 100 } : x)));
                        }
                      }, 80);
                    });
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="secondary"
                  onClick={() => document.getElementById('org_docs')?.click()}
                  disabled={!canSubmit}
                  className="rounded-2xl"
                >
                  <Paperclip size={18} />
                  {t('orgVerificationFlow.form.addDocs')}
                </Button>
                <div className="text-xs text-stone-500">{t('orgVerificationFlow.form.docsHint')}</div>
              </div>

              {attachments.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {attachments.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-stone-200 text-stone-700">
                      <FileText size={16} className="text-stone-400" />
                      <span className="text-xs font-semibold max-w-[260px] truncate">{a.name}</span>
                      <span className="text-[10px] text-stone-400 tabular-nums">
                        {a.status === 'uploading' ? `${a.progress}%` : a.status === 'ready' ? 'OK' : t('files.failedShort')}
                      </span>
                      <button
                        type="button"
                        className="p-1 rounded-full hover:bg-stone-50 text-stone-400 hover:text-stone-900"
                        aria-label={t('apply.removeAttachment')}
                        onClick={() => {
                          try { URL.revokeObjectURL(a.url); } catch {}
                          setAttachments((prev) => prev.filter((x) => x.id !== a.id));
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <Button
              onClick={async () => {
                if (!canSubmit) return;
                if (!orgName.trim() || !contactEmail.trim() || !contactName.trim()) {
                  toast.error(t('orgVerificationFlow.errors.required'));
                  return;
                }
                if (hasUploading) {
                  toast.error(t('files.uploadInProgress'));
                  return;
                }
                if (hasFailed) {
                  toast.error(t('files.uploadFailed'));
                  return;
                }
                const res = await submitOrgVerification({
                  orgUserId: currentUser.id,
                  orgName: orgName.trim(),
                  website: website.trim() || undefined,
                  inn: inn.trim() || undefined,
                  contactName: contactName.trim(),
                  contactEmail: contactEmail.trim(),
                  contactPhone: contactPhone.trim() || undefined,
                  attachments: attachments.filter(a => a.status === 'ready').map(({ status: _s, progress: _p, error: _e, file: _f, ...rest }) => rest),
                });
                if ('error' in res) {
                  toast.error(
                    getApiErrorMessage(t, res.error, {
                      VALIDATION: 'orgVerificationFlow.errors.required',
                      UNKNOWN: 'orgVerificationFlow.errors.unknown',
                    })
                  );
                  return;
                }
                toast.success(t('orgVerificationFlow.submitted'));
              }}
              disabled={!canSubmit}
            >
              <ShieldCheck size={18} />
              {t('orgVerificationFlow.submit')}
            </Button>
            {status === OrgVerificationStatus.IN_REVIEW && (
              <div className="text-sm text-stone-500">{t('orgVerificationFlow.inReviewHint')}</div>
            )}
          </div>
        </div>

        <div className="bg-amber-50 rounded-[2rem] border border-amber-200 p-8">
          <div className="flex items-start gap-3 text-amber-900">
            <AlertTriangle size={18} className="mt-1 shrink-0" />
            <div>
              <div className="text-sm font-bold uppercase tracking-widest opacity-80">
                {t('pages.orgVerification.noteTitle')}
              </div>
              <p className="mt-3 text-amber-900/80 text-sm leading-relaxed">
                {t('pages.orgVerification.noteDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};


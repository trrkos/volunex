import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Paperclip, Send, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { Attachment } from '../types';
import { DEFAULT_FILE_CONSTRAINTS, formatBytes, validateFiles } from '../utils/files';
import { getApiErrorMessage } from '../utils/apiError';
import { PageContainer } from './ui/Layouts';
import { Button, TextAreaField, TextField, toast } from './ui';

export const ApplyPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { opportunities, currentUser, applications, applyToOpportunityWithForm } = useAppStore();

  const opportunity = useMemo(() => opportunities.find((o) => o.id === id), [opportunities, id]);
  const myApplied = useMemo(() => {
    if (!currentUser || !opportunity) return false;
    return applications.some((a) => a.opportunityId === opportunity.id && a.volunteerId === currentUser.id);
  }, [applications, currentUser, opportunity]);

  const [phone, setPhone] = useState(() => currentUser?.phone ?? '');
  const [telegram, setTelegram] = useState(() => currentUser?.telegram ?? '');
  const [availability, setAvailability] = useState('');
  const [motivation, setMotivation] = useState('');
  const [experience, setExperience] = useState('');
  const [touched, setTouched] = useState({ motivation: false });
  const draftKey = `volunex_apply_draft_${id ?? 'unknown'}`;
  const [progress, setProgress] = useState(0);
  const filledClass = (value: string) =>
    value.trim() ? 'border-emerald-200 focus:border-emerald-500 focus:ring-emerald-200' : undefined;
  const [isSubmitting, setIsSubmitting] = useState(false);
  type PendingAttachment = Attachment & { status: 'uploading' | 'ready' | 'failed'; progress: number; error?: string; file?: File };
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const hasUploading = attachments.some((a) => a.status === 'uploading');
  const hasFailed = attachments.some((a) => a.status === 'failed');
  const canSubmit = motivation.trim() && !hasUploading && !hasFailed && !isSubmitting;

  if (!opportunity) {
    return (
      <PageContainer>
        <div className="max-w-2xl">
          <Button variant="ghost" onClick={() => navigate('/opportunities')} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('details.backToCatalog')}
          </Button>
          <h1 className="mt-8 text-3xl font-serif text-stone-900">{t('details.notFoundTitle')}</h1>
          <p className="mt-3 text-stone-600">{t('details.notFoundDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  useEffect(() => {
    if (!opportunity) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        phone?: string;
        telegram?: string;
        availability?: string;
        motivation?: string;
        experience?: string;
      };
      if (parsed.phone) setPhone(parsed.phone);
      if (parsed.telegram) setTelegram(parsed.telegram);
      if (parsed.availability) setAvailability(parsed.availability);
      if (parsed.motivation) setMotivation(parsed.motivation);
      if (parsed.experience) setExperience(parsed.experience);
      toast.info(t('apply.draftRestored'));
    } catch {
      // ignore draft errors
    }
  }, [draftKey, opportunity, t]);

  useEffect(() => {
    if (!opportunity) return;
    const timer = window.setTimeout(() => {
      try {
        const payload = {
          phone,
          telegram,
          availability,
          motivation,
          experience,
        };
        localStorage.setItem(draftKey, JSON.stringify(payload));
      } catch {
        // ignore
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [availability, draftKey, experience, motivation, opportunity, phone, telegram]);

  useEffect(() => {
    const filled = [
      phone.trim(),
      telegram.trim(),
      availability.trim(),
      motivation.trim(),
      experience.trim(),
    ].filter(Boolean).length;
    setProgress(Math.round((filled / 5) * 100));
  }, [availability, experience, motivation, phone, telegram]);

  return (
    <PageContainer className="pb-20">
      <div className="mb-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
          <ArrowLeft size={16} />
          {t('common.back')}
        </Button>
      </div>

      <div className="max-w-3xl">
        <div className="mb-10">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
            {t('apply.titleKicker')}
          </div>
          <h1 className="mt-3 text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
            {t('apply.title')}
          </h1>
          <p className="mt-4 text-stone-600 text-lg font-light leading-relaxed">
            {t('apply.subtitle', { title: opportunity.title })}
          </p>
        </div>

        {myApplied ? (
          <div className="bg-emerald-50 border border-emerald-100 rounded-[2rem] p-8 text-emerald-800">
            <div className="text-sm font-bold uppercase tracking-widest">{t('apply.alreadyAppliedTitle')}</div>
            <p className="mt-3 text-sm text-emerald-800/80">{t('apply.alreadyAppliedDesc')}</p>
            <div className="mt-6 flex gap-3">
              <Button variant="secondary" onClick={() => navigate('/my-projects')}>
                {t('apply.goToMyProjects')}
              </Button>
              <Button onClick={() => navigate(`/opportunities/${opportunity.id}`)}>
                {t('apply.backToDetails')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-stone-200 rounded-[2.5rem] p-8 md:p-10 shadow-sm">
            <div className="mb-6">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-stone-400 font-bold">
                <span>{t('apply.progressTitle')}</span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="mt-2 h-2 bg-stone-100 rounded-full overflow-hidden border border-stone-200/60">
                <div className="h-full bg-stone-900" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-2 text-xs text-stone-500">{t('apply.progressHint')}</div>
            </div>
            <div className="mb-6 bg-stone-50 border border-stone-200 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
                {t('apply.quickTipsTitle')}
              </div>
              <ul className="mt-3 space-y-2 text-xs text-stone-600">
                {(t('apply.quickTips', { returnObjects: true }) as string[]).map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-stone-400 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <TextField
                label={t('apply.phone')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('apply.phonePlaceholder')}
                hint={t('apply.phoneHint')}
                className={filledClass(phone)}
              />
              <TextField
                label={t('apply.telegram')}
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder={t('apply.telegramPlaceholder')}
                className={filledClass(telegram)}
              />
            </div>

            <div className="mt-6">
              <TextField
                label={t('apply.availability')}
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder={t('apply.availabilityPlaceholder')}
                hint={t('apply.availabilityHint')}
                className={filledClass(availability)}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {[t('apply.availabilityPresetEvenings'), t('apply.availabilityPresetWeekends'), t('apply.availabilityPresetMornings')].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAvailability(preset)}
                    className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 text-stone-600 hover:text-stone-900 hover:border-stone-300"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <TextAreaField
                label={t('apply.motivation')}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder={t('apply.motivationPlaceholder')}
                rows={5}
                className={
                  touched.motivation && !motivation.trim()
                    ? 'border-red-200 focus:ring-red-200'
                    : filledClass(motivation)
                }
                onBlur={() => setTouched((prev) => ({ ...prev, motivation: true }))}
              />
              {touched.motivation && !motivation.trim() && (
                <div className="mt-2 text-xs text-red-600 flex items-center gap-2">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500" />
                  {t('apply.motivationRequired')}
                </div>
              )}
            </div>

            <div className="mt-6">
              <TextAreaField
                label={t('apply.experience')}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder={t('apply.experiencePlaceholder')}
                rows={4}
                className={filledClass(experience)}
              />
            </div>

            <div className="mt-6">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 ml-1">
                {t('apply.attachments')}
              </div>
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <input
                    id="apply_files"
                    type="file"
                    className="hidden"
                    multiple
                    onChange={(e) => {
                      const files = e.target.files ? (Array.from(e.target.files) as File[]) : [];
                      if (!files.length) return;
                      const { accepted, rejected, constraints } = validateFiles(files, { existingCount: attachments.length, constraints: DEFAULT_FILE_CONSTRAINTS });

                      for (const r of rejected) {
                        const msg =
                          r.reason === 'too_many'
                            ? t('files.tooMany', { max: constraints.maxFiles })
                            : r.reason === 'too_large'
                            ? t('files.tooLarge', { name: r.file.name, max: formatBytes(constraints.maxSizeBytes) })
                            : t('files.typeNotAllowed', { name: r.file.name });
                        toast.error(msg);
                      }

                      const mapped = accepted.map((f) => ({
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
                    onClick={() => document.getElementById('apply_files')?.click()}
                    className="rounded-2xl"
                  >
                    <Paperclip size={18} />
                    {t('apply.attachmentsAdd')}
                  </Button>
                  <div className="text-xs text-stone-500">
                    {t('apply.attachmentsHint')}
                  </div>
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
                        {a.status === 'failed' && (
                          <button
                            type="button"
                            className="text-[10px] font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900"
                            onClick={() => {
                              setAttachments((prev) =>
                                prev.map((x) => {
                                  if (x.id !== a.id) return x;
                                  try {
                                    if (!x.file) return { ...x, status: 'failed', error: 'missing file' };
                                    const url = URL.createObjectURL(x.file);
                                    return { ...x, url, status: 'uploading', progress: 0, error: undefined };
                                  } catch (err) {
                                    return { ...x, status: 'failed', error: String(err) };
                                  }
                                })
                              );
                            }}
                          >
                            {t('files.retry')}
                          </button>
                        )}
                        <button
                          type="button"
                          className="p-1 rounded-full hover:bg-stone-50 text-stone-400 hover:text-stone-900"
                          aria-label={t('apply.removeAttachment')}
                          onClick={() => {
                            try { URL.revokeObjectURL(a.url); } catch {}
                            setAttachments((prev) => prev.filter(x => x.id !== a.id));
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

            <div className="mt-10 flex items-center gap-3">
              <Button
                onClick={async () => {
                  if (!currentUser) {
                    navigate('/login');
                    return;
                  }
                  if (!motivation.trim()) {
                    setTouched({ motivation: true });
                    toast.error(t('apply.validationTitle'), { title: t('toast.formCheckTitle') });
                    return;
                  }
                  const cleanedPhone = phone.trim();
                  if (cleanedPhone && cleanedPhone.replace(/\D/g, '').length < 10) {
                    toast.error(t('apply.phoneInvalid'));
                    return;
                  }

                  setIsSubmitting(true);
                  await new Promise((r) => setTimeout(r, 600));
                  if (hasUploading) {
                    toast.error(t('files.uploadInProgress'));
                    setIsSubmitting(false);
                    return;
                  }
                  if (hasFailed) {
                    toast.error(t('files.uploadFailed'));
                    setIsSubmitting(false);
                    return;
                  }

                  const res = await applyToOpportunityWithForm(opportunity.id, {
                    phone: phone.trim() || undefined,
                    telegram: telegram.trim() || undefined,
                    availability: availability.trim() || undefined,
                    motivation: motivation.trim(),
                    experience: experience.trim() || undefined,
                    attachments: attachments.length
                      ? attachments.filter(a => a.status === 'ready').map(({ status, progress, error, file, ...rest }) => rest)
                      : undefined,
                  });
                  setIsSubmitting(false);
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
                  try {
                    localStorage.removeItem(draftKey);
                  } catch {
                    // ignore
                  }
                  navigate('/my-applications');
                }}
                disabled={!canSubmit}
                className="justify-center"
              >
                <Send size={18} />
                {isSubmitting ? t('apply.submitting') : t('apply.submit')}
              </Button>

              <Button variant="secondary" onClick={() => navigate(`/opportunities/${opportunity.id}`)} disabled={isSubmitting}>
                {t('common.cancel')}
              </Button>
            </div>
            {!motivation.trim() && (
              <div className="mt-3 text-xs text-stone-500">
                {t('apply.submitHint')}
              </div>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
};


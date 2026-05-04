/* eslint-disable react-hooks/rules-of-hooks, @typescript-eslint/no-explicit-any -- see LINT-WARNINGS.md */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Clock, Download, PlusCircle, Trophy, XCircle, ChevronRight, ArrowLeft, CalendarDays, ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { HourEntryStatus, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, PillTabs, SelectField, SkeletonTable, TextAreaField, TextField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { cn } from '../utils/cn';

function formatDateInput(dateValue: Date): string {
  const year = dateValue.getFullYear();
  const month = String(dateValue.getMonth() + 1).padStart(2, '0');
  const day = String(dateValue.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateInput(value: string): Date | null {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  const dateValue = new Date(year, month - 1, day);
  return Number.isNaN(dateValue.getTime()) ? null : dateValue;
}

function formatDateDisplay(value: string): string {
  const dateValue = parseDateInput(value);
  if (!dateValue) return 'дд.мм.гггг';

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dateValue);
}

function addMonths(dateValue: Date, amount: number): Date {
  return new Date(dateValue.getFullYear(), dateValue.getMonth() + amount, 1);
}

const WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const HoursDateField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => parseDateInput(value) ?? new Date());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedDate = parseDateInput(value);
  const today = new Date();

  useEffect(() => {
    if (isOpen) setViewMonth(parseDateInput(value) ?? new Date());
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  const monthStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const startOffset = (monthStart.getDay() + 6) % 7;
  const calendarStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1 - startOffset);
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(calendarStart);
    day.setDate(calendarStart.getDate() + index);
    return day;
  });

  const monthLabelRaw = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);
  const monthLabel = monthLabelRaw.charAt(0).toUpperCase() + monthLabelRaw.slice(1).replace(/\s*г\.$/, '');
  const isSameDay = (a: Date | null, b: Date) =>
    !!a && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  return (
    <div ref={containerRef} className="relative mb-5">
      <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          'flex w-full items-center justify-between rounded-2xl border bg-stone-50 px-4 py-4 text-left text-stone-900 transition-all focus:outline-none',
          isOpen ? 'border-stone-900 bg-white ring-1 ring-stone-900' : 'border-stone-200 hover:border-stone-300'
        )}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className={cn('font-medium tabular-nums', !value ? 'text-stone-400' : '')}>
          {formatDateDisplay(value)}
        </span>
        <CalendarDays size={20} className={isOpen ? 'text-stone-900' : 'text-stone-400'} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 rounded-[1.5rem] border border-stone-200 bg-white p-4 shadow-2xl shadow-stone-900/10">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Выберите дату</div>
              <div className="mt-1 font-serif text-lg font-bold text-stone-900">{monthLabel}</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMonth((prev) => addMonths(prev, -1))}
                className="grid h-9 w-9 place-items-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
                className="grid h-9 w-9 place-items-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                aria-label="Следующий месяц"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wider text-stone-400">
            {WEEK_DAYS.map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day) => {
              const isOutside = day.getMonth() !== viewMonth.getMonth();
              const isSelected = isSameDay(selectedDate, day);
              const isToday = isSameDay(today, day);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onChange(formatDateInput(day));
                    setIsOpen(false);
                  }}
                  className={cn(
                    'relative grid h-9 place-items-center rounded-xl text-sm font-semibold tabular-nums transition-all',
                    isSelected
                      ? 'bg-stone-900 text-white shadow-lg shadow-stone-900/20'
                      : isOutside
                        ? 'text-stone-300 hover:bg-stone-50 hover:text-stone-500'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950',
                    isToday && !isSelected ? 'ring-1 ring-stone-300' : ''
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setIsOpen(false);
              }}
              className="rounded-xl px-3 py-1.5 text-xs font-bold text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              Очистить
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(formatDateInput(new Date()));
                setIsOpen(false);
              }}
              className="rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-200"
            >
              Сегодня
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const HoursCertificatesPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser, users, hourEntries, certificates, opportunities, applications, addHourEntry, generateCertificate, isLoading } = useAppStore();
  const [tab, setTab] = useState<'pending' | 'verified' | 'rejected'>('pending');
  const [oppTitle, setOppTitle] = useState('');
  const [date, setDate] = useState('');
  const [hours, setHours] = useState('2');
  const [note, setNote] = useState('');

  const leaderboardPlace = useMemo(() => {
    if (!currentUser || currentUser.role !== UserRole.VOLUNTEER) return null;
    const volunteers = users.filter((u) => u.role === UserRole.VOLUNTEER);
    const sorted = [...volunteers].sort((a, b) => (b.impactHours ?? 0) - (a.impactHours ?? 0));
    const rank = sorted.findIndex((u) => u.id === currentUser.id) + 1;
    if (rank === 0) return null;
    return { rank, total: sorted.length };
  }, [currentUser, users]);

  if (isLoading) {
    return (
      <PageContainer>
        <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
          <SkeletonTable rows={5} cols={4} />
        </div>
      </PageContainer>
    );
  }

  if (!currentUser) return null;
  if (currentUser.role !== UserRole.VOLUNTEER) {
    return (
      <PageContainer>
        <div className="max-w-3xl">
          <h1 className="text-3xl font-serif text-stone-900">{t('common.accessDenied')}</h1>
          <p className="mt-3 text-stone-600">{t('hoursFlow.accessDeniedDesc')}</p>
        </div>
      </PageContainer>
    );
  }

  const myEntries = hourEntries.filter((h) => h.volunteerId === currentUser.id);
  const verifiedHours = myEntries.filter((h) => h.status === HourEntryStatus.VERIFIED).reduce((acc, h) => acc + h.hours, 0);
  const pendingCount = myEntries.filter((h) => h.status === HourEntryStatus.PENDING).length;

  const filtered = myEntries.filter((h) => {
    if (tab === 'pending') return h.status === HourEntryStatus.PENDING;
    if (tab === 'verified') return h.status === HourEntryStatus.VERIFIED;
    return h.status === HourEntryStatus.REJECTED;
  });

  const myOpportunities = useMemo(() => {
    const myOppIds = new Set(applications.filter(a => a.volunteerId === currentUser.id).map(a => a.opportunityId));
    const list = opportunities.filter(o => myOppIds.has(o.id)).map(o => o.title);
    return list.length ? list : opportunities.map(o => o.title);
  }, [applications, currentUser.id, opportunities]);

  const tabs = [
    { id: 'pending', label: t('hoursFlow.tabs.pending', { count: myEntries.filter(h => h.status === HourEntryStatus.PENDING).length }) },
    { id: 'verified', label: t('hoursFlow.tabs.verified', { count: myEntries.filter(h => h.status === HourEntryStatus.VERIFIED).length }) },
    { id: 'rejected', label: t('hoursFlow.tabs.rejected', { count: myEntries.filter(h => h.status === HourEntryStatus.REJECTED).length }) },
  ];

  return (
    <PageContainer>
      <Link
        to="/app"
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-700 mb-6"
      >
        <ArrowLeft size={16} />
        {t('hoursFlow.backToDashboard')}
      </Link>
      <div className="mb-10">
        <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
          {t('pages.hours.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
          {t('pages.hours.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <Clock size={18} className="text-stone-500" />
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('hoursFlow.summary')}</div>
                <div className="mt-1 text-2xl font-serif text-stone-900 tabular-nums">
                  {t('hoursFlow.verifiedHours', { hours: verifiedHours })}
                </div>
                <div className="mt-1 text-sm text-stone-500">
                  {t('hoursFlow.pendingCount', { count: pendingCount })}
                </div>
              </div>
            </div>
            <PillTabs tabs={tabs} value={tab} onChange={(v) => setTab(v as any)} layoutId="hoursTabs" />
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-14 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50">
              <div className="text-stone-900 font-serif text-xl">{t('hoursFlow.emptyTitle')}</div>
              <div className="mt-2 text-stone-500 text-sm max-w-md mx-auto">
                {myEntries.length === 0 ? t('hoursFlow.findTaskCtaDesc') : t('hoursFlow.emptyDesc')}
              </div>
              {myEntries.length === 0 && (
                <Button
                  variant="primary"
                  className="mt-6"
                  onClick={() => navigate('/opportunities')}
                >
                  {t('hoursFlow.findTaskCta')}
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((h) => (
                <div key={h.id} className="bg-white border border-stone-200 rounded-[1.5rem] p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-lg text-stone-900 truncate">{h.opportunityTitle}</div>
                    <div className="mt-1 text-sm text-stone-500">{h.date} • {t('hoursFlow.hours', { hours: h.hours })}</div>
                    {h.note && <div className="mt-2 text-sm text-stone-700">{h.note}</div>}
                    {h.reviewerNote && (
                      <div className="mt-2 text-xs text-stone-400">{t('hoursFlow.reviewerNote')}: {h.reviewerNote}</div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest border ${
                      h.status === HourEntryStatus.VERIFIED
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                        : h.status === HourEntryStatus.REJECTED
                        ? 'bg-red-50 text-red-700 border-red-100'
                        : 'bg-amber-50 text-amber-800 border-amber-100'
                    }`}>
                      {h.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-stone-50 rounded-[2rem] border border-stone-200 p-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
              <Trophy size={14} className="text-amber-500" />
              {t('hoursFlow.impactInRanking')}
            </div>
            <p className="text-sm text-stone-600 mb-3">{t('hoursFlow.impactInRankingDesc')}</p>
            <div className="text-2xl font-serif text-stone-900 tabular-nums mb-3">
              {t('hoursFlow.hours', { hours: currentUser.impactHours ?? 0 })}
            </div>
            {leaderboardPlace && (
              <p className="text-sm text-stone-600 mb-3">
                {t('hoursFlow.yourPlaceInLeaderboard', { rank: leaderboardPlace.rank, total: leaderboardPlace.total })}
              </p>
            )}
            <Link
              to="/app/leaderboard"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-white border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 transition-colors"
            >
              {t('hoursFlow.seeLeaderboard')}
              <ChevronRight size={16} />
            </Link>
          </div>

          <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm">
            <div className="flex items-center gap-3 text-stone-700">
              <PlusCircle size={18} className="text-stone-500" />
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('hoursFlow.addTitle')}</div>
            </div>

            <div className="mt-5">
              <SelectField
                label={t('hoursFlow.form.opportunity')}
                options={myOpportunities}
                value={oppTitle || myOpportunities[0]}
                onChange={(v) => setOppTitle(v)}
              />
              <HoursDateField
                label={t('hoursFlow.form.date')}
                value={date}
                onChange={setDate}
              />
              <TextField
                label={t('hoursFlow.form.hours')}
                type="number"
                min={1}
                max={24}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
              <TextAreaField
                label={t('hoursFlow.form.note')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('hoursFlow.form.notePlaceholder')}
                rows={3}
              />
              <Button
                className="w-full justify-center rounded-2xl"
                onClick={async () => {
                  const title = (oppTitle || myOpportunities[0] || '').trim();
                  const nHours = Number(hours);
                  if (!title || !date || !Number.isFinite(nHours) || nHours <= 0 || nHours > 24) {
                    toast.error(t('hoursFlow.errors.invalid'));
                    return;
                  }
                  const opp = opportunities.find(o => o.title === title);
                  const res = await addHourEntry({
                    volunteerId: currentUser.id,
                    opportunityId: opp?.id ?? 'unknown',
                    opportunityTitle: title,
                    organizerId: opp?.organizerId ?? 'unknown',
                    date,
                    hours: nHours,
                    note: note.trim() || undefined,
                    status: HourEntryStatus.PENDING,
                  });
                  if ('error' in res) {
                    toast.error(
                      getApiErrorMessage(t, res.error, {
                        VALIDATION: 'hoursFlow.errors.invalid',
                        UNKNOWN: 'hoursFlow.errors.unknown',
                      })
                    );
                    return;
                  }
                  toast.success(t('hoursFlow.submitted'));
                  setNote('');
                }}
              >
                {t('hoursFlow.submit')}
              </Button>
            </div>
          </div>

          <div className="bg-amber-50 rounded-[2rem] border border-amber-200 p-8">
            <div className="flex items-center gap-3 text-amber-900">
              <Award size={18} />
              <div className="text-xs font-bold uppercase tracking-widest opacity-80">
                {t('pages.hours.certificateTitle')}
              </div>
            </div>

            <p className="mt-4 text-sm text-amber-900/80 leading-relaxed">
              {t('pages.hours.certificateDesc')}
            </p>

            <div className="mt-6">
              <Button
                variant="primary"
                onClick={async () => {
                  const cert = await generateCertificate(new Date().getFullYear().toString());
                  if (!cert) { toast.error(t('hoursFlow.errors.unknown')); return; }
                  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
                  try {
                    const res = await fetch(`${baseUrl}/certificates/${cert.id}/pdf`, {
                      credentials: 'include',
                    });
                    if (!res.ok) throw new Error();
                    const blob = await res.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `certificate_${cert.periodLabel}_${cert.id}.pdf`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success(t('pages.hours.certificateDemoToast'));
                  } catch {
                    toast.error(t('hoursFlow.errors.unknown'));
                  }
                }}
                className="w-full justify-center"
                disabled={verifiedHours <= 0}
              >
                <Download size={18} />
                {t('pages.hours.certificateCta')}
              </Button>
              {verifiedHours <= 0 && (
                <div className="mt-3 text-xs text-amber-900/70 flex items-center gap-2">
                  <XCircle size={14} />
                  {t('hoursFlow.noVerified')}
                </div>
              )}
            </div>

            {certificates.filter(c => c.volunteerId === currentUser.id).length > 0 && (
              <div className="mt-6 space-y-2">
                <div className="text-xs font-bold uppercase tracking-widest text-amber-900/60">
                  {t('hoursFlow.certificates')}
                </div>
                {certificates.filter(c => c.volunteerId === currentUser.id).slice(0, 3).map((c) => (
                  <div key={c.id} className="bg-white/70 border border-amber-100 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-serif text-amber-900 truncate">{c.periodLabel}</div>
                      <div className="text-xs text-amber-900/70 tabular-nums">
                        {t('hoursFlow.hours', { hours: c.hoursTotal })}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button
                        variant="primary"
                        onClick={async () => {
                          const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
                          try {
                            const res = await fetch(`${baseUrl}/certificates/${c.id}/pdf`, {
                              credentials: 'include',
                            });
                            if (!res.ok) throw new Error();
                            const blob = await res.blob();
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `certificate_${c.periodLabel}_${c.id}.pdf`;
                            a.click();
                            URL.revokeObjectURL(url);
                          } catch {
                            toast.error(t('hoursFlow.errors.unknown'));
                          }
                        }}
                      >
                        <Download size={16} />
                        PDF
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

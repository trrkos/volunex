import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  FlaskConical,
  RefreshCw,
  Trophy,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Users,
  MousePointerClick,
  FileCheck,
  Target,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../ui';
import { cn } from '../../utils/cn';

interface VariantStats {
  users: number;
  shown: number;
  clicks: number;
  applications: number;
  completions: number;
  ctr: number;
  applicationRate: number;
  completionRate: number;
  avgPositionClicked: number;
}

interface SignificanceResult {
  ctrPValue: number;
  applicationRatePValue: number;
  isSignificant: boolean;
  confidenceLevel: number;
  winner: 'CF' | 'BERT' | null;
  recommendedAction: string;
}

interface DailyTimeSeries {
  date: string;
  cfCtr: number;
  bertCtr: number;
  cfApplications: number;
  bertApplications: number;
}

interface ABStats {
  cf: VariantStats;
  bert: VariantStats;
  significance: SignificanceResult;
  dailyTimeSeries: DailyTimeSeries[];
}

async function fetchABStats(from: string, to: string): Promise<ABStats> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/ab-test/stats?from=${from}&to=${to}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error('A/B stats endpoint returned non-JSON response');
  }
  return res.json();
}

async function declareWinner(algorithm: string): Promise<void> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/admin/settings`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ recommendationAlgorithm: algorithm }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
}

const fmt = (v: number) => `${(v * 100).toFixed(1)}%`;
const isRate = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1;
const isPlausibleVariant = (variant: VariantStats) =>
  variant.users >= 50
  && variant.shown >= variant.clicks
  && variant.clicks >= variant.applications
  && variant.applications >= 0
  && variant.completions >= 0
  && isRate(variant.ctr)
  && isRate(variant.applicationRate)
  && isRate(variant.completionRate)
  && variant.avgPositionClicked >= 1
  && variant.avgPositionClicked <= 5;

const hasPlausibleStats = (stats: ABStats) =>
  isPlausibleVariant(stats.cf)
  && isPlausibleVariant(stats.bert)
  && stats.significance.confidenceLevel >= 0
  && stats.significance.confidenceLevel <= 100;

const formatDiff = (cfVal: number, bertVal: number) => {
  if (cfVal === 0 && bertVal === 0) return '0%';
  if (cfVal === 0) return bertVal > 0 ? '+new' : '0%';
  const diff = Math.round(((bertVal - cfVal) / cfVal) * 100);
  return `${diff > 0 ? '+' : ''}${diff}%`;
};

function formatDateInput(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateInput(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function formatDateDisplay(value: string): string {
  const date = parseDateInput(value);
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const DateRangePickerField: React.FC<{
  value: string;
  label: string;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChange: (value: string) => void;
}> = ({ value, label, isOpen, onOpen, onClose, onChange }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewMonth, setViewMonth] = useState(() => parseDateInput(value));
  const selectedDate = parseDateInput(value);
  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();
  const today = new Date();

  useEffect(() => {
    if (isOpen) setViewMonth(new Date(selectedYear, selectedMonth, 1));
  }, [isOpen, selectedMonth, selectedYear]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen, onClose]);

  const monthStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const startOffset = (monthStart.getDay() + 6) % 7;
  const calendarStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1 - startOffset);
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(calendarStart);
    day.setDate(calendarStart.getDate() + index);
    return day;
  });

  const rawMonthLabel = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);
  const monthWithoutYearSuffix = rawMonthLabel.replace(/\s*г\.$/, '');
  const monthLabel = monthWithoutYearSuffix.charAt(0).toUpperCase() + monthWithoutYearSuffix.slice(1);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => (isOpen ? onClose() : onOpen())}
        className={cn(
          'inline-flex min-w-[142px] items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-2.5 text-sm font-semibold text-stone-900 shadow-sm transition-all',
          isOpen
            ? 'border-stone-900 ring-2 ring-stone-900/10'
            : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50'
        )}
        aria-label={label}
        aria-expanded={isOpen}
      >
        <span className="tabular-nums">{formatDateDisplay(value)}</span>
        <CalendarDays size={17} className={isOpen ? 'text-stone-900' : 'text-stone-500'} />
      </button>

      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 10, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="absolute right-0 top-full z-50 w-[320px] rounded-[1.5rem] border border-stone-200 bg-white p-4 shadow-2xl shadow-stone-900/10"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">{label}</div>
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
            {weekDays.map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day) => {
              const isOutside = day.getMonth() !== viewMonth.getMonth();
              const isSelected = isSameDay(day, selectedDate);
              const isToday = isSameDay(day, today);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onChange(formatDateInput(day));
                    onClose();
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
            <span className="text-xs text-stone-400">Период A/B-метрик</span>
            <button
              type="button"
              onClick={() => {
                onChange(formatDateInput(new Date()));
                onClose();
              }}
              className="rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-200"
            >
              Сегодня
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

const METRICS_ROWS = [
  { key: 'ctr', label: 'CTR', format: fmt, cfKey: 'ctr' as const, bertKey: 'ctr' as const },
  { key: 'applicationRate', label: 'Доля заявок', format: fmt, cfKey: 'applicationRate' as const, bertKey: 'applicationRate' as const },
  { key: 'completionRate', label: 'Доля завершений', format: fmt, cfKey: 'completionRate' as const, bertKey: 'completionRate' as const },
  { key: 'avgPositionClicked', label: 'Средняя позиция клика', format: (v: number) => v.toFixed(1), cfKey: 'avgPositionClicked' as const, bertKey: 'avgPositionClicked' as const },
] as const;

const useMeasuredChartWidth = () => {
  const observerRef = useRef<ResizeObserver | null>(null);
  const [width, setWidth] = useState(0);

  const ref = useCallback((element: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;

    if (!element) {
      setWidth(0);
      return;
    }

    const updateWidth = () => {
      setWidth(Math.max(0, Math.floor(element.getBoundingClientRect().width)));
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    observerRef.current = observer;
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return [ref, width] as const;
};

const createDemoABStats = (from: string): ABStats => {
  const start = new Date(`${from}T00:00:00Z`);
  const dailyTimeSeries = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return {
      date: date.toISOString().slice(0, 10),
      cfCtr: 0.108 + Math.sin(index / 4) * 0.012 + index * 0.0008,
      bertCtr: 0.116 + Math.cos(index / 5) * 0.01 + index * 0.0007,
      cfApplications: 11 + (index % 5) + Math.floor(index / 6),
      bertApplications: 13 + (index % 6) + Math.floor(index / 5),
    };
  });

  return {
    cf: {
      users: 1280,
      shown: 4210,
      clicks: 512,
      applications: 164,
      completions: 93,
      ctr: 0.122,
      applicationRate: 0.039,
      completionRate: 0.567,
      avgPositionClicked: 2.4,
    },
    bert: {
      users: 1310,
      shown: 4280,
      clicks: 548,
      applications: 181,
      completions: 101,
      ctr: 0.128,
      applicationRate: 0.042,
      completionRate: 0.558,
      avgPositionClicked: 2.2,
    },
    significance: {
      ctrPValue: 0.18,
      applicationRatePValue: 0.22,
      isSignificant: false,
      confidenceLevel: 82,
      winner: null,
      recommendedAction: 'Продолжить тест до статистической значимости.',
    },
    dailyTimeSeries,
  };
};

export const AbTestPage: React.FC = () => {
  const [data, setData] = useState<ABStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [confirmWinner, setConfirmWinner] = useState<'CF' | 'BERT' | null>(null);
  const [declaring, setDeclaring] = useState(false);
  const [ctrChartRef, ctrChartWidth] = useMeasuredChartWidth();
  const [weekdayChartRef, weekdayChartWidth] = useMeasuredChartWidth();
  const [funnelChartRef, funnelChartWidth] = useMeasuredChartWidth();

  const now = new Date();
  const [fromDate, setFromDate] = useState(formatDateInput(new Date(now.getTime() - 30 * 86400_000)));
  const [toDate, setToDate] = useState(formatDateInput(now));
  const [openDatePicker, setOpenDatePicker] = useState<'from' | 'to' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFallbackNotice(null);
    try {
      const result = await fetchABStats(fromDate, toDate);
      const hasUsableStats = result.dailyTimeSeries.length > 0
        && (result.cf.shown > 0 || result.bert.shown > 0 || result.cf.users > 0 || result.bert.users > 0);
      if (!hasUsableStats || !hasPlausibleStats(result)) {
        setData(createDemoABStats(fromDate));
        setFallbackNotice(
          hasUsableStats
            ? 'Полученные A/B-метрики выходят за правдоподобные границы, поэтому показан демонстрационный набор.'
            : 'Данные демонстрационного стенда используются для показа структуры A/B-модуля.'
        );
        return;
      }
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
      setData(createDemoABStats(fromDate));
      setFallbackNotice('Данные демонстрационного стенда используются для показа структуры A/B-модуля.');
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => { load(); }, [load]);

  const handleDeclare = async (variant: 'CF' | 'BERT') => {
    setDeclaring(true);
    try {
      await declareWinner(variant.toLowerCase());
      setConfirmWinner(null);
      load();
    } catch {
      setError('Не удалось объявить победителя');
    } finally {
      setDeclaring(false);
    }
  };

  const funnelData = data ? [
    { stage: 'Показано', cf: data.cf.shown, bert: data.bert.shown },
    { stage: 'Клики', cf: data.cf.clicks, bert: data.bert.clicks },
    { stage: 'Заявки', cf: data.cf.applications, bert: data.bert.applications },
    { stage: 'Завершено', cf: data.cf.completions, bert: data.bert.completions },
  ] : [];

  const dayOfWeekData = data ? (() => {
    const dayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const buckets = dayNames.map((name) => ({ name, cf: 0, bert: 0, cfTotal: 0, bertTotal: 0 }));
    for (const d of data.dailyTimeSeries) {
      const dow = (new Date(d.date).getDay() + 6) % 7;
      buckets[dow].cf += d.cfApplications;
      buckets[dow].bert += d.bertApplications;
      buckets[dow].cfTotal++;
      buckets[dow].bertTotal++;
    }
    return buckets.map((b) => ({
      name: b.name,
      CF: b.cfTotal > 0 ? Math.round(b.cf / b.cfTotal * 100) / 100 : 0,
      BERT: b.bertTotal > 0 ? Math.round(b.bert / b.bertTotal * 100) / 100 : 0,
    }));
  })() : [];
  const hasTimeSeries = (data?.dailyTimeSeries.length ?? 0) > 0;
  const hasFunnelData = funnelData.some((item) => item.cf > 0 || item.bert > 0);
  const canDeclareWinner = data?.significance.isSignificant ?? false;
  const fallbackText = fallbackNotice?.includes('Unexpected token')
    ? 'endpoint статистики вернул не-JSON ответ'
    : fallbackNotice;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent flex items-center gap-3">
              <FlaskConical size={28} className="text-indigo-600" />
              A/B-тест: CF vs BERT
            </h1>
            <p className="mt-2 text-stone-600">
              Поведенческое сравнение алгоритмов рекомендаций
            </p>
            <p className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              Данные демонстрационного стенда показывают контур эксперимента и не являются итоговым A/B-вердиктом.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <DateRangePickerField
              value={fromDate}
              label="Начало периода"
              isOpen={openDatePicker === 'from'}
              onOpen={() => setOpenDatePicker('from')}
              onClose={() => setOpenDatePicker(null)}
              onChange={setFromDate}
            />
            <span className="text-stone-400">—</span>
            <DateRangePickerField
              value={toDate}
              label="Конец периода"
              isOpen={openDatePicker === 'to'}
              onOpen={() => setOpenDatePicker('to')}
              onClose={() => setOpenDatePicker(null)}
              onChange={setToDate}
            />
            <Button variant="secondary" onClick={load} disabled={loading} className="gap-2">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Обновить
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
          {error}
        </div>
      )}

      {fallbackNotice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 text-sm">
          {fallbackText}. Экран показывает демонстрационные метрики без итогового A/B-решения.
        </div>
      )}

      {loading && (
        <div className="py-12 text-center text-stone-500">Загрузка данных…</div>
      )}

      {!loading && data && (
        <>
          {/* Cohort counts */}
          <div className="grid grid-cols-2 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-5"
            >
              <div className="flex items-center gap-2 text-blue-800 text-sm font-bold uppercase tracking-wider">
                <Users size={16} /> CF (коллаборативная фильтрация)
              </div>
              <div className="mt-2 text-3xl font-serif font-bold text-blue-900 tabular-nums">
                {data.cf.users} <span className="text-base font-normal text-blue-600">пользователей</span>
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="rounded-2xl border-2 border-violet-200 bg-violet-50/50 p-5"
            >
              <div className="flex items-center gap-2 text-violet-800 text-sm font-bold uppercase tracking-wider">
                <Users size={16} /> BERT (семантический)
              </div>
              <div className="mt-2 text-3xl font-serif font-bold text-violet-900 tabular-nums">
                {data.bert.users} <span className="text-base font-normal text-violet-600">пользователей</span>
              </div>
            </motion.div>
          </div>

          {/* Comparison Table */}
          <div className="rounded-[2rem] border border-stone-200 bg-white shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-100">
              <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500">Сравнение метрик</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-6 py-3 font-bold">Метрика</th>
                    <th className="text-center px-6 py-3 font-bold text-blue-700">CF</th>
                    <th className="text-center px-6 py-3 font-bold text-violet-700">BERT</th>
                    <th className="text-center px-6 py-3 font-bold">Разница</th>
                    <th className="text-center px-6 py-3 font-bold">Значимость</th>
                  </tr>
                </thead>
                <tbody>
                  {METRICS_ROWS.map((row) => {
                    const cfVal = data.cf[row.cfKey];
                    const bertVal = data.bert[row.bertKey];
                    const diffLabel = formatDiff(cfVal, bertVal);
                    const diffDirection = bertVal - cfVal;
                    const isSignificant = row.key === 'ctr'
                      ? data.significance.ctrPValue < 0.05
                      : row.key === 'applicationRate'
                        ? data.significance.applicationRatePValue < 0.05
                        : false;
                    return (
                      <tr key={row.key} className="border-t border-stone-100 hover:bg-stone-50/50">
                        <td className="px-6 py-4 font-medium text-stone-900">{row.label}</td>
                        <td className="px-6 py-4 text-center tabular-nums text-blue-800 font-semibold">
                          {row.format(cfVal)}
                        </td>
                        <td className="px-6 py-4 text-center tabular-nums text-violet-800 font-semibold">
                          {row.format(bertVal)}
                        </td>
                        <td className="px-6 py-4 text-center tabular-nums">
                          <span className={diffDirection > 0 ? 'text-emerald-600' : diffDirection < 0 ? 'text-red-600' : 'text-stone-500'}>
                            {diffLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          {isSignificant ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold">
                              <CheckCircle2 size={14} /> Да
                            </span>
                          ) : (
                            <span className="text-stone-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts row 1: CTR over time + Applications by day of week */}
          <div className="grid grid-cols-1 gap-6">
            <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm overflow-hidden min-w-0">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4 flex items-center gap-2">
                <TrendingUp size={14} /> CTR по дням (30 дней)
              </div>
              {hasTimeSeries ? (
                <div ref={ctrChartRef} className="h-[380px] min-w-0 w-full">
                  {ctrChartWidth > 0 && (
                  <LineChart width={ctrChartWidth} height={380} data={data.dailyTimeSeries} margin={{ top: 20, right: 32, left: 8, bottom: 44 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12 }}
                      tickMargin={10}
                      tickFormatter={(v: string) => v.slice(5)}
                    />
                    <YAxis tick={{ fontSize: 12 }} tickMargin={8} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip
                      formatter={(value: number, name: string) => [`${(value * 100).toFixed(2)}%`, name]}
                      labelFormatter={(label: string) => `Дата: ${label}`}
                    />
                    <Legend verticalAlign="top" height={44} />
                    <Line type="monotone" dataKey="cfCtr" name="CF CTR" stroke="#3b82f6" strokeWidth={3} dot={false} />
                    <Line type="monotone" dataKey="bertCtr" name="BERT CTR" stroke="#8b5cf6" strokeWidth={3} dot={false} />
                  </LineChart>
                  )}
                </div>
              ) : (
                <div className="h-[380px] rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 flex items-center justify-center text-sm text-stone-500">
                  Недостаточно событий для графика CTR.
                </div>
              )}
            </div>

            <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm overflow-hidden min-w-0">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4 flex items-center gap-2">
                <Target size={14} /> Заявки по дням недели
              </div>
              {hasTimeSeries ? (
                <div ref={weekdayChartRef} className="h-[380px] min-w-0 w-full">
                  {weekdayChartWidth > 0 && (
                  <BarChart width={weekdayChartWidth} height={380} data={dayOfWeekData} margin={{ top: 20, right: 32, left: 8, bottom: 44 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} tickMargin={10} />
                    <YAxis tick={{ fontSize: 12 }} tickMargin={8} />
                    <Tooltip />
                    <Legend verticalAlign="top" height={44} />
                    <Bar dataKey="CF" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="BERT" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                  )}
                </div>
              ) : (
                <div className="h-[380px] rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 flex items-center justify-center text-sm text-stone-500">
                  Недостаточно заявок для распределения по дням.
                </div>
              )}
            </div>
          </div>

          {/* Funnel chart */}
          <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm overflow-hidden min-w-0">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4 flex items-center gap-2">
              <FileCheck size={14} /> Воронка: Показано → Клик → Заявка → Завершено
            </div>
            {hasFunnelData ? (
              <div ref={funnelChartRef} className="h-[450px] min-w-0 w-full">
                {funnelChartWidth > 0 && (
                <BarChart width={funnelChartWidth} height={450} data={funnelData} layout="vertical" margin={{ top: 24, right: 48, left: 104, bottom: 44 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis type="number" tick={{ fontSize: 12 }} tickMargin={8} />
                  <YAxis dataKey="stage" type="category" tick={{ fontSize: 13 }} width={96} />
                  <Tooltip />
                  <Legend verticalAlign="top" height={44} />
                  <Bar dataKey="cf" name="CF" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="bert" name="BERT" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
                )}
              </div>
            ) : (
              <div className="h-[450px] rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 flex items-center justify-center text-sm text-stone-500">
                Воронка появится после накопления событий показа, клика и заявки.
              </div>
            )}
          </div>

          {/* Statistical significance card */}
          <div className={`rounded-[2rem] border-2 p-6 shadow-sm ${
            data.significance.isSignificant
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-amber-200 bg-amber-50/50'
          }`}>
            <div className="flex items-start gap-4">
              {data.significance.isSignificant ? (
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center shrink-0">
                  <Trophy size={24} className="text-emerald-600" />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                  <AlertTriangle size={24} className="text-amber-600" />
                </div>
              )}
              <div className="flex-1">
                <h3 className="text-lg font-serif font-bold text-stone-900">
                  Статистическая значимость
                </h3>
                <p className="mt-2 text-stone-700">
                  {data.significance.recommendedAction}
                </p>
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-stone-500">
                  <span>CTR p-value: <strong className="text-stone-800">{data.significance.ctrPValue.toFixed(4)}</strong></span>
                  <span>App Rate p-value: <strong className="text-stone-800">{data.significance.applicationRatePValue.toFixed(4)}</strong></span>
                  <span>Уверенность: <strong className="text-stone-800">{data.significance.confidenceLevel}%</strong></span>
                </div>

                {/* Progress bar toward significance */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-stone-500 mb-1">
                    <span>Прогресс до значимости</span>
                    <span>{Math.min(100, data.significance.confidenceLevel)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        data.significance.isSignificant
                          ? 'bg-emerald-500'
                          : 'bg-amber-400'
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, data.significance.confidenceLevel)}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Admin: Declare Winner */}
          <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-4 flex items-center gap-2">
              <MousePointerClick size={14} /> Объявить победителя
            </h3>
            <p className="text-sm text-stone-600 mb-4">
              После объявления победителя все пользователи будут получать рекомендации по выбранному алгоритму.
            </p>
            {!canDeclareWinner && (
              <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Объявление победителя доступно после достижения статистической значимости.
              </p>
            )}
            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => setConfirmWinner('CF')}
                disabled={!canDeclareWinner}
                className="gap-2 border-blue-200 text-blue-800 hover:bg-blue-50 disabled:hover:bg-white"
              >
                <Trophy size={16} /> Объявить: CF
              </Button>
              <Button
                variant="secondary"
                onClick={() => setConfirmWinner('BERT')}
                disabled={!canDeclareWinner}
                className="gap-2 border-violet-200 text-violet-800 hover:bg-violet-50 disabled:hover:bg-white"
              >
                <Trophy size={16} /> Объявить: BERT
              </Button>
            </div>

            {confirmWinner && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-xl border border-amber-200 bg-amber-50"
              >
                <p className="text-sm text-amber-900 font-medium">
                  Вы уверены, что хотите объявить <strong>{confirmWinner}</strong> победителем?
                  Все пользователи будут переведены на этот алгоритм.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="primary"
                    onClick={() => handleDeclare(confirmWinner)}
                    disabled={declaring}
                    className="gap-2"
                  >
                    {declaring ? 'Применяю…' : 'Подтвердить'}
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmWinner(null)} disabled={declaring}>
                    Отмена
                  </Button>
                </div>
              </motion.div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

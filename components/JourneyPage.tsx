import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ResponsiveContainer, Tooltip, Legend,
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, ReferenceLine,
} from 'recharts';
import {
  ArrowLeft, Clock, MapPin, Award, Leaf, Utensils,
  ClipboardList, Timer, Medal, ScrollText, Share2, Download, Copy, X,
  TrendingUp, TrendingDown, Minus, Activity, CalendarDays, Lightbulb, BarChart3,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { Button } from './ui';
import { useAppStore } from '../store';
import { getApiClient, getAuthHeaders } from '../api';
import { SkillGraph, useSkillGraph } from './skills/SkillGraph';
import { getUserDisplayName } from '../utils/userLabels';
import type {
  ActivityForecast,
  JourneyHeatmapDay,
  JourneyStats,
  JourneyTimelineEvent,
  JourneyCategoryStat,
} from '../api/contracts';

// ─── Skeleton ─────────────────────────────────────────────

const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-stone-200 rounded-2xl ${className}`} />
);

// ─── 1. ActivityHeatmap ───────────────────────────────────

function buildHeatmapGrid(data: JourneyHeatmapDay[]) {
  const today = new Date();
  const map = new Map(data.map((d) => [d.date, { hours: d.hours, projectTitle: d.projectTitle }]));

  const dayOfWeek = today.getDay(); // 0=Sun
  const totalDays = 52 * 7 + dayOfWeek + 1;
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() - totalDays + 1);

  const cells: { date: string; hours: number; projectTitle?: string; col: number; row: number; label: string }[] = [];
  const d = new Date(startDate);
  for (let i = 0; i < totalDays; i++) {
    const iso = d.toISOString().slice(0, 10);
    const dow = d.getDay();
    const weekCol = Math.floor(i / 7);
    cells.push({
      date: iso,
      hours: map.get(iso)?.hours ?? 0,
      projectTitle: map.get(iso)?.projectTitle,
      col: weekCol,
      row: dow,
      label: d.toLocaleDateString('en-US', { day: 'numeric', month: 'long' }),
    });
    d.setDate(d.getDate() + 1);
  }
  return cells;
}

function heatColor(hours: number): string {
  if (hours === 0) return 'bg-stone-100';
  if (hours < 1) return 'bg-green-200';
  if (hours < 3) return 'bg-green-400';
  if (hours < 6) return 'bg-green-500';
  return 'bg-green-600';
}

const MONTH_LABELS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const DAY_LABELS = ['', 'Пн', '', 'Ср', '', 'Пт', ''];

const ActivityHeatmap: React.FC<{ data: JourneyHeatmapDay[] }> = ({ data }) => {
  const cells = useMemo(() => buildHeatmapGrid(data), [data]);
  const activeDays = useMemo(() => cells.filter((c) => c.hours > 0).length, [cells]);
  const totalCols = Math.max(...cells.map((c) => c.col)) + 1;

  const monthMarkers = useMemo(() => {
    const markers: { label: string; col: number }[] = [];
    let lastMonth = -1;
    for (const c of cells) {
      const m = new Date(c.date).getMonth();
      if (m !== lastMonth && c.row === 0) {
        markers.push({ label: MONTH_LABELS[m], col: c.col });
        lastMonth = m;
      }
    }
    return markers;
  }, [cells]);

  const gridVariants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: 0.0009,
      },
    },
  };
  const cellVariants = {
    hidden: { opacity: 0, scale: 0.7 },
    show: { opacity: 1, scale: 1 },
  };

  return (
    <div className="bg-white rounded-[2rem] border border-stone-200 p-6 overflow-hidden">
      <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-4">Активность</h3>

      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="flex gap-0.5 mb-1 ml-8">
            {monthMarkers.map((m, i) => (
              <div key={i} className="text-[10px] text-stone-400" style={{ position: 'relative', left: `${m.col * 13}px` }}>
                {m.label}
              </div>
            ))}
          </div>

          <div className="flex gap-1">
            <div className="flex flex-col gap-0.5 pt-0.5 mr-1">
              {DAY_LABELS.map((l, i) => (
                <div key={i} className="text-[10px] text-stone-400 h-[11px] leading-[11px] w-6 text-right">
                  {l}
                </div>
              ))}
            </div>

            <motion.div
              className="grid gap-[2px]"
              variants={gridVariants}
              initial="hidden"
              animate="show"
              style={{
                gridTemplateColumns: `repeat(${totalCols}, 11px)`,
                gridTemplateRows: 'repeat(7, 11px)',
              }}
            >
              {cells.map((cell) => (
                <motion.div
                  key={cell.date}
                  variants={cellVariants}
                  transition={{ duration: 0.2 }}
                  className={`w-[11px] h-[11px] rounded-sm ${heatColor(cell.hours)} cursor-default`}
                  style={{ gridColumn: cell.col + 1, gridRow: cell.row + 1 }}
                  title={
                    cell.hours > 0
                      ? `${cell.label} — ${cell.hours} ч${cell.projectTitle ? ` в «${cell.projectTitle}»` : ''}`
                      : `${cell.label} — активности нет`
                  }
                />
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-stone-500">
        <span className="font-semibold text-stone-800">{activeDays}</span> дней с активностью за год
      </p>
    </div>
  );
};

// ─── 2. ImpactNumbers ─────────────────────────────────────

function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const start = performance.now();
    const tick = () => {
      const t = Math.min((performance.now() - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [isVisible, target, duration]);

  return { ref, value };
}

const STAT_CARDS: {
  key: keyof JourneyStats;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  desc: string;
  format: (v: number) => string;
  color: string;
}[] = [
  { key: 'totalHours', icon: Clock, label: 'Часов', desc: 'подтверждённого волонтёрства', format: (v) => v.toFixed(1), color: 'from-green-50 to-emerald-50 border-green-200' },
  { key: 'totalProjects', icon: ClipboardList, label: 'Проектов', desc: 'в которых вы участвовали', format: (v) => Math.round(v).toString(), color: 'from-sky-50 to-cyan-50 border-sky-200' },
  { key: 'totalCities', icon: MapPin, label: 'Городов', desc: 'география вашего вклада', format: (v) => Math.round(v).toString(), color: 'from-violet-50 to-purple-50 border-violet-200' },
  { key: 'certificatesCount', icon: Award, label: 'Сертификатов', desc: 'официальных документов', format: (v) => Math.round(v).toString(), color: 'from-amber-50 to-yellow-50 border-amber-200' },
  { key: 'co2Saved', icon: Leaf, label: 'кг CO₂', desc: 'сэкономлено для планеты', format: (v) => v.toFixed(1), color: 'from-green-50 to-lime-50 border-green-200' },
  { key: 'mealsEquivalent', icon: Utensils, label: 'Обедов', desc: 'эквивалент помощи', format: (v) => Math.round(v).toString(), color: 'from-orange-50 to-red-50 border-orange-200' },
];

const ImpactNumbers: React.FC<{ stats: JourneyStats }> = ({ stats }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
    {STAT_CARDS.map((card) => {
      const StatCard = () => {
        const { ref, value } = useCountUp(stats[card.key], 1400);
        const Icon = card.icon;
        return (
          <motion.div
            ref={ref}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className={`bg-gradient-to-br ${card.color} border rounded-[1.5rem] p-5 flex flex-col gap-1`}
          >
            <Icon size={20} className="text-stone-500 mb-1" />
            <span className="text-3xl font-serif font-bold text-stone-900 tabular-nums">
              {card.format(value)}
            </span>
            <span className="text-sm font-semibold text-stone-700">{card.label}</span>
            <span className="text-xs text-stone-400">{card.desc}</span>
          </motion.div>
        );
      };
      return <StatCard key={card.key} />;
    })}
  </div>
);

// ─── 3. CategoryRadar ─────────────────────────────────────

const CategoryRadar: React.FC<{ data: JourneyCategoryStat[] }> = ({ data }) => {
  if (!data.length) return null;
  return (
    <div className="bg-white rounded-[2rem] border border-stone-200 p-6">
      <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-4">Навыки по направлениям</h3>
      <ResponsiveContainer width="100%" height={340}>
        <RadarChart data={data} outerRadius="75%">
          <PolarGrid stroke="#e7e5e4" />
          <PolarAngleAxis dataKey="category" tick={{ fontSize: 11, fill: '#78716c' }} />
          <PolarRadiusAxis angle={30} tick={{ fontSize: 9 }} />
          <Radar
            name="Часы"
            dataKey="hours"
            stroke="#16a34a"
            fill="#16a34a"
            fillOpacity={0.25}
            animationBegin={200}
            animationDuration={900}
          />
          <Radar
            name="Проекты"
            dataKey="projects"
            stroke="#6366f1"
            fill="#6366f1"
            fillOpacity={0.15}
            animationBegin={400}
            animationDuration={900}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Tooltip
            contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid #e7e5e4' }}
            formatter={(value: number, name: string) => [`${value}`, name]}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

// ─── 4. ActivityTimeline ──────────────────────────────────

const EVENT_ICON: Record<string, { icon: React.ComponentType<{ size?: number; className?: string }>; color: string }> = {
  application: { icon: ClipboardList, color: 'bg-sky-100 text-sky-700' },
  hours: { icon: Timer, color: 'bg-green-100 text-green-700' },
  badge: { icon: Medal, color: 'bg-amber-100 text-amber-700' },
  certificate: { icon: ScrollText, color: 'bg-violet-100 text-violet-700' },
};

function stripLeadingDecorativeIcon(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

const TimelineCard: React.FC<{ event: JourneyTimelineEvent; index: number }> = ({ event, index }) => {
  const isLeft = index % 2 === 0;
  const { icon: Icon, color } = EVENT_ICON[event.type] ?? EVENT_ICON.hours;
  const title = stripLeadingDecorativeIcon(event.title);

  return (
    <motion.div
      initial={{ opacity: 0, x: isLeft ? -40 : 40 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.4, delay: 0.05 }}
      className={`flex items-start gap-4 ${isLeft ? 'md:flex-row' : 'md:flex-row-reverse'} flex-row`}
    >
      <div className={`w-10 h-10 rounded-full ${color} flex items-center justify-center shrink-0 z-10`}>
        <Icon size={16} />
      </div>
      <div className="bg-white border border-stone-200 rounded-2xl p-4 flex-1 max-w-sm">
        <p className="text-xs text-stone-400 mb-1">
          {new Date(event.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <p className="text-sm font-semibold text-stone-800 leading-snug">{title}</p>
        <p className="text-xs text-stone-500 mt-0.5">{event.description}</p>
      </div>
    </motion.div>
  );
};

const ActivityTimeline: React.FC<{
  events: JourneyTimelineEvent[];
  hasMore: boolean;
  onLoadMore: () => void;
  loading: boolean;
}> = ({ events, hasMore, onLoadMore, loading }) => (
  <div className="bg-white rounded-[2rem] border border-stone-200 p-6">
    <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-6">История активности</h3>
    <div className="relative space-y-6 pl-5 md:pl-0">
      <div className="absolute left-[19px] md:left-1/2 top-0 bottom-0 w-px bg-stone-200" />
      {events.map((ev, i) => (
        <TimelineCard key={ev.id} event={ev} index={i} />
      ))}
    </div>
    {hasMore && (
      <div className="text-center mt-6">
        <Button variant="secondary" onClick={onLoadMore} disabled={loading}>
          {loading ? 'Загрузка…' : 'Загрузить ещё'}
        </Button>
      </div>
    )}
  </div>
);

// ─── 5. SocialShareCard ───────────────────────────────────

const SocialShareModal: React.FC<{
  open: boolean;
  onClose: () => void;
  userName: string;
  avatar: string;
  stats: JourneyStats;
  topCategory: string;
}> = ({ open, onClose, userName, avatar, stats, topCategory }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const copyImage = useCallback(async () => {
    if (!cardRef.current) return;
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(cardRef.current, { scale: 2, backgroundColor: null });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      } catch { /* clipboard not available */ }
    }, 'image/png');
  }, []);

  const downloadImage = useCallback(async () => {
    if (!cardRef.current) return;
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(cardRef.current, { scale: 2, backgroundColor: null });
    const link = document.createElement('a');
    link.download = `dobro-impact-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-serif font-bold text-stone-900">Поделиться вкладом</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-stone-100 transition-colors">
            <X size={20} className="text-stone-500" />
          </button>
        </div>

        <div
          ref={cardRef}
          className="rounded-2xl overflow-hidden bg-gradient-to-br from-green-600 to-emerald-700 text-white p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <img src={avatar || '/icons/pwa-192.png'} alt="" className="w-12 h-12 rounded-full border-2 border-white/30" />
            <div>
              <p className="font-serif font-bold text-lg leading-tight">{userName}</p>
              <p className="text-green-200 text-xs">Волонтёр • Добро</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-2xl font-bold">{stats.totalHours}</p>
              <p className="text-green-200 text-[10px] uppercase tracking-wider">Часов</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.totalProjects}</p>
              <p className="text-green-200 text-[10px] uppercase tracking-wider">Проектов</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.co2Saved}</p>
              <p className="text-green-200 text-[10px] uppercase tracking-wider">кг CO₂</p>
            </div>
          </div>
          {topCategory && (
            <p className="mt-3 text-xs text-green-100 text-center">
              Топ-направление: <span className="font-semibold text-white">{topCategory}</span>
            </p>
          )}
          <p className="mt-4 text-center text-[10px] text-green-300/70 tracking-widest">Платформа Добро</p>
        </div>

        <div className="flex gap-3 mt-4">
          <Button variant="secondary" className="flex-1" onClick={copyImage}>
            <Copy size={14} /> Скопировать изображение
          </Button>
          <Button variant="primary" className="flex-1" onClick={downloadImage}>
            <Download size={14} /> Скачать
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

// ─── 6. PredictionSection ─────────────────────────────────

const MONTH_LABELS_SHORT: Record<string, string> = {
  '01': 'Янв', '02': 'Фев', '03': 'Мар', '04': 'Апр',
  '05': 'Май', '06': 'Июн', '07': 'Июл', '08': 'Авг',
  '09': 'Сен', '10': 'Окт', '11': 'Ноя', '12': 'Дек',
};

function formatMonthLabel(dateStr: string): string {
  const parts = dateStr.split('-');
  return `${MONTH_LABELS_SHORT[parts[1] ?? '01'] ?? ''} ${parts[0]?.slice(2)}`;
}

interface ChartPoint {
  label: string;
  actual?: number;
  predicted?: number;
  upperBand?: number;
  lowerBand?: number;
  isPredicted: boolean;
}

function buildChartData(
  heatmap: JourneyHeatmapDay[],
  forecast: ActivityForecast,
): { data: ChartPoint[]; splitLabel: string } {
  const monthlyActual: Record<string, number> = {};
  for (const d of heatmap) {
    const key = d.date.slice(0, 7);
    monthlyActual[key] = (monthlyActual[key] ?? 0) + d.hours;
  }

  const today = new Date();
  const historical: ChartPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    historical.push({
      label: formatMonthLabel(key),
      actual: monthlyActual[key] ?? 0,
      isPredicted: false,
    });
  }

  const splitLabel = historical[historical.length - 1]?.label ?? '';

  const predicted: ChartPoint[] = forecast.predictions.map((p) => ({
    label: formatMonthLabel(p.date),
    predicted: p.predictedHours,
    upperBand: Math.round(p.predictedHours * (1 + (1 - p.confidence) * 0.5) * 10) / 10,
    lowerBand: Math.round(Math.max(0, p.predictedHours * (1 - (1 - p.confidence) * 0.5)) * 10) / 10,
    isPredicted: true,
  }));

  return { data: [...historical, ...predicted], splitLabel };
}

const TREND_CONFIG = {
  growing: { label: 'Растёт', color: 'bg-green-100 text-green-800 border-green-200', icon: TrendingUp },
  stable: { label: 'Стабильно', color: 'bg-stone-100 text-stone-700 border-stone-200', icon: Minus },
  declining: { label: 'Снижается', color: 'bg-red-100 text-red-700 border-red-200', icon: TrendingDown },
};

const INSIGHT_ICONS: React.ComponentType<{ size?: number; className?: string }>[] = [
  Activity,
  CalendarDays,
  Lightbulb,
  BarChart3,
];

const PredictionSection: React.FC<{
  heatmap: JourneyHeatmapDay[];
  forecast: ActivityForecast;
}> = ({ heatmap, forecast }) => {
  const { data, splitLabel } = useMemo(
    () => buildChartData(heatmap, forecast),
    [heatmap, forecast],
  );
  const trendCfg = TREND_CONFIG[forecast.trend];
  const TrendIcon = trendCfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className="bg-white rounded-[2rem] border border-stone-200 p-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-stone-500">
          Прогноз активности
          <Activity size={14} className="text-stone-400" aria-hidden="true" />
        </h3>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${trendCfg.color}`}>
          <TrendIcon size={14} />
          {trendCfg.label}
        </span>
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id="confidenceBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#16a34a" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#78716c' }} axisLine={false} tickLine={false} unit=" ч" width={42} />
          <Tooltip
            contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid #e7e5e4' }}
            formatter={(value: number, name: string) => {
              if (name === 'upperBand' || name === 'lowerBand') return null;
              const label = name === 'actual' ? 'Факт' : 'Прогноз';
              return [`${value} ч`, label];
            }}
          />
          {splitLabel && (
            <ReferenceLine
              x={splitLabel}
              stroke="#d6d3d1"
              strokeDasharray="5 3"
              label={{ value: 'сейчас', position: 'insideTopRight', fontSize: 10, fill: '#a8a29e' }}
            />
          )}
          <Area
            type="monotone"
            dataKey="upperBand"
            stroke="none"
            fill="url(#confidenceBand)"
            connectNulls
            legendType="none"
            activeDot={false}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="lowerBand"
            stroke="none"
            fill="#ffffff"
            connectNulls
            legendType="none"
            activeDot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="#16a34a"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#16a34a' }}
            activeDot={{ r: 5 }}
            connectNulls
            name="actual"
          />
          <Line
            type="monotone"
            dataKey="predicted"
            stroke="#16a34a"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            dot={{ r: 3, fill: '#16a34a', strokeDasharray: '' }}
            activeDot={{ r: 5 }}
            connectNulls
            name="predicted"
          />
        </ComposedChart>
      </ResponsiveContainer>

      {forecast.peakMonth && (
        <p className="text-sm text-stone-500">
          Пик активности: <span className="font-semibold text-stone-800">{forecast.peakMonth}</span>
          {forecast.totalPredictedHours > 0 && (
            <> · {forecast.totalPredictedHours} ч за следующие 3 месяца</>
          )}
        </p>
      )}

      {forecast.insights.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {forecast.insights.map((insight, i) => {
            const InsightIcon = INSIGHT_ICONS[i] ?? Lightbulb;
            return (
              <div
                key={i}
                className="flex items-start gap-3 bg-stone-50 border border-stone-100 rounded-2xl p-4"
              >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white border border-stone-200 text-stone-500">
                <InsightIcon size={15} />
              </span>
              <p className="text-sm text-stone-600 leading-snug">{insight}</p>
            </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

// ─── Page ─────────────────────────────────────────────────

export const JourneyPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser } = useAppStore();

  const [heatmap, setHeatmap] = useState<JourneyHeatmapDay[] | null>(null);
  const [stats, setStats] = useState<JourneyStats | null>(null);
  const [timeline, setTimeline] = useState<JourneyTimelineEvent[]>([]);
  const [categories, setCategories] = useState<JourneyCategoryStat[] | null>(null);
  const [timelineOffset, setTimelineOffset] = useState(0);
  const [timelineHasMore, setTimelineHasMore] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [forecast, setForecast] = useState<ActivityForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);

  const [hasDNA, setHasDNA] = useState<boolean | null>(null);
  const [dnaProfile, setDnaProfile] = useState<{
    dnaType: string;
    scores: Record<string, number>;
    profile: { title: string; emoji: string; description?: string };
  } | null>(null);

  const userId = currentUser?.id;
  const { data: skillGraph, loading: skillGraphLoading } = useSkillGraph(userId);

  useEffect(() => {
    if (!userId) return;
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').toString().replace(/\/+$/, '');
    fetch(`${baseUrl}/dna/my-profile`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) {
          setHasDNA(false);
          setDnaProfile(null);
          return;
        }
        setHasDNA(true);
        setDnaProfile({
          dnaType: data.dnaType,
          scores: data.scores ?? {},
          profile: {
            title: data.profile?.title ?? data.dnaType,
            emoji: data.profile?.emoji ?? '',
            description: data.profile?.description,
          },
        });
      })
      .catch(() => {
        setHasDNA(false);
        setDnaProfile(null);
      });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const api = getApiClient();
    api.getJourneyHeatmap(userId).then(setHeatmap).catch(() => setHeatmap([]));
    api.getJourneyStats(userId).then(setStats).catch(() => {});
    api.getJourneyCategories(userId).then(setCategories).catch(() => setCategories([]));
    api.getJourneyTimeline(userId, 15, 0).then((res) => {
      setTimeline(res);
      setTimelineOffset(res.length);
      setTimelineHasMore(res.length >= 15);
    }).catch(() => {});

    setForecastLoading(true);
    api.getActivityForecast()
      .then(setForecast)
      .catch(() => {})
      .finally(() => setForecastLoading(false));
  }, [userId]);

  const loadMoreTimeline = useCallback(async () => {
    if (!userId || timelineLoading) return;
    setTimelineLoading(true);
    try {
      const api = getApiClient();
      const more = await api.getJourneyTimeline(userId, 15, timelineOffset);
      setTimeline((prev) => [...prev, ...more]);
      setTimelineOffset((prev) => prev + more.length);
      if (more.length < 15) setTimelineHasMore(false);
    } finally {
      setTimelineLoading(false);
    }
  }, [userId, timelineOffset, timelineLoading]);

  const topCategory = categories?.[0]?.category ?? '';
  const currentUserDisplayName = currentUser ? getUserDisplayName(currentUser) : '';

  return (
    <PageContainer>
      <Link
        to="/app"
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        {t('nav.dashboard')}
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
        <div>
          <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
            История моего вклада
          </h1>
          <p className="mt-3 text-stone-500 text-lg font-light">
            Визуализация вашего волонтёрского пути
          </p>
        </div>
        {stats && (
          <Button variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 size={16} /> Поделиться вкладом
          </Button>
        )}
      </div>

      <div className="space-y-8">
        {/* Impact numbers */}
        {stats ? <ImpactNumbers stats={stats} /> : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
          </div>
        )}

        {/* Heatmap */}
        {heatmap ? <ActivityHeatmap data={heatmap} /> : <Skeleton className="h-48" />}

        {/* Two-column: radar + timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {categories ? <CategoryRadar data={categories} /> : <Skeleton className="h-96" />}

          {timeline.length > 0 ? (
            <ActivityTimeline
              events={timeline}
              hasMore={timelineHasMore}
              onLoadMore={loadMoreTimeline}
              loading={timelineLoading}
            />
          ) : (
            <Skeleton className="h-96" />
          )}
        </div>

        {/* Skill Graph */}
        {skillGraphLoading ? (
          <Skeleton className="h-96" />
        ) : skillGraph ? (
          <SkillGraph data={skillGraph} />
        ) : null}

        {/* Volunteer DNA */}
        {hasDNA === true && dnaProfile && (
          <div className="bg-white rounded-2xl border border-stone-200 p-6">
            <h3 className="text-sm font-bold uppercase tracking-widest text-stone-400 mb-4">ДНК волонтёра</h3>
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 items-center">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart
                    data={[
                      { axis: 'Лидер', score: Math.round((dnaProfile.scores.LEADER ?? 0) * 100) },
                      { axis: 'Исполнитель', score: Math.round((dnaProfile.scores.EXECUTOR ?? 0) * 100) },
                      { axis: 'Создатель', score: Math.round((dnaProfile.scores.CREATOR ?? 0) * 100) },
                      { axis: 'Организатор', score: Math.round((dnaProfile.scores.ORGANIZER ?? 0) * 100) },
                      { axis: 'Медиатор', score: Math.round((dnaProfile.scores.MEDIATOR ?? 0) * 100) },
                    ]}
                    outerRadius="72%"
                  >
                    <PolarGrid stroke="#e7e5e4" />
                    <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: '#78716c' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      dataKey="score"
                      stroke="#16a34a"
                      fill="#16a34a"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-sm font-semibold">
                  <Medal size={14} />
                  <span>{dnaProfile.dnaType}</span>
                </div>
                <p className="mt-3 text-stone-900 font-semibold">{dnaProfile.profile.title}</p>
                <p className="text-sm text-stone-500 mt-1">
                  {dnaProfile.profile.description ?? `Ваш ведущий волонтёрский стиль: ${dnaProfile.dnaType}.`}
                </p>
                <Link
                  to="/volunteer/dna"
                  className="inline-block mt-3 text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Пройти тест заново
                </Link>
              </div>
            </div>
          </div>
        )}
        {hasDNA === false && (
          <div className="bg-gradient-to-br from-violet-50 to-emerald-50 rounded-2xl border border-stone-200 p-8 text-center">
            <h3 className="text-2xl font-serif text-stone-900 mb-2">Узнайте свой волонтёрский профиль</h3>
            <p className="text-sm text-stone-500 mb-5">
              Узнайте, вы скорее лидер, создатель, организатор или медиатор
            </p>
            <Link
              to="/volunteer/dna"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-full text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              Пройти тест за 5 минут →
            </Link>
          </div>
        )}

        {/* Activity Forecast */}
        {forecastLoading || !heatmap ? (
          <Skeleton className="h-96" />
        ) : forecast ? (
          <PredictionSection heatmap={heatmap} forecast={forecast} />
        ) : null}
      </div>

      {stats && currentUser && (
        <SocialShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          userName={currentUserDisplayName}
          avatar={currentUser.avatar}
          stats={stats}
          topCategory={topCategory}
        />
      )}
    </PageContainer>
  );
};

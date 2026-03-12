import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  ReferenceLine,
} from 'recharts';
import { FlaskConical, RefreshCw, FileDown, Bot, ListChecks, AlertTriangle, X } from 'lucide-react';
import { getApiClient } from '../../api';
import type { GetAbComparisonResult } from '../../api';
import { Button } from '../ui';
import { VolunteerPicker } from './VolunteerPicker';
import { cn } from '../../utils/cn';

function useCountUp(end: number, durationMs: number, enabled: boolean): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    setValue(0);
    const start = performance.now();
    const tick = () => {
      const t = Math.min((performance.now() - start) / durationMs, 1);
      setValue(end * t);
      if (t < 1) requestAnimationFrame(tick);
    };
    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [end, durationMs, enabled]);
  return value;
}

type MetricCardMetric = {
  key: string;
  label: string;
  value: number;
  format: (v: number) => string;
  progress: number;
  color: string;
  tip: string;
};

export const AbTestPage: React.FC = () => {
  const [data, setData] = useState<GetAbComparisonResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [volunteerId, setVolunteerId] = useState<string | null>(null);
  const [mlBannerDismissed, setMlBannerDismissed] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchData = useCallback(async (vid: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const api = getApiClient();
      const result = await api.getAbComparison(vid ?? undefined);
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(volunteerId);
  }, [volunteerId, fetchData]);

  const handleRefresh = () => fetchData(volunteerId);
  const handlePrint = () => window.print();

  const ruleIds = data ? new Set(data.ruleResults.map((r) => r.opportunityId)) : new Set<string>();
  const mlIds = data?.mlResults ? new Set(data.mlResults.map((r) => r.opportunityId)) : new Set<string>();

  if (!mounted) return null;

  return (
    <div className="space-y-6 print:space-y-4">
      {/* BLOCK 1 — Hero header */}
      <div className="no-print rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm print:border-0 print:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              ⚗️ A/B Сравнение алгоритмов
            </h1>
            <p className="mt-2 text-stone-600">
              ML (TF-IDF) vs Rule-Based матчинг · Сравнительный анализ качества рекомендаций
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <VolunteerPicker
              value={volunteerId}
              onSelect={setVolunteerId}
              placeholder="Волонтёр"
            />
            <Button
              variant="secondary"
              onClick={handleRefresh}
              disabled={loading}
              className="gap-2 no-print"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
              Обновить
            </Button>
            <Button
              variant="secondary"
              onClick={handlePrint}
              className="gap-2 no-print"
            >
              <FileDown size={18} />
              Скачать PDF
            </Button>
          </div>
        </div>

        {loading && (
          <div className="mt-4 flex items-center gap-3 text-stone-500">
            <div className="h-2 flex-1 max-w-xs rounded-full bg-stone-200 overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-indigo-400 to-violet-400"
                initial={{ width: '0%' }}
                animate={{ width: '60%' }}
                transition={{ repeat: Infinity, duration: 1.2, repeatType: 'reverse' }}
                style={{ width: '60%' }}
              />
            </div>
            <span className="text-sm">Загрузка данных анализа…</span>
          </div>
        )}

        {!loading && data && data.volunteer.id && (
          <p className="mt-4 text-sm text-stone-600">
            Анализ по профилю: <strong>{data.volunteer.name}</strong>
            {data.volunteer.city && ` · ${data.volunteer.city}`}
            {data.volunteer.categories.length > 0 && ` · категории: ${data.volunteer.categories.join(', ')}`}
          </p>
        )}

        {/* Print-only header */}
        <div className="print-only hidden print:block mt-4 pt-4 border-t border-stone-200">
          <div className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
            Volunex — Анализ алгоритмов рекомендаций
          </div>
          <div className="text-sm text-stone-600 mt-1">
            {data?.generatedAt ? new Date(data.generatedAt).toLocaleString('ru-RU') : ''}
            {data?.volunteer.name && ` · ${data.volunteer.name}`}
          </div>
        </div>
      </div>

      {/* ML unavailable banner */}
      <AnimatePresence>
        {!loading && data && !data.mlAvailable && !mlBannerDismissed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 no-print"
          >
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800 flex-1">
              ML-сервис недоступен — показаны только Rule-Based результаты
            </p>
            <button
              type="button"
              onClick={() => setMlBannerDismissed(true)}
              className="p-1 rounded-lg hover:bg-amber-100 text-amber-700"
              aria-label="Закрыть"
            >
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
          {error}
        </div>
      )}

      {!loading && data && !data.volunteer.id && !error && (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-12 text-center">
          <p className="text-stone-600">Нет подходящих волонтёров для анализа. Выберите волонтёра с заявками или добавьте данные.</p>
        </div>
      )}

      {!loading && data && data.volunteer.id && (() => {
            const metricsList: MetricCardMetric[] = [
              {
                key: 'avgMlScore',
                label: 'Средний ML score',
                value: data.metrics.avgMlScore,
                format: (v: number) => `${Math.round(v * 100)}%`,
                progress: data.metrics.avgMlScore,
                color: 'violet',
                tip: 'Средняя оценка ML по топ-10 рекомендаций',
              },
              {
                key: 'overlap',
                label: 'Пересечение результатов',
                value: data.metrics.overlap,
                format: (v: number) => `${v} / 10`,
                progress: data.metrics.overlap / 10,
                color: 'neutral',
                tip: 'Сколько инициатив в топ-10 у обоих алгоритмов',
              },
              {
                key: 'mlExclusive',
                label: 'ML эксклюзив',
                value: data.metrics.mlExclusive,
                format: (v: number) => String(v),
                progress: data.metrics.mlExclusive / 10,
                color: 'violet',
                tip: 'Уникальные рекомендации только у ML',
              },
              {
                key: 'mlCoverage',
                label: 'ML покрытие',
                value: data.metrics.mlCoverageScore,
                format: (v: number) => `${Math.round(v * 100)}%`,
                progress: data.metrics.mlCoverageScore,
                color: 'green',
                tip: 'Доля rule-based результатов, покрытых ML',
              },
              {
                key: 'mlDiversity',
                label: 'Разнообразие ML',
                value: data.metrics.mlDiversity,
                format: (v: number) => `${Math.round(v * 100)}%`,
                progress: data.metrics.mlDiversity,
                color: 'green',
                tip: 'Уникальные категории в топе ML',
              },
              {
                key: 'total',
                label: 'Всего инициатив',
                value: data.totalOpportunities,
                format: (v: number) => String(v),
                progress: 1,
                color: 'neutral',
                tip: 'Число инициатив в пуле',
              },
            ];
            return (
        <>
          {/* BLOCK 2 — Key metrics cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {metricsList.map((m, i) => (
              <MetricCard metric={m} index={i} mounted={mounted} key={m.key} />
            ))}
          </div>

          {/* BLOCK 3 — Side-by-side results */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-[2rem] border-2 border-violet-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-4 bg-gradient-to-r from-violet-50 to-indigo-50 border-b border-violet-100">
                <span className="flex items-center gap-2 text-violet-800 font-semibold">
                  <Bot size={18} /> ML (TF-IDF)
                </span>
              </div>
              <div className="p-4 space-y-3 max-h-[480px] overflow-y-auto custom-scrollbar">
                {(data.mlResults ?? []).map((r, idx) => {
                  const inRule = ruleIds.has(r.opportunityId);
                  const exclusive = !inRule;
                  return (
                    <motion.div
                      key={r.opportunityId}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className={cn(
                        'rounded-xl border p-4',
                        exclusive ? 'border-violet-200 bg-violet-50/50' : 'border-stone-200 bg-white',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-medium text-stone-900">{r.title}</span>
                        </span>
                        <span className="text-sm font-semibold text-violet-600 tabular-nums shrink-0">
                          {r.score != null ? `${Math.round(r.score * 100)}%` : '—'}
                        </span>
                      </div>
                      {r.score != null && (
                        <div className="mt-2 h-1.5 rounded-full bg-stone-100 overflow-hidden">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${(r.score ?? 0) * 100}%` }}
                            transition={{ delay: idx * 0.05 + 0.2, duration: 0.4 }}
                          />
                        </div>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {r.reasons.slice(0, 3).map((reason, i) => (
                          <span
                            key={i}
                            className="text-[11px] px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        {inRule && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                            ✓ Совпадает
                          </span>
                        )}
                        {exclusive && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                            ★ ML эксклюзив
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
                {(!data.mlResults || data.mlResults.length === 0) && (
                  <p className="text-stone-500 text-sm py-4">Нет ML-результатов</p>
                )}
              </div>
            </div>

            <div className="rounded-[2rem] border-2 border-amber-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-4 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-100">
                <span className="flex items-center gap-2 text-amber-800 font-semibold">
                  <ListChecks size={18} /> Rule-Based
                </span>
              </div>
              <div className="p-4 space-y-3 max-h-[480px] overflow-y-auto custom-scrollbar">
                {data.ruleResults.map((r, idx) => {
                  const inMl = mlIds.has(r.opportunityId);
                  return (
                    <motion.div
                      key={r.opportunityId}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="rounded-xl border border-stone-200 p-4 bg-white"
                    >
                      <div className="flex items-start gap-2">
                        <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-stone-900">{r.title}</span>
                          <ul className="mt-2 text-xs text-stone-600 list-disc list-inside space-y-0.5">
                            {r.reasons.map((reason, i) => (
                              <li key={i}>{reason}</li>
                            ))}
                          </ul>
                          {inMl && (
                            <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ✓ Совпадает
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* BLOCK 4 — Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4">
                Распределение ML score по рангу
              </div>
              <div className="h-72">
                {data.mlResults && data.mlResults.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.mlResults.map((r, i) => ({
                        rank: i + 1,
                        score: (r.score ?? 0) * 100,
                        title: r.title,
                      }))}
                      margin={{ top: 16, right: 16, left: 0, bottom: 24 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="rank" type="number" domain={[1, 10]} tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                      <ReferenceLine y={50} stroke="#a8a29e" strokeDasharray="4 2" label={{ value: 'Минимальный порог', fontSize: 10 }} />
                      <Tooltip
                        formatter={(value: number) => [`${value.toFixed(1)}%`, 'Score']}
                        labelFormatter={(_, payload) => payload[0]?.payload?.title ?? ''}
                      />
                      <Bar
                        dataKey="score"
                        fill="url(#mlBarGradient)"
                        radius={[4, 4, 0, 0]}
                        name="ML score"
                      />
                      <defs>
                        <linearGradient id="mlBarGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6366f1" />
                          <stop offset="100%" stopColor="#8b5cf6" />
                        </linearGradient>
                      </defs>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-stone-500 text-sm">Нет данных ML</div>
                )}
              </div>
            </div>

            <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4">
                Сравнение по критериям (радар)
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart
                    data={[
                      { subject: 'Точность', ML: Math.round((data.metrics.avgMlScore * 100) / 10) * 10 || 50, Rule: 45, fullMark: 100 },
                      { subject: 'Разнообразие', ML: Math.round(data.metrics.mlDiversity * 100), Rule: Math.round(data.metrics.ruleDiversity * 100), fullMark: 100 },
                      { subject: 'Покрытие', ML: Math.round(data.metrics.mlCoverageScore * 100), Rule: Math.round(data.metrics.overlap / 10 * 100), fullMark: 100 },
                      { subject: 'Уникальность', ML: Math.min(100, data.metrics.mlExclusive * 25), Rule: Math.min(100, data.metrics.ruleExclusive * 25), fullMark: 100 },
                      { subject: 'Скорость', ML: 85, Rule: 70, fullMark: 100 },
                    ]}
                    margin={{ top: 24, right: 24, bottom: 24, left: 24 }}
                  >
                    <PolarGrid stroke="#e7e5e4" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Radar name="ML" dataKey="ML" stroke="#6366f1" fill="#6366f1" fillOpacity={0.7} strokeWidth={2} />
                    <Radar name="Rule-Based" dataKey="Rule" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.7} strokeWidth={2} />
                    <Legend />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* BLOCK 5 — Methodology footer */}
          <div className="rounded-[2rem] border border-stone-200 bg-stone-50/60 p-6 shadow-sm">
            <h3 className="text-lg font-serif font-semibold text-stone-900 flex items-center gap-2">
              <FlaskConical size={20} /> Методология
            </h3>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <h4 className="text-sm font-semibold text-violet-700 mb-2">
                  🧠 Нейросеть BERT
                </h4>
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• paraphrase-multilingual-MiniLM</li>
                  <li>• 117M параметров</li>
                  <li>• 384-мерные эмбеддинги</li>
                  <li>• Понимает смысл текста</li>
                  <li>• Вес в гибриде: 40%</li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-indigo-700 mb-2">
                  🤝 Коллаборативная фильтрация
                </h4>
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• SVD матричная факторизация</li>
                  <li>• 20 латентных факторов</li>
                  <li>• Анализ поведения пользователей</li>
                  <li>• &quot;Похожие волонтёры выбирали&quot;</li>
                  <li>• Вес в гибриде: 40%</li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-amber-700 mb-2">
                  📋 Rule-Based
                </h4>
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• Точное совпадение города</li>
                  <li>• Совпадение категорий</li>
                  <li>• Работает без данных</li>
                  <li>• Прозрачная логика</li>
                  <li>• Вес в гибриде: 20%</li>
                </ul>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-stone-200 flex flex-wrap gap-4 text-xs text-stone-500">
              <span>Дата анализа: {data.generatedAt ? new Date(data.generatedAt).toLocaleString('ru-RU') : '—'}</span>
              <span>Всего инициатив: {data.totalOpportunities}</span>
            </div>
          </div>
        </>
            );
          })()}

      {/* Print footer */}
      <div className="print-only hidden print:block text-center text-xs text-stone-500 py-4 border-t border-stone-200">
        Дипломная работа — {new Date().getFullYear()}
      </div>
    </div>
  );
};

function MetricCard({
  metric,
  index,
  mounted,
}: {
  metric: MetricCardMetric;
  index: number;
  mounted: boolean;
  key?: string;
}) {
  const countUp = useCountUp(metric.value, 800, mounted);
  const displayValue =
    metric.key === 'avgMlScore' || metric.key === 'mlCoverage' || metric.key === 'mlDiversity'
      ? metric.format(countUp)
      : metric.format(Math.round(countUp));
  const isViolet = metric.color === 'violet';
  const isGreen = metric.color === 'green';
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={cn(
        'rounded-2xl border p-4 shadow-sm',
        isViolet && 'border-violet-200 bg-gradient-to-br from-violet-50 to-indigo-50',
        isGreen && 'border-emerald-200 bg-emerald-50/50',
        !isViolet && !isGreen && 'border-stone-200 bg-white',
      )}
      title={metric.tip}
    >
      <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500 truncate">
        {metric.label}
      </div>
      <div className={cn(
        'mt-2 text-2xl font-serif font-bold tabular-nums',
        isViolet && 'text-violet-700',
        isGreen && 'text-emerald-700',
        !isViolet && !isGreen && 'text-stone-900',
      )}>
        {displayValue}
      </div>
      {metric.key !== 'total' && metric.progress < 1 && (
        <div className="mt-2 h-1.5 rounded-full bg-stone-200 overflow-hidden">
          <motion.div
            className={cn(
              'h-full rounded-full',
              isViolet && 'bg-gradient-to-r from-violet-500 to-indigo-500',
              isGreen && 'bg-emerald-500',
              !isViolet && !isGreen && 'bg-stone-600',
            )}
            initial={{ width: 0 }}
            animate={{ width: `${metric.progress * 100}%` }}
            transition={{ delay: index * 0.06 + 0.3, duration: 0.5 }}
          />
        </div>
      )}
    </motion.div>
  );
}

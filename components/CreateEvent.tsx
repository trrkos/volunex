/* eslint-disable react-hooks/exhaustive-deps -- existing intentionally excluded; see LINT-WARNINGS.md */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageContainer } from './ui/Layouts';
import { Calendar, MapPin, Image as ImageIcon, Sparkles, ArrowRight, Layers, Users, AlignLeft, ChevronDown, ChevronUp, Plus, GripVertical, Trash2, Eye, EyeOff, Lock, AlertTriangle, Info, ExternalLink, X as XIcon, Clock, BarChart3, Lightbulb, Star, Loader2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../store';
import { FormField, Opportunity, OpportunityType } from '../types';
import { Button, FormError, SelectField, TextAreaField, TextField, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { parseFormError } from '../hooks/useFormError';
import {
  TagSuggestionPanel,
  fetchTagSuggestions,
  type TagSuggestions,
  type SuggestionState,
} from './TagSuggestionPanel';
import { getCategoryLabel } from '../utils/categoryLabels';
import { formatPublicDate } from '../utils/dateLabels';

// ─── DuplicateWarning ─────────────────────────────────────────────────────────

interface SimilarOpportunity {
  id: string;
  title: string;
  similarity: number;
  category: string;
  city: string;
  date: string | null;
}

interface DuplicateCheckResult {
  similar: SimilarOpportunity[];
  isDuplicate: boolean;
}

const CREATE_EVENT_CATEGORY_OPTIONS = ['ecology', 'education', 'animals', 'social', 'culture', 'sport'].map((value) => ({
  value,
  label: getCategoryLabel(value),
}));

const CREATE_EVENT_CATEGORY_ALIASES: Record<string, string> = {
  'Экология': 'ecology',
  'Образование': 'education',
  'Помощь животным': 'animals',
  'Социальная помощь': 'social',
  'Культура': 'culture',
  'Спорт': 'sport',
};

const normalizeEventCategory = (value?: string | null): string => {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return 'ecology';
  return CREATE_EVENT_CATEGORY_ALIASES[trimmed] ?? trimmed;
};

async function checkDuplicate(title: string, description: string): Promise<DuplicateCheckResult> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/opportunities/check-duplicate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ title, description }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`check-duplicate: ${res.status}`);
  return res.json();
}

type DuplicateState = 'idle' | 'loading' | 'duplicate' | 'similar' | 'clear';

interface DuplicateWarningProps {
  title: string;
  description: string;
}

function DuplicateWarning({ title, description }: DuplicateWarningProps) {
  const [state, setState] = useState<DuplicateState>('idle');
  const [result, setResult] = useState<DuplicateCheckResult | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const isFilled = title.trim().length > 5 && description.trim().length > 20;
    if (!isFilled) {
      setState('idle');
      setResult(null);
      setDismissed(false);
      return;
    }

    setDismissed(false);
    debounceRef.current = setTimeout(async () => {
      setState('loading');
      try {
        const data = await checkDuplicate(title, description);
        setResult(data);
        if (data.isDuplicate) setState('duplicate');
        else if (data.similar.length > 0) setState('similar');
        else setState('clear');
      } catch {
        setState('idle');
      }
    }, 1000);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [title, description]);

  const visible = !dismissed && (state === 'duplicate' || state === 'similar');
  const topSimilar = result?.similar.slice(0, 3) ?? [];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="dup-warning"
          initial={{ opacity: 0, y: -10, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -10, height: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          {state === 'duplicate' ? (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle size={18} className="text-red-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-red-800">
                    Похожее мероприятие уже существует
                  </p>
                  <div className="mt-3 space-y-2">
                    {topSimilar.map((opp) => (
                      <div
                        key={opp.id}
                        className="flex items-center justify-between gap-2 bg-white rounded-xl border border-red-100 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-800 truncate">{opp.title}</p>
                          <p className="text-[10px] text-stone-500 mt-0.5">
                            {getCategoryLabel(opp.category)}{opp.city ? ` · ${opp.city}` : ''}{opp.date ? ` · ${formatPublicDate(opp.date)}` : ''}
                            <span className="ml-2 text-red-500 font-bold">{Math.round(opp.similarity * 100)}% совпадение</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/opportunities/${opp.id}`)}
                          className="shrink-0 flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-red-600 hover:text-red-800 transition-colors"
                        >
                          <ExternalLink size={12} />
                          Открыть
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-red-700">
                    Вы уверены, что хотите создать дублирующее мероприятие?
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setDismissed(true)}
                      className="text-xs font-bold uppercase tracking-widest text-red-600 hover:text-red-900 transition-colors"
                    >
                      Продолжить всё равно
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  className="shrink-0 p-1 rounded-full text-red-300 hover:text-red-600 transition-colors"
                  aria-label="Закрыть"
                >
                  <XIcon size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <Info size={18} className="text-amber-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-amber-800">
                    Найдены похожие мероприятия
                  </p>
                  <div className="mt-3 space-y-2">
                    {topSimilar.map((opp) => (
                      <div
                        key={opp.id}
                        className="flex items-center justify-between gap-2 bg-white rounded-xl border border-amber-100 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-800 truncate">{opp.title}</p>
                          <p className="text-[10px] text-stone-500 mt-0.5">
                            {getCategoryLabel(opp.category)}{opp.city ? ` · ${opp.city}` : ''}{opp.date ? ` · ${formatPublicDate(opp.date)}` : ''}
                            <span className="ml-2 text-amber-600 font-bold">{Math.round(opp.similarity * 100)}% похожесть</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/opportunities/${opp.id}`)}
                          className="shrink-0 flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-amber-600 hover:text-amber-900 transition-colors"
                        >
                          <ExternalLink size={12} />
                          Открыть
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-amber-700">
                    Эти мероприятия могут быть связаны с вашим.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  className="shrink-0 p-1 rounded-full text-amber-300 hover:text-amber-600 transition-colors"
                  aria-label="Закрыть"
                >
                  <XIcon size={14} />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── SmartTimingSuggestion ────────────────────────────────────────────────────

interface TimingRecommendation {
  dayOfWeek: string;
  timeOfDay: string;
  score: number;
  expectedApplicants: number;
  reasoning: string;
}

interface TimingSuggestResult {
  recommendations: TimingRecommendation[];
  bestSlot: TimingRecommendation | null;
  insights: string[];
}

async function fetchTimingSuggestions(
  category: string,
  city: string | undefined,
  targetVolunteers: number,
): Promise<TimingSuggestResult> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/scheduling/suggest-timing`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      category,
      city: city || undefined,
      targetVolunteers,
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`suggest-timing: ${res.status}`);
  return res.json();
}

const DAY_LABELS: Record<string, string> = {
  Monday: 'Понедельник',
  Tuesday: 'Вторник',
  Wednesday: 'Среда',
  Thursday: 'Четверг',
  Friday: 'Пятница',
  Saturday: 'Суббота',
  Sunday: 'Воскресенье',
};

const SLOT_LABELS: Record<string, string> = {
  'Morning (9-12)': 'Утро (9-12)',
  'Afternoon (12-16)': 'День (12-16)',
  'Evening (16-20)': 'Вечер (16-20)',
};

type TimingState = 'idle' | 'loading' | 'ready' | 'error';

interface SmartTimingSuggestionProps {
  category: string;
  city: string;
  targetVolunteers: number;
  onSelectSlot: (dayOfWeek: string, timeOfDay: string) => void;
}

function SmartTimingSuggestion({ category, city, targetVolunteers, onSelectSlot }: SmartTimingSuggestionProps) {
  const [state, setState] = useState<TimingState>('idle');
  const [result, setResult] = useState<TimingSuggestResult | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastQueryRef = useRef('');

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const hasEnoughData = category.trim().length > 0 && targetVolunteers > 0;
    if (!hasEnoughData) {
      setState('idle');
      return;
    }

    const queryKey = `${category}|${city}|${targetVolunteers}`;
    if (queryKey === lastQueryRef.current && state === 'ready') return;

    debounceRef.current = setTimeout(async () => {
      setState('loading');
      setSelectedIdx(null);
      lastQueryRef.current = queryKey;
      try {
        const data = await fetchTimingSuggestions(category, city || undefined, targetVolunteers);
        setResult(data);
        setState('ready');
      } catch {
        setState('error');
      }
    }, 800);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [category, city, targetVolunteers]);

  const handleSelect = (idx: number, rec: TimingRecommendation) => {
    setSelectedIdx(idx);
    onSelectSlot(rec.dayOfWeek, rec.timeOfDay);
  };

  if (state === 'idle') return null;

  const top3 = result?.recommendations.slice(0, 3) ?? [];
  const insights = result?.insights ?? [];

  return (
    <AnimatePresence>
      <motion.div
        key="smart-timing"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="mt-6"
      >
        {state === 'loading' && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
            <div className="flex items-center gap-3">
              <Loader2 size={18} className="text-indigo-500 animate-spin" />
              <p className="text-sm font-medium text-indigo-700">
                Анализируем лучшее время для вашего события...
              </p>
            </div>
          </div>
        )}

        {state === 'error' && (
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <p className="text-xs text-stone-500">Не удалось получить рекомендации по времени</p>
          </div>
        )}

        {state === 'ready' && top3.length > 0 && (
          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-violet-50/40 p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center">
                <BarChart3 size={16} className="text-indigo-600" />
              </div>
              <h3 className="text-sm font-bold text-indigo-900">AI-рекомендации по времени</h3>
            </div>

            <div className="space-y-2">
              {top3.map((rec, idx) => {
                const isSelected = selectedIdx === idx;
                const isBest = idx === 0;
                return (
                  <button
                    key={`${rec.dayOfWeek}-${rec.timeOfDay}`}
                    type="button"
                    onClick={() => handleSelect(idx, rec)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-100 ring-2 ring-indigo-200'
                        : 'border-indigo-100 bg-white hover:border-indigo-300 hover:bg-indigo-50/50'
                    }`}
                  >
                    {isBest && (
                      <Star size={14} className="text-amber-500 shrink-0 fill-amber-400" />
                    )}
                    {!isBest && (
                      <Clock size={14} className="text-indigo-400 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold text-stone-800">
                        {DAY_LABELS[rec.dayOfWeek] ?? rec.dayOfWeek}, {SLOT_LABELS[rec.timeOfDay] ?? rec.timeOfDay}
                      </span>
                      <span className="text-xs text-indigo-600 ml-2">
                        ~{rec.expectedApplicants} заявок
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest shrink-0">
                      {Math.round(rec.score)}%
                    </span>
                  </button>
                );
              })}
            </div>

            {insights.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-indigo-400 hover:text-indigo-700 transition-colors"
                >
                  <Lightbulb size={12} />
                  {expanded ? 'Скрыть инсайты' : 'Показать инсайты'}
                  {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>

                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <ul className="mt-3 space-y-2">
                        {insights.map((insight, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-indigo-700">
                            <Lightbulb size={12} className="text-indigo-400 mt-0.5 shrink-0" />
                            <span>{insight}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <p className="mt-3 text-[10px] text-indigo-400">
              Нажмите на слот, чтобы автоматически заполнить дату и время
            </p>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

// ─── FormBuilder ─────────────────────────────────────────────────────────────

const FIELD_TYPE_LABELS: Record<FormField['type'], string> = {
  text: 'Текст',
  textarea: 'Длинный текст',
  checkbox: 'Да / Нет',
  select: 'Выбор из списка',
  number: 'Число',
};

const FIELD_TYPE_BADGE_COLORS: Record<FormField['type'], string> = {
  text: 'bg-blue-50 text-blue-700',
  textarea: 'bg-violet-50 text-violet-700',
  checkbox: 'bg-emerald-50 text-emerald-700',
  select: 'bg-amber-50 text-amber-700',
  number: 'bg-stone-100 text-stone-600',
};

const DEFAULT_FIELDS: { label: string; type: FormField['type'] }[] = [
  { label: 'Мотивация', type: 'textarea' },
  { label: 'Опыт', type: 'textarea' },
];

interface FormBuilderProps {
  fields: FormField[];
  onChange: (fields: FormField[]) => void;
}

function FormBuilder({ fields, onChange }: FormBuilderProps) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<FormField['type']>('text');
  const [newRequired, setNewRequired] = useState(false);
  const [newOptions, setNewOptions] = useState('');
  const [newPlaceholder, setNewPlaceholder] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const handleAdd = () => {
    if (!newLabel.trim()) return;
    const field: FormField = {
      id: `field_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
      label: newLabel.trim(),
      type: newType,
      required: newRequired,
      placeholder: newPlaceholder.trim() || undefined,
      options: newType === 'select' && newOptions.trim()
        ? newOptions.split(',').map((o) => o.trim()).filter(Boolean)
        : undefined,
    };
    onChange([...fields, field]);
    setNewLabel('');
    setNewType('text');
    setNewRequired(false);
    setNewOptions('');
    setNewPlaceholder('');
    setAddOpen(false);
  };

  const handleDelete = (id: string) => {
    onChange(fields.filter((f) => f.id !== id));
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    setDragOverIdx(idx);
  };
  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const updated = [...fields];
    const [moved] = updated.splice(dragIdx, 1);
    updated.splice(targetIdx, 0, moved);
    onChange(updated);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  return (
    <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between group"
      >
        <h2 className="text-2xl font-serif text-stone-900 flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">4</span>
          Анкета заявки
        </h2>
        <span className="text-stone-400 group-hover:text-stone-900 transition-colors">
          {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </span>
      </button>

      {open && (
        <div className="mt-8 space-y-6">
          <p className="text-sm text-stone-500">
            Настройте форму, которую заполнят волонтёры при подаче заявки. Поля «Мотивация» и «Опыт» включены всегда.
          </p>

          {/* Default (locked) fields */}
          <div className="space-y-2">
            {DEFAULT_FIELDS.map((df) => (
              <div
                key={df.label}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-stone-100 bg-stone-50 opacity-70"
              >
                <Lock size={14} className="text-stone-400 shrink-0" />
                <span className="flex-1 text-sm font-medium text-stone-700">{df.label}</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${FIELD_TYPE_BADGE_COLORS[df.type]}`}>
                  {FIELD_TYPE_LABELS[df.type]}
                </span>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">обязательно</span>
              </div>
            ))}
          </div>

          {/* Custom fields list */}
          {fields.length > 0 && (
            <div className="space-y-2">
              {fields.map((field, idx) => (
                <div
                  key={field.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={() => handleDrop(idx)}
                  onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
                  className={`flex items-center gap-3 px-4 py-3 rounded-2xl border transition-all cursor-grab active:cursor-grabbing ${
                    dragOverIdx === idx ? 'border-amber-300 bg-amber-50' : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <GripVertical size={16} className="text-stone-300 shrink-0" />
                  <span className="flex-1 text-sm font-medium text-stone-800 truncate">{field.label}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${FIELD_TYPE_BADGE_COLORS[field.type]}`}>
                    {FIELD_TYPE_LABELS[field.type]}
                  </span>
                  {field.required && (
                    <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest">*</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(field.id)}
                    className="p-1 rounded-full text-stone-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                    aria-label="Удалить поле"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add field panel */}
          {addOpen ? (
            <div className="border border-stone-200 rounded-2xl p-6 space-y-4 bg-stone-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-stone-400 mb-1.5">Название поля</label>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Например: Ваша специальность"
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                  />
                </div>
                <SelectField
                  label="Тип поля"
                  value={newType}
                  onChange={(value) => setNewType(value as FormField['type'])}
                  options={(Object.entries(FIELD_TYPE_LABELS) as [FormField['type'], string][])
                    .map(([value, label]) => ({ value, label }))}
                  buttonClassName="rounded-xl bg-white px-4 py-2.5 pr-10 pl-4 text-sm font-normal border-stone-200 text-stone-800 focus:ring-2 focus:ring-stone-900/10"
                  menuClassName="rounded-xl"
                  labelClassName="mb-1.5 ml-0 tracking-widest"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-stone-400 mb-1.5">Подсказка (placeholder)</label>
                <input
                  type="text"
                  value={newPlaceholder}
                  onChange={(e) => setNewPlaceholder(e.target.value)}
                  placeholder="Необязательно"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                />
              </div>

              {newType === 'select' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-stone-400 mb-1.5">Варианты ответа (через запятую)</label>
                  <input
                    type="text"
                    value={newOptions}
                    onChange={(e) => setNewOptions(e.target.value)}
                    placeholder="Вариант 1, Вариант 2, Вариант 3"
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                  />
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setNewRequired((v) => !v)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${newRequired ? 'bg-stone-900' : 'bg-stone-200'}`}
                  aria-pressed={newRequired}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${newRequired ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </button>
                <span className="text-sm text-stone-700">Обязательное поле</span>
              </div>

              <div className="flex gap-3">
                <Button onClick={handleAdd} disabled={!newLabel.trim()}>
                  Добавить поле
                </Button>
                <Button variant="ghost" onClick={() => setAddOpen(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-2 text-sm font-bold text-stone-500 hover:text-stone-900 transition-colors px-4 py-2 rounded-xl border border-dashed border-stone-200 hover:border-stone-400 w-full justify-center"
            >
              <Plus size={16} />
              Добавить поле
            </button>
          )}

          {/* Preview toggle */}
          {(fields.length > 0) && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setPreview((v) => !v)}
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors"
              >
                {preview ? <EyeOff size={14} /> : <Eye size={14} />}
                {preview ? 'Скрыть превью' : 'Предпросмотр анкеты'}
              </button>

              {preview && (
                <div className="mt-4 border border-stone-100 rounded-2xl p-6 space-y-4 bg-stone-50">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2">Так выглядит анкета для волонтёра</div>
                  {[...DEFAULT_FIELDS.map((df, i) => ({ id: `__default_${i}`, ...df, required: true, placeholder: undefined, options: undefined })), ...fields].map((field) => (
                    <div key={field.id}>
                      <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 mb-1">
                        {field.label}
                        {field.required && <span className="text-red-400 ml-1">*</span>}
                      </label>
                      {field.type === 'textarea' && (
                        <textarea disabled rows={3} placeholder={field.placeholder || ''} className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white resize-none opacity-60" />
                      )}
                      {field.type === 'text' && (
                        <input disabled type="text" placeholder={field.placeholder || ''} className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white opacity-60" />
                      )}
                      {field.type === 'number' && (
                        <input disabled type="number" placeholder={field.placeholder || ''} className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white opacity-60" />
                      )}
                      {field.type === 'checkbox' && (
                        <div className="flex items-center gap-2">
                          <input disabled type="checkbox" className="w-4 h-4 rounded opacity-60" />
                          <span className="text-sm text-stone-500">{field.label}</span>
                        </div>
                      )}
                      {field.type === 'select' && (
                        <select disabled className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white opacity-60">
                          <option value="">Выберите...</option>
                          {field.options?.map((opt) => <option key={opt}>{opt}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const CreateEventPage = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { createOpportunity, updateOpportunity, opportunities, currentUser, orgMembers } = useAppStore();
    const { t } = useTranslation();
    const editing = Boolean(id);
    const existing = useMemo(() => (editing ? opportunities.find((o) => o.id === id) ?? null : null), [editing, id, opportunities]);
    const orgId = currentUser ? (orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`) : '';

    // Form State
    const [title, setTitle] = useState(existing?.title ?? '');
    const [description, setDescription] = useState(existing?.description ?? '');
    const [date, setDate] = useState(existing?.date ?? '');
    const [location, setLocation] = useState(existing?.location ?? '');
    const [category, setCategory] = useState(normalizeEventCategory(existing?.category));
    const [type, setType] = useState(existing?.type === OpportunityType.REMOTE ? 'Онлайн / Удаленно' : existing?.type === OpportunityType.LONG_TERM ? 'Долгосрочный проект' : 'Офлайн мероприятие');
    const [lat, setLat] = useState(existing?.geo ? String(existing.geo.lat) : '');
    const [lng, setLng] = useState(existing?.geo ? String(existing.geo.lng) : '');
    const [formErrors, setFormErrors] = useState<{ field?: string; message: string }[]>([]);
    const [targetVolunteers] = useState(20);

    // --- Application Form Builder ---
    const [customFields, setCustomFields] = useState<FormField[]>(
      existing?.formSchema?.fields ?? [],
    );

    // --- AI Tag Suggestions ---
    const [suggestionState, setSuggestionState] = useState<SuggestionState>('idle');
    const [suggestions, setSuggestions] = useState<TagSuggestions | null>(null);
    const [activeTags, setActiveTags] = useState<string[]>(existing?.tags ?? []);
    const [dismissed, setDismissed] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const triggerSuggestions = useCallback(
        (t: string, d: string) => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
            if (t.length <= 10 || d.length <= 30) return;
            debounceRef.current = setTimeout(async () => {
                setDismissed(false);
                setSuggestionState('loading');
                try {
                    const result = await fetchTagSuggestions(t, d);
                    setSuggestions(result);
                    setSuggestionState('ready');
                } catch {
                    setSuggestionState('error');
                }
            }, 900);
        },
        [],
    );

    useEffect(() => {
        if (!editing || !existing) return;
        setTitle(existing.title ?? '');
        setDescription(existing.description ?? '');
        setDate(existing.date ?? '');
        setLocation(existing.location ?? '');
        setCategory(normalizeEventCategory(existing.category));
        setType(existing.type === OpportunityType.REMOTE ? 'Онлайн / Удаленно' : existing.type === OpportunityType.LONG_TERM ? 'Долгосрочный проект' : 'Офлайн мероприятие');
        setLat(existing.geo ? String(existing.geo.lat) : '');
        setLng(existing.geo ? String(existing.geo.lng) : '');
        setActiveTags(existing.tags ?? []);
        setCustomFields(existing.formSchema?.fields ?? []);
    }, [editing, existing?.id]);

    useEffect(() => {
        if (!dismissed) {
            triggerSuggestions(title, description);
        }
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [title, description, dismissed, triggerSuggestions]);

    const handleToggleTag = (tag: string) => {
        setActiveTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
        );
    };

    const handleToggleCategory = (cat: string) => {
        setCategory(normalizeEventCategory(cat));
    };

    const handleAddAll = () => {
        if (!suggestions) return;
        if (suggestions.categories.length > 0) {
            setCategory(normalizeEventCategory(suggestions.categories[0]));
        }
        setActiveTags((prev) => {
            const next = new Set(prev);
            suggestions.tags.forEach((t) => next.add(t));
            return Array.from(next);
        });
    };

    const handleDismiss = () => {
        setDismissed(true);
        setSuggestionState('idle');
    };

    const handleTimingSlotSelect = useCallback((dayOfWeek: string, timeOfDay: string) => {
        const dayMap: Record<string, number> = {
            Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3,
            Thursday: 4, Friday: 5, Saturday: 6,
        };
        const hourMap: Record<string, number> = {
            'Morning (9-12)': 10,
            'Afternoon (12-16)': 14,
            'Evening (16-20)': 18,
        };
        const targetDay = dayMap[dayOfWeek] ?? 6;
        const targetHour = hourMap[timeOfDay] ?? 10;
        const now = new Date();
        const currentDay = now.getDay();
        let daysAhead = targetDay - currentDay;
        if (daysAhead <= 0) daysAhead += 7;
        const target = new Date(now.getTime() + daysAhead * 86400000);
        const day = target.getDate();
        const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
        const month = months[target.getMonth()];
        setDate(`${day} ${month}, ${targetHour}:00`);
    }, []);

    const handlePublish = async () => {
        const typeNormalized = type.trim();
        const mappedType =
            typeNormalized === 'Онлайн / Удаленно'
                ? OpportunityType.REMOTE
                : typeNormalized === 'Долгосрочный проект'
                    ? OpportunityType.LONG_TERM
                    : typeNormalized === 'Сбор средств'
                        ? OpportunityType.REMOTE
                        : OpportunityType.EVENT;

        if (!title || !description) {
            toast.error(t('toast.requiredFields'), { title: t('toast.formCheckTitle') });
            return;
        }

        if (mappedType !== OpportunityType.REMOTE && !location.trim()) {
            toast.error('Укажите адрес/место проведения.', { title: t('toast.formCheckTitle') });
            return;
        }

        const latStr = lat.trim();
        const lngStr = lng.trim();
        const hasCoords = latStr.length > 0 || lngStr.length > 0;
        let geo: Opportunity['geo'] | undefined = undefined;
        if (mappedType !== OpportunityType.REMOTE && hasCoords) {
            const latNum = Number(latStr);
            const lngNum = Number(lngStr);
            const ok =
                Number.isFinite(latNum) &&
                Number.isFinite(lngNum) &&
                Math.abs(latNum) <= 90 &&
                Math.abs(lngNum) <= 180;
            if (!ok) {
                toast.error('Координаты должны быть числами: широта (-90..90), долгота (-180..180).', { title: t('toast.formCheckTitle') });
                return;
            }
            geo = { lat: latNum, lng: lngNum };
        }

        if (editing) {
            if (!existing) {
                toast.error(t('details.notFoundDesc'));
                return;
            }
            if (currentUser && currentUser.id !== existing.organizerId) {
                toast.error(t('common.accessDenied'));
                return;
            }
            const res = await updateOpportunity(existing.id, {
                title: title.trim(),
                description: description.trim(),
                date: date.trim() || "Скоро",
                location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
                type: mappedType,
                category,
                tags: activeTags.length > 0 ? activeTags : [category, type],
                geo,
                isDraft: false,
                formSchema: { fields: customFields },
            });
            if ('error' in res) {
                setFormErrors(parseFormError(res.error));
                return;
            }
            setFormErrors([]);
            toast.success(t('toast.publishedDemo'), { title: t('common.save') });
            navigate('/my-initiatives');
            return;
        }

        setFormErrors([]);
        const res = await createOpportunity({
            organizerId: currentUser?.id || 'org_unknown',
            organizationId: orgId,
            title: title.trim(),
            organization: currentUser?.name || "Новая Организация",
            orgIsVerified: false,
            orgAvgRating: null,
            orgReviewCount: 0,
            location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
            date: date.trim() || "Скоро",
            type: mappedType,
            description: description.trim(),
            imageUrl: '/placeholder.svg',
            category,
            spotsTotal: 20,
            tags: activeTags.length > 0 ? activeTags : [category, type],
            geo,
            isDraft: false,
            formSchema: { fields: customFields },
        });
        if ('error' in res) {
            setFormErrors(parseFormError(res.error));
            return;
        }
        setFormErrors([]);
        toast.success(t('toast.publishedDemo'), { title: t('toast.publishSuccessTitle') });
        navigate('/my-initiatives');
    };

    const handleSaveDraft = async () => {
        if (!title.trim()) {
            toast.error(t('toast.requiredFields'), { title: t('toast.formCheckTitle') });
            return;
        }
        const typeNormalized = type.trim();
        const mappedType =
            typeNormalized === 'Онлайн / Удаленно'
                ? OpportunityType.REMOTE
                : typeNormalized === 'Долгосрочный проект'
                    ? OpportunityType.LONG_TERM
                    : OpportunityType.EVENT;

        if (editing && existing) {
            const res = await updateOpportunity(existing.id, {
                title: title.trim(),
                description: description.trim(),
                date: date.trim() || "Скоро",
                location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
                type: mappedType,
                category,
                tags: activeTags.length > 0 ? activeTags : [category, type],
                geo: undefined,
                isDraft: true,
                formSchema: { fields: customFields },
            });
            if ('error' in res) {
                setFormErrors(parseFormError(res.error));
                return;
            }
            setFormErrors([]);
            toast.success(t('createEvent.draftSaved'), { title: t('common.save') });
            navigate('/my-initiatives');
            return;
        }

        setFormErrors([]);
        const res = await createOpportunity({
            organizerId: currentUser?.id || 'org_unknown',
            organizationId: orgId,
            title: title.trim(),
            organization: currentUser?.name || "Новая Организация",
            orgIsVerified: false,
            orgAvgRating: null,
            orgReviewCount: 0,
            location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
            date: date.trim() || "Скоро",
            type: mappedType,
            description: description.trim() || '',
            imageUrl: '/placeholder.svg',
            category: category || 'other',
            spotsTotal: 1,
            tags: activeTags.length > 0 ? activeTags : [category, type],
            geo: undefined,
            isDraft: true,
            formSchema: { fields: customFields },
        });
        if ('error' in res) {
            setFormErrors(parseFormError(res.error));
            return;
        }
        setFormErrors([]);
        toast.success(t('createEvent.draftSaved'), { title: t('common.save') });
        navigate('/my-initiatives');
    };

    return (
        <PageContainer>
            <div className="max-w-6xl mx-auto mb-20">
                <div className="mb-12">
                    <Link to="/org" className="text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 mb-4 block transition-colors">← Вернуться в панель организатора</Link>
                    <h1 className="text-5xl md:text-6xl font-serif text-stone-900 mb-4 tracking-tight">{editing ? t('createEvent.editTitle') : t('createEvent.createTitle')}</h1>
                    <p className="text-stone-500 font-light text-xl max-w-2xl">Заполните детали, чтобы найти единомышленников для вашего доброго дела.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    {/* Left: Form */}
                    <div className="lg:col-span-8 space-y-10">
                        {/* Section 1: Basics */}
                        <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">1</span>
                                Основная информация
                            </h2>

                            <TextField
                                label="Название события"
                                icon={Calendar}
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Например: Уборка пляжа «Солнечный»"
                                className="text-xl font-serif py-4 placeholder:italic"
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <SelectField 
                                    label="Категория"
                                    value={category}
                                    onChange={setCategory}
                                    options={CREATE_EVENT_CATEGORY_OPTIONS}
                                    icon={Layers}
                                />
                                <SelectField 
                                    label="Тип участия"
                                    value={type}
                                    onChange={setType}
                                    options={['Офлайн мероприятие', 'Онлайн / Удаленно', 'Долгосрочный проект', 'Сбор средств']}
                                    icon={Users}
                                />
                            </div>
                        </div>

                        {/* Section 2: Details */}
                        <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">2</span>
                                Детали и логистика
                            </h2>

                            <TextAreaField
                                label="Описание"
                                icon={AlignLeft}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="h-48"
                                placeholder="Опишите цель, задачи волонтеров и что они получат взамен..."
                            />

                            <DuplicateWarning title={title} description={description} />

                            <TagSuggestionPanel
                                state={dismissed ? 'idle' : suggestionState}
                                suggestions={suggestions}
                                activeTags={activeTags}
                                activeCategories={[category]}
                                onToggleTag={handleToggleTag}
                                onToggleCategory={handleToggleCategory}
                                onAddAll={handleAddAll}
                                onDismiss={handleDismiss}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <TextField
                                    label="Дата и время"
                                    icon={Calendar}
                                    type="text"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    placeholder="12 Окт, 10:00"
                                    className="py-4 rounded-2xl"
                                />
                                <TextField
                                    label="Место проведения"
                                    icon={MapPin}
                                    type="text"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="Адрес или ссылка"
                                    className="py-4 rounded-2xl"
                                />
                            </div>

                            {type !== 'Онлайн / Удаленно' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <TextField
                                        label="Широта (опционально)"
                                        icon={MapPin}
                                        type="text"
                                        value={lat}
                                        onChange={(e) => setLat(e.target.value)}
                                        placeholder="Например: 55.751244"
                                        className="py-4 rounded-2xl"
                                    />
                                    <TextField
                                        label="Долгота (опционально)"
                                        icon={MapPin}
                                        type="text"
                                        value={lng}
                                        onChange={(e) => setLng(e.target.value)}
                                        placeholder="Например: 37.618423"
                                        className="py-4 rounded-2xl"
                                    />
                                </div>
                            )}

                            <SmartTimingSuggestion
                                category={category}
                                city={location}
                                targetVolunteers={targetVolunteers}
                                onSelectSlot={handleTimingSlotSelect}
                            />
                        </div>
                        
                        {/* Section 3: Media */}
                         <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">3</span>
                                Визуализация
                            </h2>
                            <div>
                                <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">Обложка мероприятия</label>
                                <div className="border-2 border-dashed border-stone-200 rounded-[2rem] h-64 flex flex-col items-center justify-center text-stone-400 hover:border-amber-400 hover:bg-amber-50/10 hover:text-stone-600 transition-all cursor-pointer bg-stone-50 group">
                                    <div className="w-16 h-16 bg-white rounded-full border border-stone-200 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:border-amber-200 group-hover:text-amber-600 transition-all shadow-sm">
                                        <ImageIcon size={28} />
                                    </div>
                                    <span className="text-sm font-bold">Перетащите изображение</span>
                                    <span className="text-xs mt-2 opacity-60">или нажмите для загрузки</span>
                                </div>
                            </div>
                        </div>

                        {/* Section 4: Application Form Builder */}
                        <FormBuilder fields={customFields} onChange={setCustomFields} />

                        <FormError errors={formErrors} className="mb-4" />
                        <div className="flex flex-wrap justify-end gap-4 pt-4">
                            <Button variant="ghost" className="px-10 py-5 text-stone-500 font-bold uppercase tracking-wider text-xs" onClick={() => navigate(-1)}>
                                {t('common.cancel')}
                            </Button>
                            <Button variant="secondary" onClick={handleSaveDraft}>
                                {editing && existing?.isDraft ? t('createEvent.saveDraft') : t('createEvent.saveAsDraft')}
                            </Button>
                            <Button className="px-12 py-5 rounded-2xl shadow-xl shadow-stone-900/10 hover:-translate-y-1 active:translate-y-0" onClick={handlePublish}>
                                {editing && existing?.isDraft ? t('createEvent.publish') : t('createEvent.publishButton')} <ArrowRight size={20} />
                            </Button>
                        </div>
                    </div>

                    {/* Right: Tips (Sticky) */}
                    <div className="lg:col-span-4 space-y-6">
                        <div className="sticky top-32 space-y-6">
                            <div className="bg-amber-50/80 backdrop-blur p-8 rounded-[2.5rem] border border-amber-100 shadow-sm">
                                <div className="w-14 h-14 bg-white text-amber-500 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                                    <Sparkles size={28} />
                                </div>
                                <h3 className="text-2xl font-serif font-bold text-amber-900 mb-4">Советы по заполнению</h3>
                                <ul className="space-y-4 text-sm text-amber-900/70 leading-relaxed font-medium">
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Используйте яркий, призывающий к действию заголовок.</span>
                                    </li>
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Четко опишите, что нужно делать. Прозрачность повышает доверие.</span>
                                    </li>
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Добавьте качественное фото. Это лицо вашего проекта.</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </PageContainer>
    )
}

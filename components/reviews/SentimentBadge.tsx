import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface Props {
  label: string;
  score: number | null;
  reviewCount: number;
  compact?: boolean;
}

const CONFIG: Record<string, { icon: typeof TrendingUp; bg: string; text: string; label: string }> = {
  positive: {
    icon: TrendingUp,
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    label: 'Позитивные отзывы',
  },
  neutral: {
    icon: Minus,
    bg: 'bg-stone-50 border-stone-200',
    text: 'text-stone-600',
    label: 'Смешанные отзывы',
  },
  negative: {
    icon: TrendingDown,
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-600',
    label: 'Негативные отзывы',
  },
  no_reviews: {
    icon: Minus,
    bg: 'bg-stone-50 border-stone-200',
    text: 'text-stone-400',
    label: 'По этой инициативе пока нет отзывов',
  },
};

export function SentimentBadge({ label, score, reviewCount, compact = false }: Props) {
  const cfg = CONFIG[label] ?? CONFIG.neutral;
  const Icon = cfg.icon;

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${cfg.bg} ${cfg.text}`}
      >
        <Icon size={11} />
        {score !== null ? `${Math.round(score * 100)}%` : '—'}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm ${cfg.bg} ${cfg.text}`}
    >
      <Icon size={15} />
      <span className="font-medium">{cfg.label}</span>
      {score !== null && <span className="opacity-70">{Math.round(score * 100)}%</span>}
      {reviewCount > 0 && (
        <span className="opacity-50 text-xs">
          {reviewCount} {reviewCount === 1 ? 'отзыв' : reviewCount < 5 ? 'отзыва' : 'отзывов'}
        </span>
      )}
    </motion.div>
  );
}

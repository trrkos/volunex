import React from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { BadgeItem as BadgeItemType } from '../../api';

const COLOR_CLASSES: Record<string, string> = {
  green: 'bg-green-50 border-green-200 shadow-sm',
  emerald: 'bg-emerald-50 border-emerald-200 shadow-sm',
  yellow: 'bg-yellow-50 border-yellow-200 shadow-sm',
  blue: 'bg-blue-50 border-blue-200 shadow-sm',
  orange: 'bg-orange-50 border-orange-200 shadow-sm',
  red: 'bg-red-50 border-red-200 shadow-sm',
  gold: 'bg-amber-50 border-amber-200 shadow-sm',
  indigo: 'bg-indigo-50 border-indigo-200 shadow-sm',
  violet: 'bg-violet-50 border-violet-200 shadow-sm',
  pink: 'bg-pink-50 border-pink-200 shadow-sm',
  purple: 'bg-purple-50 border-purple-200 shadow-sm',
  teal: 'bg-teal-50 border-teal-200 shadow-sm',
};

function getColorClasses(color: string, earned: boolean): string {
  if (!earned) return 'bg-stone-100 border border-stone-200 opacity-40';
  const base = COLOR_CLASSES[color] ?? COLOR_CLASSES.blue;
  return `border ${base}`;
}

export interface BadgeProps {
  badge: BadgeItemType;
  size?: 'sm' | 'lg';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ badge, size = 'lg', className }) => {
  const earned = badge.earned;
  const colorClasses = getColorClasses(badge.color, earned);
  const isNew = badge.isNew && earned;

  if (size === 'sm') {
    return (
      <motion.span
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className={cn(
          'inline-flex items-center justify-center w-9 h-9 rounded-full border-2 text-lg shrink-0 transition-transform hover:scale-105',
          colorClasses,
          isNew && 'animate-pulse ring-2 ring-offset-2 ring-violet-400',
          className,
        )}
        title={`${badge.name}: ${badge.description}`}
      >
        {earned ? (
          badge.emoji
        ) : (
          <Lock className="w-4 h-4 text-stone-400" aria-hidden />
        )}
      </motion.span>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25 }}
      className={cn(
        'rounded-2xl border p-5 text-center transition-all hover:scale-[1.02]',
        colorClasses,
        isNew && 'ring-2 ring-offset-2 ring-violet-400 animate-pulse',
        className,
      )}
    >
      <div className="text-4xl mb-2">
        {earned ? badge.emoji : <Lock className="w-8 h-8 mx-auto text-stone-400" aria-hidden />}
      </div>
      <div className={cn('font-semibold text-stone-900', !earned && 'text-stone-500')}>
        {badge.name}
      </div>
      <div className="mt-1 text-xs text-stone-600 line-clamp-2 min-h-[2rem]">
        {badge.description}
      </div>
      {earned && badge.earnedAt && (
        <div className="mt-2 text-[11px] text-stone-500">
          {new Date(badge.earnedAt).toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </div>
      )}
    </motion.div>
  );
};

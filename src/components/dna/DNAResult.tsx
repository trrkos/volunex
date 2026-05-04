import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAuthHeaders } from '../../../api';

interface DNABadge {
  type: string;
  emoji: string;
  title: string;
}

const TYPE_BG: Record<string, string> = {
  LEADER: 'bg-amber-100 text-amber-800',
  EXECUTOR: 'bg-blue-100 text-blue-800',
  CREATOR: 'bg-pink-100 text-pink-800',
  ORGANIZER: 'bg-emerald-100 text-emerald-800',
  MEDIATOR: 'bg-violet-100 text-violet-800',
};

const SIZE_CLASSES: Record<string, { badge: string; text: string }> = {
  sm: { badge: 'px-2 py-0.5 rounded-lg', text: 'text-[10px] font-bold' },
  md: { badge: 'px-3 py-1 rounded-xl', text: 'text-xs font-bold' },
  lg: { badge: 'px-4 py-2 rounded-2xl', text: 'text-sm font-bold' },
};

interface DNAResultProps {
  userId: string;
  size?: 'sm' | 'md' | 'lg';
}

export const DNAResult: React.FC<DNAResultProps> = ({ userId, size = 'md' }) => {
  const { t } = useTranslation();
  const [badge, setBadge] = useState<DNABadge | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').toString().replace(/\/+$/, '');
    fetch(`${baseUrl}/dna/profile/${userId}`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((data) => {
        if (!cancelled && data) setBadge(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [userId]);

  if (loading || !badge) return null;

  const s = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
  const bg = TYPE_BG[badge.type] ?? 'bg-stone-100 text-stone-800';
  const title = t(`dna.types.${badge.type}`, { defaultValue: badge.title });

  return (
    <div className={`inline-flex items-center ${bg} ${s.badge}`} title={`${t('dna.title')}: ${title}`}>
      <span className={s.text}>{title}</span>
    </div>
  );
};

import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getApiClient } from '../api';
import type { BadgeItem } from '../api';
import { useAppStore } from '../store';
import { Badge } from './ui/Badge';
import { PageContainer } from './ui/Layouts';
import { SkeletonCard } from './ui';

const CATEGORY_ORDER = ['first_steps', 'activity', 'diversity', 'excellence', 'special'];

export const AchievementsPage: React.FC = () => {
  const { t } = useTranslation();
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  const categoryLabel = (cat: string) => t(`achievementsPage.categories.${cat}`, cat);

  useEffect(() => {
    let cancelled = false;
    const api = getApiClient();
    api
      .getMyBadges()
      .then((data) => {
        if (!cancelled) setBadges(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (badges.length === 0) return;
    getApiClient().markBadgesSeen().then(() => {
      useAppStore.getState().setNewBadgeCount(0);
    }).catch(() => {});
  }, [badges.length]);

  const earnedCount = useMemo(() => badges.filter((b) => b.earned).length, [badges]);
  const newBadges = useMemo(() => badges.filter((b) => b.earned && b.isNew), [badges]);
  const filteredBadges = useMemo(() => {
    if (filter === 'all') return badges;
    return badges.filter((b) => b.category === filter);
  }, [badges, filter]);

  const progressPct = badges.length > 0 ? (earnedCount / badges.length) * 100 : 0;

  if (loading) {
    return (
      <PageContainer>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-stone-900 flex items-center gap-3">
          <Trophy className="text-amber-500" size={36} />
          {t('achievementsPage.title')}
        </h1>
        <p className="mt-2 text-stone-600">
          {t('achievementsPage.subtitle', { earned: earnedCount, total: badges.length })}
        </p>
      </div>

      <div className="mb-6">
        <div className="h-3 rounded-full bg-stone-200 overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-600"
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </div>
        <div className="mt-2 text-sm text-stone-500 tabular-nums">
          {earnedCount} / {badges.length}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
            filter === 'all'
              ? 'bg-stone-900 text-white'
              : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          {t('achievementsPage.filterAll')}
        </button>
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              filter === cat
                ? 'bg-stone-900 text-white'
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            {categoryLabel(cat)}
          </button>
        ))}
      </div>

      {newBadges.length > 0 && filter === 'all' && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
            <Sparkles className="text-amber-500" size={20} />
            {t('achievementsPage.newSection')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            <AnimatePresence>
              {newBadges.map((badge, i) => (
                <motion.div
                  key={badge.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <Badge badge={badge} size="lg" />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <AnimatePresence mode="wait">
          {filteredBadges.length === 0 ? (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full text-stone-500 py-8 text-center"
            >
              {t('achievementsPage.empty')}
            </motion.p>
          ) : (
            filteredBadges.map((badge, i) => (
              <motion.div
                key={badge.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
              >
                <Badge badge={badge} size="lg" />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </PageContainer>
  );
};

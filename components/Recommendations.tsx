import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Info, MapPin, ArrowRight, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, toast } from './ui';
import { useAppStore } from '../store';
import { getVolunteerOpportunityMatch } from '../utils/matching';
import type { Opportunity } from '../types';
import { UserRole } from '../types';

export const RecommendationsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser, opportunities, listOpportunities } = useAppStore();
  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (opportunities.length > 0) {
      setLoaded(true);
      return;
    }
    setIsLoading(true);
    listOpportunities({ page: { limit: 48, cursor: null } })
      .then((res) => {
        if (cancelled) return;
        setLoaded(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [listOpportunities, opportunities.length]);

  const canSee = (o: Opportunity) => {
    const canSeeHidden = currentUser?.role === UserRole.ADMIN || currentUser?.id === o.organizerId;
    if (o.isHidden && !canSeeHidden) return false;
    const canSeeArchived = currentUser?.role === UserRole.ADMIN || currentUser?.id === o.organizerId;
    if (o.isArchived && !canSeeArchived) return false;
    return !o.isClosed;
  };

  const recommended = useMemo(() => {
    const list = opportunities.filter(canSee);
    if (!currentUser) return [];
    return list
      .map((opp) => ({
        opp,
        ...getVolunteerOpportunityMatch(currentUser, opp),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [opportunities, currentUser]);

  const isGuest = !currentUser;
  const showEmpty = loaded && (isGuest || recommended.length === 0);

  const homePath = currentUser?.role === UserRole.ORGANIZER ? '/org' : currentUser?.role === UserRole.VOLUNTEER ? '/app' : '/opportunities';

  return (
    <PageContainer>
      {currentUser && (
        <Link
          to={homePath}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
        >
          <ArrowLeft size={16} />
          {t('nav.dashboard')}
        </Link>
      )}
      <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
            {t('pages.recommendations.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-stone-600 text-lg font-light leading-relaxed">
            {t('pages.recommendations.subtitle')}
          </p>
        </div>
        <Link
          to="/opportunities"
          className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-stone-200 bg-white text-stone-700 font-medium hover:bg-stone-50 hover:border-stone-300 transition-colors"
        >
          {t('nav.catalog')}
          <ArrowRight size={18} />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {isLoading && (
            <div className="py-16 text-center text-stone-500">{t('common.loading')}</div>
          )}

          {!isLoading && isGuest && (
            <div className="bg-white rounded-[2rem] border border-stone-200 p-10 shadow-sm">
              <EmptyState
                icon={Sparkles}
                title={t('pages.recommendations.emptyGuest')}
                description={t('pages.recommendations.emptyGuestDesc')}
                action={
                  <Button variant="primary" onClick={() => navigate('/login')}>
                    {t('nav.login')}
                  </Button>
                }
              />
            </div>
          )}

          {!isLoading && !isGuest && recommended.length === 0 && loaded && (
            <div className="bg-white rounded-[2rem] border border-stone-200 p-10 shadow-sm">
              <EmptyState
                icon={Sparkles}
                title={t('pages.recommendations.emptyTitle')}
                description={t('pages.recommendations.emptyDesc')}
                action={
                  <Button variant="secondary" onClick={() => toast.info(t('pages.recommendations.demoToast'))}>
                    <Info size={18} />
                    {t('pages.recommendations.howItWorks')}
                  </Button>
                }
              />
            </div>
          )}

          {!isLoading && !isGuest && recommended.length > 0 && (
            <>
              <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-6">
                {t('match.forYou')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <AnimatePresence>
                  {recommended.map(({ opp, score, reasonKey }, index) => (
                    <motion.article
                      key={opp.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05, duration: 0.35 }}
                      onClick={() => navigate(`/opportunities/${opp.id}`)}
                      className="group bg-white rounded-[2rem] border border-stone-200 overflow-hidden flex flex-col h-full hover:shadow-xl hover:shadow-stone-200/50 hover:border-stone-300 transition-all duration-300 cursor-pointer"
                    >
                      <div className="relative h-44 overflow-hidden">
                        <img
                          src={opp.imageUrl}
                          alt={opp.title}
                          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/50 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                          <span className="px-2.5 py-1 bg-white/95 backdrop-blur text-[10px] font-bold text-stone-900 uppercase tracking-wider rounded-full border border-white/50">
                            {opp.category}
                          </span>
                          <span className="px-2.5 py-1.5 bg-amber-500 text-white text-[11px] font-bold rounded-full shadow-sm tabular-nums">
                            {score}%
                          </span>
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-grow">
                        <p className="text-xs text-amber-700 font-medium mb-2 line-clamp-2">
                          {t(reasonKey)}
                        </p>
                        <h3 className="text-lg font-serif text-stone-900 leading-snug mb-2 group-hover:text-amber-700 transition-colors line-clamp-2">
                          {opp.title}
                        </h3>
                        <div className="flex items-center text-xs text-stone-500 gap-1.5 mb-4">
                          <MapPin size={12} className="shrink-0 text-stone-400" />
                          <span className="truncate">{opp.location}</span>
                        </div>
                        <div className="mt-auto pt-4 border-t border-stone-100 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            {opp.organization}
                          </span>
                          <span className="w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center text-stone-400 group-hover:bg-stone-900 group-hover:text-white group-hover:border-stone-900 transition-all">
                            <ArrowRight size={14} />
                          </span>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            </>
          )}
        </div>

        <div className="bg-stone-50 rounded-[2rem] border border-stone-200 p-8 h-fit">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            {t('pages.recommendations.explainabilityTitle')}
          </div>
          <ul className="mt-4 space-y-3 text-sm text-stone-600">
            {(t('pages.recommendations.explainabilityBullets', { returnObjects: true }) as string[]).map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-stone-400 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </PageContainer>
  );
};

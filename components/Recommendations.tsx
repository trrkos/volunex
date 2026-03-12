/* eslint-disable react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Info, MapPin, ArrowRight, ArrowLeft, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, toast } from './ui';
import { useAppStore } from '../store';
import { getApiErrorMessage } from '../utils/apiError';
import { UserRole } from '../types';

export const RecommendationsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser, listRecommendations } = useAppStore();
  const [items, setItems] = useState<Array<{
    opportunity: { id: string; title: string; organization: string; location: string; category: string; imageUrl: string };
    reason: string;
    mlScore?: number | null;
    mlReasons?: string[];
    mlAlgorithm?: string | null;
    bertScore?: number | null;
    cfScore?: number | null;
    sentimentBoost?: number;
  }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!currentUser) {
      setLoaded(true);
      setItems([]);
      return;
    }
    setIsLoading(true);
    listRecommendations({ limit: 12 })
      .then((res) => {
        if (cancelled) return;
        setLoaded(true);
        if (res.ok === true) setItems(res.result.items);
        else toast.error(getApiErrorMessage(t, res.error));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [currentUser?.id, listRecommendations, t]);

  const isGuest = !currentUser;
  const recommended = items;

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
                  {recommended.map(({ opportunity: opp, reason: reasonKey, mlScore, mlReasons, mlAlgorithm, bertScore, cfScore, sentimentBoost }, index) => (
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
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-grow">
                        <p className="text-xs text-amber-700 font-medium mb-2 line-clamp-2">
                          {t(reasonKey)}
                        </p>
                        <h3 className="text-lg font-serif text-stone-900 leading-snug mb-2 group-hover:text-amber-700 transition-colors line-clamp-2">
                          {opp.title}
                        </h3>
                        {mlAlgorithm && (
                          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                            {mlScore !== null && mlScore !== undefined && (
                              <div
                                className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                                  mlAlgorithm === 'hybrid'
                                    ? 'bg-indigo-50 border border-indigo-200 text-indigo-700'
                                    : 'bg-violet-50 border border-violet-200 text-violet-700'
                                }`}
                              >
                                {mlAlgorithm === 'hybrid' ? '⚡' : '🧠'}
                                {Math.round((mlScore ?? 0) * 100)}% совпадение
                              </div>
                            )}
                            <div className="text-xs text-gray-400">
                              {mlAlgorithm === 'hybrid' && 'BERT + CF'}
                              {mlAlgorithm === 'bert_only' && 'Нейросеть'}
                              {mlAlgorithm === 'cf_only' && 'По поведению'}
                              {mlAlgorithm === 'rules_only' && 'По параметрам'}
                            </div>
                          </div>
                        )}
                        {mlAlgorithm === 'hybrid' &&
                          bertScore !== null &&
                          cfScore !== null && (
                            <div className="flex items-center gap-3 mt-1.5">
                              <div className="flex items-center gap-1">
                                <div className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                                <span className="text-xs text-gray-400">
                                  Семантика {Math.round((bertScore ?? 0) * 100)}%
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                                <span className="text-xs text-gray-400">
                                  Поведение {Math.round((cfScore ?? 0) * 100)}%
                                </span>
                              </div>
                            </div>
                          )}
                        {sentimentBoost != null && sentimentBoost > 0 && (
                          <div className="flex items-center gap-1 text-xs text-emerald-600 mt-1.5">
                            <TrendingUp size={11} />
                            +{Math.round(sentimentBoost * 100)}% за отзывы
                          </div>
                        )}
                        {mlReasons && mlReasons.length > 0 && (
                          <ul className="mt-2 space-y-0.5">
                            {mlReasons.map((reason, i) => (
                              <li key={i} className="text-xs text-gray-500 flex items-start gap-1">
                                <span className="text-indigo-400 mt-0.5">•</span>
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="flex items-center text-xs text-stone-500 gap-1.5 mb-4 mt-2">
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

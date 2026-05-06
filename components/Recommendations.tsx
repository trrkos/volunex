/* eslint-disable react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Info, MapPin, ArrowRight, ArrowLeft, TrendingUp, Tag, Brain, Users, ChevronDown, ChevronUp, Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, SkeletonCard, toast } from './ui';
import { useAppStore } from '../store';
import { getApiErrorMessage } from '../utils/apiError';
import { UserRole } from '../types';
import { getCategoryLabel } from '../utils/categoryLabels';
import { getVisibleMlReasons } from '../utils/mlReasons';

interface ReasonDetail {
  type: string;
  label: string;
  km?: number;
  similarity_pct?: number;
}

interface WhyCardProps {
  mlAlgorithm?: string | null;
  mlScore?: number | null;
  bertScore?: number | null;
  cfScore?: number | null;
  sentimentBoost?: number;
  mlReasons?: string[];
  reasonDetails?: ReasonDetail[];
}

const WhyCard: React.FC<WhyCardProps> = ({ mlAlgorithm, mlScore, bertScore, cfScore, sentimentBoost, mlReasons, reasonDetails }) => {
  const [open, setOpen] = useState(false);
  const visibleMlReasons = getVisibleMlReasons(mlReasons);

  const algorithmLabel =
    mlAlgorithm === 'hybrid' ? 'BERT + CF + Правила'
    : mlAlgorithm === 'bert_only' ? 'Нейросеть (BERT)'
    : mlAlgorithm === 'cf_only' ? 'По поведению (CF)'
    : mlAlgorithm === 'rules_only' ? 'По параметрам'
    : null;

  const geoDetail = reasonDetails?.find((d) => d.type === 'geo_distance');
  const affinityDetail = reasonDetails?.find((d) => d.type === 'review_affinity');
  const hasDetails = !!(bertScore != null || cfScore != null || (sentimentBoost != null && sentimentBoost > 0) || visibleMlReasons.length > 0 || geoDetail || affinityDetail);

  if (!algorithmLabel && !hasDetails) return null;

  return (
    <div className="mt-3 rounded-2xl border border-stone-100 dark:border-gray-600 bg-stone-50 dark:bg-gray-700 text-xs overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-stone-500 dark:text-gray-400 hover:text-stone-800 dark:hover:text-gray-200 transition-colors"
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
      >
        <span className="font-semibold flex items-center gap-1.5">
          <Sparkles size={12} className="text-indigo-400" />
          Почему это рекомендовано?
        </span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-2 border-t border-stone-100 dark:border-gray-600 pt-2">
          {algorithmLabel && mlScore != null && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700">
                {mlAlgorithm === 'hybrid' ? '⚡' : '🧠'} {Math.min(99, Math.round(mlScore * 100))}% релевантность
              </span>
              <span className="text-stone-400 dark:text-gray-500">{algorithmLabel}</span>
            </div>
          )}

          {mlAlgorithm === 'hybrid' && bertScore != null && (
            <div className="flex items-center gap-2">
              <Brain size={12} className="text-violet-400 shrink-0" />
              <div className="flex-1 bg-stone-200 dark:bg-gray-600 rounded-full h-1.5 overflow-hidden">
                <div className="bg-violet-400 h-full rounded-full" style={{ width: `${Math.round(bertScore * 100)}%` }} />
              </div>
              <span className="text-stone-500 dark:text-gray-400 w-16 text-right">Семантика {Math.round(bertScore * 100)}%</span>
            </div>
          )}

          {mlAlgorithm === 'hybrid' && cfScore != null && (
            <div className="flex items-center gap-2">
              <Users size={12} className="text-indigo-400 shrink-0" />
              <div className="flex-1 bg-stone-200 dark:bg-gray-600 rounded-full h-1.5 overflow-hidden">
                <div className="bg-indigo-400 h-full rounded-full" style={{ width: `${Math.round(cfScore * 100)}%` }} />
              </div>
              <span className="text-stone-500 dark:text-gray-400 w-16 text-right">Поведение {Math.round(cfScore * 100)}%</span>
            </div>
          )}

          {geoDetail && (
            <div className="flex items-center gap-1.5 text-sky-700">
              <MapPin size={11} className="shrink-0" />
              <span>{geoDetail.label}{geoDetail.km != null && geoDetail.km < 50 ? ` — ${geoDetail.km} км` : ''}</span>
            </div>
          )}

          {affinityDetail && (
            <div className="flex items-center gap-1.5 text-rose-600">
              <Heart size={11} className="shrink-0" />
              <span>{affinityDetail.label}{affinityDetail.similarity_pct != null ? ` (${affinityDetail.similarity_pct}%)` : ''}</span>
            </div>
          )}

          {sentimentBoost != null && sentimentBoost > 0 && (
            <div className="flex items-center gap-1.5 text-emerald-600">
              <TrendingUp size={11} />
              <span>+{Math.round(sentimentBoost * 100)}% за высокие отзывы</span>
            </div>
          )}

          {visibleMlReasons.length > 0 && (
            <ul className="space-y-1 pt-1 border-t border-stone-100 dark:border-gray-600">
              {visibleMlReasons
                .filter((r) => {
                  if (geoDetail && r === geoDetail.label) return false;
                  if (affinityDetail && r === affinityDetail.label) return false;
                  return true;
                })
                .map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-stone-500 dark:text-gray-400">
                    <Tag size={10} className="text-orange-400 mt-0.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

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
    reasonDetails?: ReasonDetail[];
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
          <h1 className="text-4xl md:text-6xl font-serif text-stone-900 dark:text-gray-100 tracking-tight">
            {t('pages.recommendations.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-stone-600 dark:text-gray-400 text-lg font-light leading-relaxed">
            {t('pages.recommendations.subtitle')}
          </p>
        </div>
        <Link
          to="/opportunities"
          className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-stone-700 dark:text-gray-300 font-medium hover:bg-stone-50 dark:hover:bg-gray-700 hover:border-stone-300 transition-colors"
        >
          {t('nav.catalog')}
          <ArrowRight size={18} />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          )}

          {!isLoading && isGuest && (
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 p-10 shadow-sm">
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
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 p-10 shadow-sm">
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
              <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400 mb-6">
                {t('match.forYou')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <AnimatePresence>
                  {recommended.map(({ opportunity: opp, reason: reasonKey, mlScore, mlReasons, mlAlgorithm, bertScore, cfScore, sentimentBoost, reasonDetails }, index) => (
                    <motion.article
                      key={opp.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05, duration: 0.35 }}
                      onClick={() => navigate(`/opportunities/${opp.id}`)}
                      className="group bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 dark:border-gray-700 overflow-hidden flex flex-col h-full hover:shadow-xl hover:shadow-stone-200/50 hover:border-stone-300 dark:hover:border-gray-600 transition-all duration-300 cursor-pointer"
                    >
                      <div className="relative h-44 overflow-hidden">
                        <img
                          src={opp.imageUrl}
                          alt={opp.title}
                          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/50 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                          <span className="px-2.5 py-1 bg-white/95 backdrop-blur text-[10px] font-bold text-stone-900 dark:text-gray-100 uppercase tracking-wider rounded-full border border-white/50">
                            {getCategoryLabel(opp.category)}
                          </span>
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-grow">
                        <p className="text-xs text-amber-700 font-medium mb-2 line-clamp-2">
                          {t(reasonKey)}
                        </p>
                        <h3 className="text-lg font-serif text-stone-900 dark:text-gray-100 leading-snug mb-2 group-hover:text-amber-700 transition-colors line-clamp-2">
                          {opp.title}
                        </h3>
                        <WhyCard
                          mlAlgorithm={mlAlgorithm}
                          mlScore={mlScore}
                          bertScore={bertScore}
                          cfScore={cfScore}
                          sentimentBoost={sentimentBoost}
                          mlReasons={mlReasons}
                          reasonDetails={reasonDetails}
                        />
                        <div className="flex items-center text-xs text-stone-500 dark:text-gray-400 gap-1.5 mb-4 mt-2">
                          <MapPin size={12} className="shrink-0 text-stone-400 dark:text-gray-500" />
                          <span className="truncate">{opp.location}</span>
                        </div>
                        <div className="mt-auto pt-4 border-t border-stone-100 dark:border-gray-700 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-gray-500">
                            {opp.organization}
                          </span>
                          <span className="w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center text-stone-400 dark:text-gray-500 group-hover:bg-stone-900 group-hover:text-white group-hover:border-stone-900 transition-all">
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

        <div className="bg-stone-50 dark:bg-gray-800 rounded-[2rem] border border-stone-200 dark:border-gray-700 p-8 h-fit">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
            {t('pages.recommendations.explainabilityTitle')}
          </div>
          <ul className="mt-4 space-y-3 text-sm text-stone-600 dark:text-gray-400">
            {(t('pages.recommendations.explainabilityBullets', { returnObjects: true }) as string[]).map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-stone-400 dark:bg-gray-500 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </PageContainer>
  );
};

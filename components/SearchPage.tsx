import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, MapPin, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageContainer } from './ui/Layouts';
import { Button } from './ui';
import { getCategoryLabel } from '../utils/categoryLabels';
import { OPPORTUNITIES } from '../constants';

interface SearchResult {
  opportunityId: string;
  score: number;
  title: string;
  opportunity: {
    id: string;
    title: string;
    organization: string;
    location: string;
    category: string;
    imageUrl: string;
    description: string;
  } | null;
}

const isUsefulImage = (src?: string | null): src is string => {
  const normalized = (src ?? '').trim();
  return normalized.length > 0 && !normalized.includes('placeholder.svg');
};

const SearchResultImage: React.FC<{ src?: string | null; title: string }> = ({ src, title }) => {
  const [failed, setFailed] = useState(false);

  if (!isUsefulImage(src) || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-50 via-amber-50 to-stone-100">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 text-emerald-700 shadow-sm">
            <Sparkles size={18} />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Доброе дело</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      onError={() => setFailed(true)}
    />
  );
};

const isWeakSearchQuery = (value: string): boolean => {
  const normalized = value
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .trim();

  if (!normalized) return false;
  if (/^(что\s*то|что-то|что-нибудь|что нибудь|что-нибудь есть|что нибудь есть|что есть|не знаю|любой проект|любой|что посоветуешь)$/.test(normalized)) {
    return true;
  }

  const meaningfulTerms = normalized
    .split(/\s+/)
    .filter((term) => term.length > 3 && !['проект', 'проекты', 'помочь', 'помощь', 'волонтерство', 'волонтёрство', 'есть', 'любой', 'любые'].includes(term));

  return meaningfulTerms.length === 0;
};

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const weakQuery = isWeakSearchQuery(query);

  const expandSearchQuery = (value: string): string => {
    const additions = new Set<string>();
    const add = (terms: string[]) => terms.forEach((term) => additions.add(term));

    if (/эколог|природ|парк|лес|дерев|раздельн|пластик/i.test(value)) {
      add(['экология', 'природа', 'парк', 'лес', 'деревья', 'река', 'раздельный сбор']);
    }
    if (/дет|школь|учен|подрост|лагер|профориентац/i.test(value)) {
      add(['дети', 'школьники', 'ученики', 'подростки', 'образование', 'наставничество', 'профориентация', 'уроки']);
    }
    if (/пожил|старш|пенсион|серебр/i.test(value)) {
      add(['пожилые', 'старшие', 'сопровождение', 'помощь дома', 'звонки']);
    }
    if (/животн|приют|собак|кош|кот|корм|выгул/i.test(value)) {
      add(['животные', 'приют', 'собаки', 'кошки', 'коты', 'котокафе', 'уход', 'корм', 'выгул']);
    }
    if (/донор|кров/i.test(value)) {
      add(['донорство', 'кровь', 'доноры', 'акция', 'Красный Крест']);
    }
    if (/больниц|медицин|пациент|вакцин|здоров/i.test(value)) {
      add(['здоровье', 'больница', 'пациенты', 'медицина', 'навигация']);
    }
    if (/\bIT\b|айт?и|нко|некоммер|сайт|дизайн|документ/i.test(value)) {
      add(['IT', 'НКО', 'сайт', 'дизайн', 'документы', 'удалённо', 'аудит']);
    }
    if (/удал|онлайн|дистанц/i.test(value)) {
      add(['удалённо', 'онлайн', 'документы', 'звонки', 'перевод', 'наставничество']);
    }
    if (/образован|образоват|обучен|учеб|учен|урок|домашн|дз|математ|репетитор/i.test(value)) {
      add(['образование', 'обучение', 'дети', 'школьники', 'ученики', 'подростки', 'наставничество', 'профориентация', 'математика', 'уроки']);
    }
    if (/наставнич|ментор|проектн/i.test(value)) {
      add(['наставничество', 'подростки', 'проекты', 'образование', 'ментор']);
    }

    return additions.size > 0 ? `${value} ${Array.from(additions).join(' ')}` : value;
  };

  const getExactSearchTerms = (value: string): string[] => {
    const stopwords = new Set(['помощь', 'помочь', 'волонтерство', 'волонтёрство', 'проект', 'проекты']);
    const terms = new Set<string>();
    const rawTerms = value
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е')
      .split(/\s+/)
      .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
      .filter((term) => term.length > 2 && !stopwords.has(term));

    for (const term of rawTerms) {
      terms.add(term);
      if (/^собак/.test(term)) {
        ['собак', 'собака', 'собаки', 'собакам', 'собаками'].forEach((variant) => terms.add(variant));
      }
      if (/^(кот|кош)/.test(term)) {
        ['кот', 'коты', 'котик', 'котокафе', 'кошк', 'кошки', 'кошек'].forEach((variant) => terms.add(variant));
      }
      if (/^приют/.test(term)) terms.add('приют');
      if (/^выгул/.test(term)) terms.add('выгул');
    }

    return Array.from(terms);
  };

  const exactTermBoost = (value: string, opportunity: SearchResult['opportunity']): number => {
    if (!opportunity) return 0;
    const terms = getExactSearchTerms(value);
    if (terms.length === 0) return 0;

    const title = opportunity.title.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const description = opportunity.description.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const category = opportunity.category.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const tags = ((opportunity as { tags?: string[] }).tags ?? []).map((tag) =>
      tag.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е'),
    );

    let boost = 0;
    for (const term of terms) {
      if (title.includes(term)) boost += 0.14;
      if (description.includes(term)) boost += 0.06;
      if (tags.some((tag) => tag.includes(term))) boost += 0.1;
      if (category.includes(term)) boost += 0.03;
    }

    return Math.min(0.35, boost);
  };

  const getLocalSearchResults = (value: string): SearchResult[] => {
    const normalized = expandSearchQuery(value).toLocaleLowerCase('ru-RU');
    const terms = normalized
      .split(/\s+/)
      .map((term) => term.trim())
      .filter((term) => term.length > 2);

    if (terms.length === 0) return [];

    return OPPORTUNITIES
      .map((opportunity) => {
        const haystack = [
          opportunity.title,
          opportunity.organization,
          opportunity.location,
          opportunity.category,
          opportunity.description,
          ...(opportunity.tags ?? []),
        ].join(' ').toLocaleLowerCase('ru-RU');
        const matched = terms.filter((term) => haystack.includes(term)).length;
        const boost = exactTermBoost(value, opportunity);
        return { opportunity, matched, boost };
      })
      .filter(({ matched, boost }) => matched > 0 || boost > 0)
      .sort((a, b) => {
        const aRank = a.boost > 0 ? 100 + a.boost * 100 + a.matched : a.matched;
        const bRank = b.boost > 0 ? 100 + b.boost * 100 + b.matched : b.matched;
        return bRank - aRank;
      })
      .slice(0, 12)
      .map(({ opportunity, matched, boost }) => ({
        opportunityId: opportunity.id,
        score: Math.min(0.98, 0.54 + matched * 0.1 + boost),
        title: opportunity.title,
        opportunity,
      }));
  };

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    if (isWeakSearchQuery(q)) {
      setResults([]);
      setSearched(true);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
      if (!baseUrl) {
        setResults(getLocalSearchResults(q));
        setSearched(true);
        return;
      }
      const res = await fetch(`${baseUrl}/opportunities/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ query: q, topN: 12 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const remoteResults = data.results ?? [];
      setResults(remoteResults);
      setSearched(true);
    } catch {
      setResults(getLocalSearchResults(q));
      setSearched(true);
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  const EXAMPLE_QUERIES = [
    'экологические проекты на природе',
    'помощь детям',
    'волонтёрство в больнице',
    'IT помощь НКО',
    'помощь животным',
    'удалённая помощь',
  ];

  return (
    <PageContainer>
      <div className="max-w-3xl mx-auto">
        <div className="mb-10 text-center">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-full text-xs font-bold text-indigo-700 uppercase tracking-widest">
            <Sparkles size={12} />
            AI-поиск
          </div>
          <h1 className="text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
            Найдите возможность
          </h1>
          <p className="mt-4 text-stone-500 text-lg font-light">
            Опишите своими словами, чем хотите заниматься — ML найдёт подходящие проекты.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleSearch()}
              placeholder="Например: помощь пожилым людям в городе"
              className="w-full pl-11 pr-4 py-4 rounded-2xl border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/20 focus:border-stone-900 transition-colors text-base"
            />
          </div>
          <Button
            variant="primary"
            onClick={() => void handleSearch()}
            disabled={loading || !query.trim()}
            className="rounded-2xl px-6 py-4"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : 'Найти'}
          </Button>
        </div>

        {!searched && (
          <div className="mt-6 flex flex-wrap gap-2">
            {EXAMPLE_QUERIES.map((q) => (
              <button
                key={q}
                onClick={() => { setQuery(q); }}
                className="px-3 py-1.5 rounded-full border border-stone-200 bg-white text-sm text-stone-600 hover:border-stone-400 hover:text-stone-900 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-6 bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {searched && !loading && (
          <div className="mt-8">
            <p className="text-sm text-stone-500 mb-4">
              {results.length > 0
                ? `Найдено ${results.length} результатов по запросу «${query}»`
                : weakQuery
                  ? 'Уточните запрос: например «помочь животным», «экология», «помощь детям».'
                  : `По запросу «${query}» ничего не найдено.`}
            </p>

            <AnimatePresence>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {results.map(({ opportunityId, score, opportunity }, idx) => {
                  if (!opportunity) return null;
                  return (
                    <motion.article
                      key={opportunityId}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      onClick={() => navigate(`/opportunities/${opportunityId}`)}
                      className="group bg-white rounded-[2rem] border border-stone-200 overflow-hidden cursor-pointer hover:shadow-lg hover:border-stone-300 transition-all"
                    >
                      <div className="relative h-36 overflow-hidden">
                        <SearchResultImage src={opportunity.imageUrl} title={opportunity.title} />
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/40 to-transparent" />
                        <div className="absolute top-3 left-3">
                          <span className="px-2 py-0.5 bg-white/90 backdrop-blur text-[10px] font-bold text-stone-900 uppercase tracking-wide rounded-full">
                            {getCategoryLabel(opportunity.category)}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3 max-w-[9rem] text-right">
                          <span className="inline-flex px-2 py-0.5 bg-indigo-600/90 backdrop-blur text-[10px] font-bold leading-tight text-white rounded-full text-center">
                            {weakQuery ? 'Лучший найденный вариант' : `${Math.min(99, Math.round(score * 100))}% релевантность`}
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-serif text-stone-900 leading-snug group-hover:text-indigo-700 transition-colors line-clamp-2">
                          {opportunity.title}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-2 text-xs text-stone-500">
                          <MapPin size={11} />
                          <span className="truncate">{opportunity.location}</span>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{opportunity.organization}</span>
                          <ArrowRight size={14} className="text-stone-300 group-hover:text-indigo-600 transition-colors" />
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </AnimatePresence>
          </div>
        )}
      </div>
    </PageContainer>
  );
};

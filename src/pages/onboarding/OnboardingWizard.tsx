/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  TreePine,
  Heart,
  BookOpen,
  Baby,
  Dog,
  Users,
  Hammer,
  Code2,
  Car,
  ChefHat,
  Stethoscope,
  Paintbrush,
  Music,
  Camera,
  Globe,
  MapPin,
  Clock,
  Sparkles,
  BookmarkPlus,
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { getAuthToken } from '../../../api/client';

// ─── Constants ───────────────────────────────────────────────────────────────

const STORAGE_KEY = 'volunex_onboarding_progress';

const RUSSIAN_CITIES = [
  'Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань',
  'Нижний Новгород', 'Челябинск', 'Самара', 'Омск', 'Ростов-на-Дону',
  'Уфа', 'Красноярск', 'Пермь', 'Воронеж', 'Волгоград', 'Краснодар',
  'Саратов', 'Тюмень', 'Тольятти', 'Ижевск', 'Барнаул', 'Хабаровск',
  'Ульяновск', 'Иркутск', 'Владивосток', 'Ярославль', 'Махачкала',
  'Томск', 'Оренбург', 'Кемерово', 'Новокузнецк', 'Рязань', 'Астрахань',
  'Набережные Челны', 'Пенза', 'Липецк', 'Тула', 'Киров', 'Чебоксары',
  'Калининград', 'Брянск', 'Курск', 'Иваново', 'Магнитогорск', 'Улан-Удэ',
];

const INTEREST_CATEGORIES = [
  { id: 'ecology', label: 'Экология', icon: TreePine, color: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  { id: 'children', label: 'Дети', icon: Baby, color: 'bg-sky-50 border-sky-200 text-sky-700' },
  { id: 'animals', label: 'Животные', icon: Dog, color: 'bg-amber-50 border-amber-200 text-amber-700' },
  { id: 'elderly', label: 'Пожилые', icon: Heart, color: 'bg-rose-50 border-rose-200 text-rose-700' },
  { id: 'education', label: 'Образование', icon: BookOpen, color: 'bg-violet-50 border-violet-200 text-violet-700' },
  { id: 'community', label: 'Сообщество', icon: Users, color: 'bg-orange-50 border-orange-200 text-orange-700' },
  { id: 'culture', label: 'Культура', icon: Paintbrush, color: 'bg-pink-50 border-pink-200 text-pink-700' },
  { id: 'health', label: 'Здоровье', icon: Stethoscope, color: 'bg-teal-50 border-teal-200 text-teal-700' },
];

const SKILL_OPTIONS = [
  { id: 'teaching', label: 'Обучение', icon: BookOpen },
  { id: 'programming', label: 'Программирование', icon: Code2 },
  { id: 'driving', label: 'Вождение', icon: Car },
  { id: 'cooking', label: 'Кулинария', icon: ChefHat },
  { id: 'medicine', label: 'Медицина', icon: Stethoscope },
  { id: 'design', label: 'Дизайн', icon: Paintbrush },
  { id: 'music', label: 'Музыка', icon: Music },
  { id: 'photography', label: 'Фотография', icon: Camera },
  { id: 'languages', label: 'Языки', icon: Globe },
  { id: 'construction', label: 'Строительство', icon: Hammer },
];

const AVAILABILITY_OPTIONS = [
  { id: 'weekdays', label: 'Будни', icon: Clock },
  { id: 'weekends', label: 'Выходные', icon: Clock },
  { id: 'remote', label: 'Онлайн', icon: Globe },
];

const HOURS_OPTIONS = [
  { id: '1-5', label: '1–5 ч/мес' },
  { id: '5-10', label: '5–10 ч/мес' },
  { id: '10+', label: '10+ ч/мес' },
];

// ─── Types ───────────────────────────────────────────────────────────────────

interface WizardState {
  step: number;
  name: string;
  city: string;
  avatar: string | null;
  interests: string[];
  skills: string[];
  availability: string[];
  hoursPerMonth: string;
}

interface MatchOpportunity {
  id: string;
  title: string;
  category: string;
  city?: string;
  location?: string;
  saved?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function loadProgress(): WizardState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as WizardState) : null;
  } catch {
    return null;
  }
}

function saveProgress(state: WizardState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function clearProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const ProgressBar: React.FC<{ step: number; total: number }> = ({ step, total }) => {
  const pct = Math.round((step / total) * 100);
  return (
    <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
      <motion.div
        className="h-full bg-stone-900 rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.4, ease: 'easeInOut' }}
      />
    </div>
  );
};

const VolunteerIllustration: React.FC = () => (
  <svg viewBox="0 0 200 160" className="w-48 h-36 mx-auto" fill="none" aria-hidden="true">
    {/* Ground */}
    <ellipse cx="100" cy="148" rx="70" ry="8" fill="#e7e5e4" />
    {/* Tree trunk */}
    <rect x="95" y="108" width="10" height="32" rx="4" fill="#a8a29e" />
    {/* Tree crown */}
    <circle cx="100" cy="90" r="28" fill="#86efac" />
    <circle cx="80" cy="98" r="18" fill="#4ade80" />
    <circle cx="120" cy="96" r="20" fill="#4ade80" />
    {/* Person left */}
    <circle cx="55" cy="90" r="9" fill="#fbbf24" />
    <rect x="50" y="100" width="10" height="22" rx="4" fill="#78716c" />
    <line x1="50" y1="108" x2="40" y2="118" stroke="#78716c" strokeWidth="3" strokeLinecap="round" />
    <line x1="60" y1="108" x2="68" y2="115" stroke="#78716c" strokeWidth="3" strokeLinecap="round" />
    {/* Person right */}
    <circle cx="145" cy="90" r="9" fill="#fbbf24" />
    <rect x="140" y="100" width="10" height="22" rx="4" fill="#78716c" />
    <line x1="140" y1="108" x2="132" y2="115" stroke="#78716c" strokeWidth="3" strokeLinecap="round" />
    <line x1="150" y1="108" x2="158" y2="118" stroke="#78716c" strokeWidth="3" strokeLinecap="round" />
    {/* Heart */}
    <path d="M97 60 C97 57 93 54 90 57 C87 54 83 57 83 60 C83 65 90 70 90 70 C90 70 97 65 97 60Z" fill="#f87171" />
    <path d="M117 58 C117 55 113 52 110 55 C107 52 103 55 103 58 C103 63 110 68 110 68 C110 68 117 63 117 58Z" fill="#f87171" />
    {/* Sparkles */}
    <circle cx="30" cy="60" r="3" fill="#fbbf24" />
    <circle cx="170" cy="55" r="3" fill="#fbbf24" />
    <circle cx="160" cy="75" r="2" fill="#fbbf24" />
    <circle cx="38" cy="78" r="2" fill="#fbbf24" />
  </svg>
);

const ChipButton: React.FC<{
  selected: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  label: string;
  colorClass?: string;
}> = ({ selected, onClick, icon: Icon, label, colorClass }) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileTap={{ scale: 0.95 }}
    className={`
      flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 text-sm font-medium transition-all duration-150 select-none
      ${selected
        ? 'border-stone-900 bg-stone-900 text-white shadow-md'
        : colorClass
          ? `${colorClass} border-opacity-50 hover:border-opacity-100`
          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
      }
    `}
  >
    {Icon && <Icon size={15} className={selected ? 'text-amber-400' : ''} />}
    {label}
  </motion.button>
);

const OpportunityCard: React.FC<{
  item: MatchOpportunity;
  onSave: () => void;
  onApply: () => void;
}> = ({ item, onSave, onApply }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-1">{item.category}</div>
        <div className="text-base font-semibold text-stone-900 line-clamp-2 leading-snug">{item.title}</div>
        {(item.city || item.location) && (
          <div className="flex items-center gap-1 mt-2 text-xs text-stone-500">
            <MapPin size={11} />
            {item.city ?? item.location}
          </div>
        )}
      </div>
    </div>
    <div className="flex gap-2 mt-4">
      <button
        type="button"
        onClick={onSave}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
          item.saved
            ? 'border-amber-400 bg-amber-50 text-amber-700'
            : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
        }`}
      >
        <BookmarkPlus size={13} />
        {item.saved ? 'Сохранено' : 'Сохранить'}
      </button>
      <button
        type="button"
        onClick={onApply}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-700 transition-colors"
      >
        Откликнуться
        <ArrowRight size={12} />
      </button>
    </div>
  </motion.div>
);

// ─── Step Slides ──────────────────────────────────────────────────────────────

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
};

// ─── Main Wizard ──────────────────────────────────────────────────────────────

export const OnboardingWizard: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, saveCurrentUser } = useAppStore();
  const TOTAL_STEPS = 5;

  const [state, setState] = useState<WizardState>(() => {
    const saved = loadProgress();
    return saved ?? {
      step: 1,
      name: currentUser?.name ?? '',
      city: currentUser?.city ?? '',
      avatar: currentUser?.avatar ?? null,
      interests: currentUser?.settings?.matching?.categories ?? [],
      skills: currentUser?.skills ?? [],
      availability: [],
      hoursPerMonth: '5-10',
    };
  });

  const [dir, setDir] = useState(1);
  const [matches, setMatches] = useState<MatchOpportunity[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [cityOpen, setCityOpen] = useState(false);

  // Persist progress on every state change
  useEffect(() => {
    saveProgress(state);
  }, [state]);

  const update = useCallback((patch: Partial<WizardState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const goTo = useCallback((next: number) => {
    setDir(next > state.step ? 1 : -1);
    update({ step: next });
  }, [state.step, update]);

  const canNext = useCallback((): boolean => {
    if (state.step === 2) return state.city.trim().length > 0;
    if (state.step === 3) return state.interests.length > 0;
    return true;
  }, [state]);

  const toggleItem = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  // Fetch matches on step 5
  useEffect(() => {
    if (state.step !== 5) return;
    setLoadingMatches(true);

    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    const token = getAuthToken();
    const params = new URLSearchParams({ limit: '3' });

    fetch(`${baseUrl}/recommendations?${params}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.ok ? r.json() : Promise.reject(r))
      .then((data: any) => {
        const items: MatchOpportunity[] = (data?.items ?? []).slice(0, 3).map((rec: any) => ({
          id: rec.opportunity?.id ?? rec.id ?? String(Math.random()),
          title: rec.opportunity?.title ?? rec.title ?? 'Возможность',
          category: rec.opportunity?.category ?? rec.category ?? '',
          city: rec.opportunity?.city ?? rec.city ?? '',
          location: rec.opportunity?.location ?? '',
          saved: false,
        }));
        // Fallback if no real data
        if (items.length === 0) {
          setMatches([
            { id: '1', title: 'Помощь в городском саду', category: 'Экология', city: state.city || 'Москва', saved: false },
            { id: '2', title: 'Репетиторство для школьников', category: 'Образование', city: state.city || 'Москва', saved: false },
            { id: '3', title: 'Уход за животными в приюте', category: 'Животные', city: state.city || 'Москва', saved: false },
          ]);
        } else {
          setMatches(items);
        }
      })
      .catch(() => {
        setMatches([
          { id: '1', title: 'Помощь в городском саду', category: 'Экология', city: state.city || 'Москва', saved: false },
          { id: '2', title: 'Репетиторство для школьников', category: 'Образование', city: state.city || 'Москва', saved: false },
          { id: '3', title: 'Уход за животными в приюте', category: 'Животные', city: state.city || 'Москва', saved: false },
        ]);
      })
      .finally(() => setLoadingMatches(false));
  }, [state.step, state.city]);

  const handleComplete = async () => {
    setCompleting(true);
    try {
      // POST /onboarding/complete
      const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
      const token = getAuthToken();
      await fetch(`${baseUrl}/onboarding/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          categories: state.interests,
          skills: state.skills,
          city: state.city,
          availability: state.availability,
          hoursPerMonth: state.hoursPerMonth,
        }),
      }).catch(() => null); // non-fatal

      // Also update local user state
      await saveCurrentUser({
        name: state.name,
        city: state.city,
        skills: state.skills,
        settings: {
          ...(currentUser?.settings ?? {}),
          onboarding: { completed: true, completedAt: new Date().toISOString() },
          matching: {
            ...(currentUser?.settings?.matching ?? {}),
            categories: state.interests,
          },
        },
      });
    } finally {
      clearProgress();
      setCompleting(false);
      navigate('/', { replace: true });
    }
  };

  const filteredCities = RUSSIAN_CITIES.filter((c) =>
    c.toLowerCase().includes(citySearch.toLowerCase())
  );

  // ── Step renderers ──────────────────────────────────────────────────────────

  const renderStep = () => {
    switch (state.step) {
      case 1:
        return (
          <div className="flex flex-col items-center text-center gap-6">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, duration: 0.5, type: 'spring' }}
            >
              <VolunteerIllustration />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              <h1 className="text-3xl md:text-4xl font-serif text-stone-900 tracking-tight">
                Добро пожаловать в Dobro! 🌱
              </h1>
              <p className="mt-3 text-stone-500 text-base max-w-sm mx-auto leading-relaxed">
                Давайте персонализируем ваш опыт. Это займёт всего пару минут.
              </p>
            </motion.div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-serif text-stone-900">Расскажите о себе</h2>
              <p className="mt-1 text-stone-500 text-sm">Ваши данные помогут нам найти подходящие возможности</p>
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest text-stone-500 mb-2">
                Ваше имя
              </label>
              <input
                type="text"
                value={state.name}
                onChange={(e) => update({ name: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl border border-stone-200 bg-stone-50 text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 focus:border-transparent transition-all"
                placeholder="Иван Иванов"
              />
            </div>

            {/* City selector */}
            <div className="relative">
              <label className="block text-xs font-semibold uppercase tracking-widest text-stone-500 mb-2">
                Ваш город
              </label>
              <div className="relative">
                <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                <input
                  type="text"
                  value={citySearch || state.city}
                  onChange={(e) => {
                    setCitySearch(e.target.value);
                    update({ city: e.target.value });
                    setCityOpen(true);
                  }}
                  onFocus={() => setCityOpen(true)}
                  onBlur={() => setTimeout(() => setCityOpen(false), 180)}
                  className="w-full pl-9 pr-4 py-3 rounded-2xl border border-stone-200 bg-stone-50 text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 focus:border-transparent transition-all"
                  placeholder="Начните вводить город..."
                />
              </div>
              {cityOpen && filteredCities.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute z-20 mt-1 w-full bg-white border border-stone-200 rounded-2xl shadow-lg max-h-52 overflow-auto"
                >
                  {filteredCities.slice(0, 10).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={() => {
                        update({ city: c });
                        setCitySearch('');
                        setCityOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors first:rounded-t-2xl last:rounded-b-2xl"
                    >
                      {c}
                    </button>
                  ))}
                </motion.div>
              )}
            </div>

            {/* Avatar preview (initials fallback) */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest text-stone-500 mb-2">
                Аватар (необязательно)
              </label>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-stone-200 flex items-center justify-center text-stone-600 font-bold text-lg uppercase overflow-hidden border border-stone-200">
                  {state.avatar ? (
                    <img src={state.avatar} alt="avatar" className="w-full h-full object-cover" />
                  ) : (
                    (state.name || 'ВВ').slice(0, 2)
                  )}
                </div>
                <span className="text-xs text-stone-400">Загрузка аватара будет доступна в настройках профиля</span>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-serif text-stone-900">Ваши интересы</h2>
              <p className="mt-1 text-stone-500 text-sm">Выберите всё, что вас вдохновляет ✨</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {INTEREST_CATEGORIES.map(({ id, label, icon: Icon, color }) => {
                const selected = state.interests.includes(id);
                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => update({ interests: toggleItem(state.interests, id) })}
                    className={`
                      flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all duration-150 select-none
                      ${selected
                        ? 'border-stone-900 bg-stone-900 text-white shadow-md'
                        : `${color} hover:opacity-80`
                      }
                    `}
                  >
                    <Icon size={24} className={selected ? 'text-amber-400' : ''} />
                    <span className="text-sm font-medium">{label}</span>
                    {selected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute top-2 right-2"
                      >
                        <Check size={14} />
                      </motion.div>
                    )}
                  </motion.button>
                );
              })}
            </div>
            {state.interests.length === 0 && (
              <p className="text-xs text-rose-500 text-center">Выберите хотя бы одно направление</p>
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-serif text-stone-900">Ваши навыки</h2>
              <p className="mt-1 text-stone-500 text-sm">Что вы умеете и когда готовы помочь?</p>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-stone-500 mb-3">Навыки</div>
              <div className="flex flex-wrap gap-2">
                {SKILL_OPTIONS.map(({ id, label, icon: Icon }) => (
                  <ChipButton
                    key={id}
                    selected={state.skills.includes(id)}
                    onClick={() => update({ skills: toggleItem(state.skills, id) })}
                    icon={Icon}
                    label={label}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-stone-500 mb-3">Доступность</div>
              <div className="flex flex-wrap gap-2">
                {AVAILABILITY_OPTIONS.map(({ id, label, icon: Icon }) => (
                  <ChipButton
                    key={id}
                    selected={state.availability.includes(id)}
                    onClick={() => update({ availability: toggleItem(state.availability, id) })}
                    icon={Icon}
                    label={label}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-stone-500 mb-3">Часы в месяц</div>
              <div className="flex gap-2">
                {HOURS_OPTIONS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => update({ hoursPerMonth: id })}
                    className={`flex-1 py-2.5 rounded-2xl border-2 text-sm font-medium transition-all duration-150 ${
                      state.hoursPerMonth === id
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 text-amber-500 mb-2">
                <Sparkles size={20} />
                <span className="text-sm font-semibold">Подобрано специально для вас</span>
                <Sparkles size={20} />
              </div>
              <h2 className="text-2xl font-serif text-stone-900">Ваш первый матч 🎯</h2>
              <p className="mt-1 text-stone-500 text-sm">Эти возможности выбраны на основе ваших интересов</p>
            </div>

            {loadingMatches ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-stone-400" size={32} />
              </div>
            ) : (
              <div className="space-y-3">
                {matches.map((item, i) => (
                  <motion.div key={item.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                    <OpportunityCard
                      item={item}
                      onSave={() => {
                        setMatches((prev) =>
                          prev.map((m) => m.id === item.id ? { ...m, saved: !m.saved } : m)
                        );
                      }}
                      onApply={() => navigate(`/opportunities/${item.id}`)}
                    />
                  </motion.div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('/opportunities')}
              className="w-full py-2.5 rounded-2xl border border-stone-200 text-sm text-stone-600 hover:bg-stone-50 transition-colors font-medium"
            >
              Смотреть все возможности
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  // ── Layout ──────────────────────────────────────────────────────────────────

  const isLastStep = state.step === TOTAL_STEPS;
  const isFirstStep = state.step === 1;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-4 pt-20">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-400 font-medium">
            <span>Шаг {state.step} из {TOTAL_STEPS}</span>
            {!isFirstStep && !isLastStep && (
              <button
                type="button"
                onClick={() => {
                  if (isLastStep) return;
                  if (state.step < TOTAL_STEPS) goTo(state.step + 1);
                }}
                className="hover:text-stone-600 transition-colors"
              >
                Пропустить
              </button>
            )}
          </div>
          <ProgressBar step={state.step} total={TOTAL_STEPS} />
        </div>

        {/* Slide */}
        <div className="bg-white rounded-[2rem] border border-stone-100 shadow-sm overflow-hidden">
          <div className="p-6 md:p-8 min-h-[420px] flex flex-col">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={state.step}
                custom={dir}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: 'easeInOut' }}
                className="flex-1"
              >
                {renderStep()}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Footer navigation */}
          <div className="px-6 md:px-8 pb-6 md:pb-8 flex items-center justify-between gap-3">
            {!isFirstStep ? (
              <button
                type="button"
                onClick={() => goTo(state.step - 1)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-stone-200 text-stone-600 text-sm font-medium hover:bg-stone-50 transition-colors"
              >
                <ArrowLeft size={15} />
                Назад
              </button>
            ) : (
              <div />
            )}

            {isLastStep ? (
              <button
                type="button"
                onClick={handleComplete}
                disabled={completing}
                className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-700 transition-colors disabled:opacity-60"
              >
                {completing ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {completing ? 'Сохраняем...' : 'Завершить'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(state.step + 1)}
                disabled={!canNext()}
                className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isFirstStep ? 'Начать' : 'Далее'}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

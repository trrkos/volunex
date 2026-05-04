import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  Briefcase,
  Calendar,
  Clock,
  Filter,
  HandHelping,
  Plus,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { UserRole } from '../../../types';
import { SelectField, toast } from '../../../components/ui';

interface SkillOffer {
  id: string;
  skillName: string;
  title: string;
  description: string;
  hoursAvail: number;
  remote: boolean;
  city?: string;
  category: string;
  deadline: string;
  urgency: string;
  user: { id: string; name: string; avatar: string; city?: string };
}

interface SkillRequest {
  id: string;
  title: string;
  skillName: string;
  description: string;
  hoursNeeded: number;
  deadline: string;
  status: 'OPEN' | 'MATCHED';
  orgId: string;
  orgName: string;
  remote: boolean;
  city?: string;
  category: string;
  urgency: string;
}

type Tab = 'requests' | 'offers';
type RemoteFilter = 'all' | 'remote' | 'onsite';

const CATEGORY_LABELS: Record<string, string> = {
  design: 'Дизайн',
  tech: 'IT-помощь',
  translation: 'Перевод',
  marketing: 'SMM',
  analytics: 'Аналитика',
  photo: 'Фото/видео',
  education: 'Обучение',
  other: 'Другое',
};

const CATEGORIES = Object.keys(CATEGORY_LABELS);

const DEMO_REQUESTS: SkillRequest[] = [
  {
    id: 'request-poster-design',
    title: 'Дизайн афиши для благотворительного события',
    skillName: 'Figma / графический дизайн',
    description: 'Нужно подготовить афишу и адаптацию для соцсетей к городскому сбору вещей.',
    hoursNeeded: 6,
    deadline: '12.05.2026',
    status: 'OPEN',
    orgId: 'org_city',
    orgName: 'Добрый город',
    remote: true,
    category: 'design',
    urgency: 'До пятницы',
  },
  {
    id: 'request-cms-help',
    title: 'Правки сайта НКО и помощь с CMS',
    skillName: 'HTML/CSS / CMS',
    description: 'Нужно обновить блок с инициативами, поправить форму заявки и проверить мобильную версию.',
    hoursNeeded: 8,
    deadline: '16.05.2026',
    status: 'OPEN',
    orgId: 'org_warmth',
    orgName: 'Тепло рядом',
    remote: true,
    category: 'tech',
    urgency: 'На этой неделе',
  },
  {
    id: 'request-translation',
    title: 'Перевод инструкции и подготовка презентации',
    skillName: 'Перевод EN/RU',
    description: 'Нужен аккуратный перевод инструкции для волонтёров и короткая презентация для новичков.',
    hoursNeeded: 5,
    deadline: '20.05.2026',
    status: 'OPEN',
    orgId: 'org_red_cross',
    orgName: 'Российский Красный Крест',
    remote: true,
    category: 'translation',
    urgency: 'Планово',
  },
  {
    id: 'request-forms',
    title: 'Настройка формы заявок и аналитики таблиц',
    skillName: 'Формы / таблицы',
    description: 'Помочь собрать ответы волонтёров в таблицу, добавить статусы и простую сводку.',
    hoursNeeded: 4,
    deadline: '18.05.2026',
    status: 'OPEN',
    orgId: 'org_animals',
    orgName: 'Фонд помощи животным',
    remote: false,
    city: 'Москва',
    category: 'analytics',
    urgency: 'Можно очно',
  },
];

const DEMO_OFFERS: SkillOffer[] = [
  {
    id: 'offer-design',
    title: 'Помогу с афишами и лендингами',
    skillName: 'Дизайн / Figma',
    description: 'Соберу афишу, баннеры для соцсетей или быстрый макет страницы события.',
    hoursAvail: 10,
    remote: true,
    category: 'design',
    deadline: '10 ч/мес',
    urgency: 'Вечера',
    user: { id: 'vol_anna', name: 'Анна Петрова', avatar: 'https://ui-avatars.com/api/?name=Анна+Петрова&background=16a34a&color=fff' },
  },
  {
    id: 'offer-translation',
    title: 'Перевод EN/RU для инструкций и писем',
    skillName: 'Перевод EN/RU',
    description: 'Перевожу инструкции, письма партнёрам и короткие презентации для НКО.',
    hoursAvail: 6,
    remote: true,
    category: 'translation',
    deadline: '6 ч/мес',
    urgency: 'Будни',
    user: { id: 'vol_maria', name: 'Мария Климова', avatar: 'https://ui-avatars.com/api/?name=Мария+Климова&background=0ea5e9&color=fff' },
  },
  {
    id: 'offer-frontend',
    title: 'Быстрые правки сайта',
    skillName: 'HTML/CSS',
    description: 'Помогу поправить вёрстку, карточки, формы и понятные тексты на сайте НКО.',
    hoursAvail: 8,
    remote: true,
    category: 'tech',
    deadline: '8 ч/мес',
    urgency: 'Выходные',
    user: { id: 'vol_timur', name: 'Тимур Волков', avatar: 'https://ui-avatars.com/api/?name=Тимур+Волков&background=111827&color=fff' },
  },
  {
    id: 'offer-media',
    title: 'Фото и короткие видео для отчётов',
    skillName: 'Фото/видео',
    description: 'Сниму небольшое событие, подготовлю 5-7 кадров и вертикальный ролик для соцсетей.',
    hoursAvail: 5,
    remote: false,
    city: 'Москва',
    category: 'photo',
    deadline: '5 ч/мес',
    urgency: 'По субботам',
    user: { id: 'vol_alex', name: 'Алексей Новиков', avatar: 'https://ui-avatars.com/api/?name=Алексей+Новиков&background=7c3aed&color=fff' },
  },
];

function formatMode(remote: boolean, city?: string) {
  return remote ? 'Удалённо' : city ? `Очно, ${city}` : 'Очно';
}

const OfferCard: React.FC<{
  offer: SkillOffer;
  isOrganizer: boolean;
  onRequest: (offer: SkillOffer) => void;
}> = ({ offer, isOrganizer, onRequest }) => (
  <motion.article
    layout
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex flex-col gap-3 rounded-2xl border border-stone-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
  >
    <div className="flex items-start gap-3">
      <img
        src={offer.user.avatar}
        alt={offer.user.name}
        className="h-10 w-10 shrink-0 rounded-full object-cover"
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-stone-800 dark:text-gray-100">
          {offer.user.name}
        </p>
        <p className="text-lg font-bold leading-tight text-stone-900 dark:text-white">
          {offer.title}
        </p>
      </div>
      <span className="ml-auto shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
        {CATEGORY_LABELS[offer.category] ?? offer.category}
      </span>
    </div>

    <p className="text-sm text-stone-600 line-clamp-3 dark:text-gray-400">{offer.description}</p>

    <div className="flex flex-wrap gap-3 text-xs text-stone-500 dark:text-gray-500">
      <span className="flex items-center gap-1">
        <Briefcase size={12} /> {offer.skillName}
      </span>
      <span className="flex items-center gap-1">
        <Clock size={12} /> {offer.deadline}
      </span>
      <span className="flex items-center gap-1">
        {offer.remote ? <Wifi size={12} className="text-emerald-500" /> : <WifiOff size={12} />}
        {formatMode(offer.remote, offer.city)}
      </span>
      <span className="flex items-center gap-1">
        <Calendar size={12} /> {offer.urgency}
      </span>
    </div>

    {isOrganizer && (
      <button
        type="button"
        onClick={() => onRequest(offer)}
        className="mt-auto rounded-xl bg-indigo-600 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
      >
        Запросить этот навык
      </button>
    )}
  </motion.article>
);

const RequestCard: React.FC<{
  req: SkillRequest;
  isVolunteer: boolean;
  onHelp: (req: SkillRequest) => void;
}> = ({ req, isVolunteer, onHelp }) => (
  <motion.article
    layout
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex flex-col gap-3 rounded-2xl border border-stone-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
  >
    <div className="flex items-start justify-between gap-2">
      <div>
        <p className="text-lg font-bold leading-tight text-stone-900 dark:text-white">{req.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-400 dark:text-gray-500">
          <BadgeCheck size={11} className="text-emerald-500" /> {req.orgName}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
        Открыт
      </span>
    </div>

    <p className="text-sm text-stone-600 line-clamp-3 dark:text-gray-400">{req.description}</p>

    <div className="flex flex-wrap gap-3 text-xs text-stone-500 dark:text-gray-500">
      <span className="flex items-center gap-1">
        <Briefcase size={12} /> {req.skillName}
      </span>
      <span className="flex items-center gap-1">
        <Clock size={12} /> {req.hoursNeeded} ч
      </span>
      <span className="flex items-center gap-1">
        {req.remote ? <Wifi size={12} className="text-emerald-500" /> : <WifiOff size={12} />}
        {formatMode(req.remote, 'Москва')}
      </span>
      <span className="flex items-center gap-1">
        <Calendar size={12} /> {req.urgency}
      </span>
    </div>

    {isVolunteer && req.status === 'OPEN' && (
      <button
        type="button"
        onClick={() => onHelp(req)}
        className="mt-auto rounded-xl bg-emerald-600 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
      >
        Предложить помощь
      </button>
    )}
  </motion.article>
);

const PostOfferModal: React.FC<{ onClose: () => void; onCreated: (offer: SkillOffer) => void }> = ({
  onClose,
  onCreated,
}) => {
  const [form, setForm] = useState({
    skillName: '',
    description: '',
    hoursAvail: 10,
    remote: true,
    city: '',
    category: 'design',
  });

  const inputCls =
    'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:border-gray-700 dark:bg-gray-800';

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextOffer: SkillOffer = {
      id: `offer-${Date.now()}`,
      title: form.skillName,
      skillName: form.skillName,
      description: form.description,
      hoursAvail: Number(form.hoursAvail),
      remote: form.remote,
      city: form.city || undefined,
      category: form.category,
      deadline: `${form.hoursAvail} ч/мес`,
      urgency: form.remote ? 'Удалённо' : 'Очно',
      user: {
        id: 'current-volunteer',
        name: 'Вы',
        avatar: 'https://ui-avatars.com/api/?name=Вы&background=16a34a&color=fff',
      },
    };
    onCreated(nextOffer);
    toast.success('Предложение навыка опубликовано (демо).');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900 dark:text-white">Предложить навык</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 transition-colors hover:bg-stone-100 dark:hover:bg-gray-800"
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label>
            <span className="mb-1 block text-xs font-medium text-stone-500 dark:text-gray-400">Навык</span>
            <input
              required
              className={inputCls}
              value={form.skillName}
              onChange={(e) => setForm((prev) => ({ ...prev, skillName: e.target.value }))}
              placeholder="Дизайн, перевод, HTML/CSS"
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-stone-500 dark:text-gray-400">Описание</span>
            <textarea
              required
              rows={3}
              className={inputCls}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Что вы умеете и как можете помочь НКО?"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1 block text-xs font-medium text-stone-500 dark:text-gray-400">Часов/мес</span>
              <input
                type="number"
                min={1}
                max={200}
                required
                className={inputCls}
                value={form.hoursAvail}
                onChange={(e) => setForm((prev) => ({ ...prev, hoursAvail: Number(e.target.value) }))}
              />
            </label>
            <SelectField
              label="Категория"
              value={form.category}
              onChange={(category) => setForm((prev) => ({ ...prev, category }))}
              options={CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABELS[category] }))}
              buttonClassName="rounded-xl bg-white px-3 py-2 pr-9 pl-3 text-sm font-normal border-stone-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 dark:border-gray-700 dark:bg-gray-800"
              menuClassName="rounded-xl"
              labelClassName="mb-1 ml-0 normal-case tracking-normal font-medium text-stone-500 dark:text-gray-400"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-stone-700 dark:text-gray-300">Удалённо</span>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, remote: !prev.remote }))}
              className={`relative h-6 w-11 rounded-full transition-colors ${form.remote ? 'bg-indigo-500' : 'bg-stone-200 dark:bg-gray-700'}`}
              aria-pressed={form.remote}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${form.remote ? 'translate-x-5' : ''}`}
              />
            </button>
          </div>
          {!form.remote && (
            <label>
              <span className="mb-1 block text-xs font-medium text-stone-500 dark:text-gray-400">Город</span>
              <input
                className={inputCls}
                value={form.city}
                onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="Москва"
              />
            </label>
          )}

          <button
            type="submit"
            className="mt-1 rounded-xl bg-indigo-600 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Опубликовать
          </button>
        </form>
      </motion.div>
    </div>
  );
};

const EmptyState: React.FC<{ icon: React.ElementType; title: string; subtitle: string }> = ({
  icon,
  title,
  subtitle,
}) => {
  const Icon = icon;
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-500 dark:bg-gray-800 dark:text-gray-300">
        <Icon size={28} />
      </div>
      <p className="mb-1 text-lg font-semibold text-stone-700 dark:text-gray-200">{title}</p>
      <p className="max-w-xs text-sm text-stone-400 dark:text-gray-500">{subtitle}</p>
    </div>
  );
};

export const MarketplacePage: React.FC = () => {
  const { currentUser } = useAppStore();
  const isVolunteer = currentUser?.role === UserRole.VOLUNTEER;
  const isOrganizer = currentUser?.role === UserRole.ORGANIZER;

  const [tab, setTab] = useState<Tab>(isVolunteer ? 'requests' : 'offers');
  const [offers, setOffers] = useState<SkillOffer[]>(DEMO_OFFERS);
  const [requests] = useState<SkillRequest[]>(DEMO_REQUESTS);
  const [showPostModal, setShowPostModal] = useState(false);
  const [filterSkill, setFilterSkill] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterRemote, setFilterRemote] = useState<RemoteFilter>('all');

  const filteredRequests = useMemo(() => {
    const q = filterSkill.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesSkill =
        !q ||
        request.skillName.toLowerCase().includes(q) ||
        request.title.toLowerCase().includes(q) ||
        request.description.toLowerCase().includes(q);
      const matchesCategory = !filterCategory || request.category === filterCategory;
      const matchesRemote =
        filterRemote === 'all' ||
        (filterRemote === 'remote' ? request.remote : !request.remote);
      return matchesSkill && matchesCategory && matchesRemote;
    });
  }, [filterCategory, filterRemote, filterSkill, requests]);

  const filteredOffers = useMemo(() => {
    const q = filterSkill.trim().toLowerCase();
    return offers.filter((offer) => {
      const matchesSkill =
        !q ||
        offer.skillName.toLowerCase().includes(q) ||
        offer.title.toLowerCase().includes(q) ||
        offer.description.toLowerCase().includes(q);
      const matchesCategory = !filterCategory || offer.category === filterCategory;
      const matchesRemote =
        filterRemote === 'all' ||
        (filterRemote === 'remote' ? offer.remote : !offer.remote);
      return matchesSkill && matchesCategory && matchesRemote;
    });
  }, [filterCategory, filterRemote, filterSkill, offers]);

  const handleHelp = (request: SkillRequest) => {
    toast.success(`Отклик на запрос «${request.title}» отправлен (демо).`);
  };

  const handleRequest = (offer: SkillOffer) => {
    toast.success(`Запрос волонтёру «${offer.user.name}» отправлен (демо).`);
  };

  return (
    <main id="main-content" className="min-h-screen bg-stone-50 pb-16 pt-24 dark:bg-gray-950">
      <div className="mx-auto max-w-5xl px-4">
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600">
              <Briefcase size={20} className="text-white" />
            </div>
            <h1 className="font-serif text-3xl font-bold text-stone-900 dark:text-white">
              Маркет навыков
            </h1>
          </div>
          <p className="max-w-2xl text-sm text-stone-500 dark:text-gray-400">
            Обмен профессиональной помощью между волонтёрами и НКО: дизайн, сайты, перевод, аналитика и медиа.
          </p>
        </div>

        <div className="mb-6 flex w-fit gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-gray-900">
          {[
            { key: 'requests' as Tab, label: 'Запросы НКО' },
            { key: 'offers' as Tab, label: 'Предложения волонтёров' },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-5 py-2 text-sm font-medium transition-all ${
                tab === key
                  ? 'bg-white text-stone-900 shadow dark:bg-gray-800 dark:text-white'
                  : 'text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-gray-400">
            <Filter size={14} />
            <span>Фильтры:</span>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              className="w-52 rounded-xl border border-stone-200 bg-white py-1.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:border-gray-700 dark:bg-gray-900"
              placeholder="Навык или задача"
              value={filterSkill}
              onChange={(e) => setFilterSkill(e.target.value)}
            />
          </div>
          <SelectField
            ariaLabel="Категория"
            value={filterCategory}
            onChange={setFilterCategory}
            options={[
              { value: '', label: 'Все категории' },
              ...CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABELS[category] })),
            ]}
            className="w-44"
            buttonClassName="rounded-xl border-stone-200 bg-white py-1.5 pl-3 pr-9 text-sm font-normal focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 dark:border-gray-700 dark:bg-gray-900"
            menuClassName="rounded-xl shadow-xl"
            optionClassName="px-4 py-2.5"
          />
          <div className="flex gap-1">
            {[
              ['all', 'Все'],
              ['remote', 'Удалённо'],
              ['onsite', 'Очно'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilterRemote(value as RemoteFilter)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterRemote === value
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-stone-200 text-stone-500 hover:bg-stone-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {tab === 'requests' ? (
            <motion.div key="requests" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {filteredRequests.length === 0 ? (
                <EmptyState
                  icon={Briefcase}
                  title="По фильтру ничего не найдено"
                  subtitle="Попробуйте другой навык, категорию или формат."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRequests.map((request) => (
                    <RequestCard
                      key={request.id}
                      req={request}
                      isVolunteer={!!isVolunteer}
                      onHelp={handleHelp}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="offers" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {filteredOffers.length === 0 ? (
                <EmptyState
                  icon={HandHelping}
                  title="По фильтру ничего не найдено"
                  subtitle="Попробуйте другой навык, категорию или формат."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredOffers.map((offer) => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      isOrganizer={!!isOrganizer}
                      onRequest={handleRequest}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {isVolunteer && (
        <button
          type="button"
          onClick={() => setShowPostModal(true)}
          className="fixed bottom-8 right-8 z-40 flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3.5 font-medium text-white shadow-lg shadow-indigo-500/30 transition-all hover:scale-105 hover:bg-indigo-700 active:scale-95"
          aria-label="Предложить навык"
        >
          <Plus size={18} />
          Предложить навык
        </button>
      )}

      <AnimatePresence>
        {showPostModal && (
          <PostOfferModal
            onClose={() => setShowPostModal(false)}
            onCreated={(offer) => setOffers((prev) => [offer, ...prev])}
          />
        )}
      </AnimatePresence>
    </main>
  );
};

export default MarketplacePage;

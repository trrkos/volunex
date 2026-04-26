import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HandHelping,
  Briefcase,
  Clock,
  MapPin,
  Wifi,
  WifiOff,
  X,
  Plus,
  BadgeCheck,
  Calendar,
  Filter,
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { UserRole } from '../../../types';
import { getAuthHeaders } from '../../../api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');

function authHeaders(): Record<string, string> {
  return getAuthHeaders({ 'Content-Type': 'application/json' });
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface SkillOffer {
  id: string;
  skillName: string;
  description: string;
  hoursAvail: number;
  remote: boolean;
  city?: string;
  category?: string;
  user: { id: string; name: string; avatar: string; city?: string };
  createdAt: string;
}

interface SkillRequest {
  id: string;
  skillName: string;
  description: string;
  hoursNeeded: number;
  deadline?: string;
  status: string;
  orgId: string;
  createdAt: string;
}

// ─── OfferCard ────────────────────────────────────────────────────────────────

const OfferCard: React.FC<{
  offer: SkillOffer;
  isOrganizer: boolean;
  onRequest: (offer: SkillOffer) => void;
}> = ({ offer, isOrganizer, onRequest }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-white dark:bg-gray-900 rounded-2xl border border-stone-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3"
  >
    <div className="flex items-start gap-3">
      <img
        src={offer.user.avatar}
        alt={offer.user.name}
        className="w-10 h-10 rounded-full object-cover shrink-0"
      />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-stone-800 dark:text-gray-100 truncate">
          {offer.user.name}
        </p>
        <p className="text-lg font-bold text-stone-900 dark:text-white leading-tight">
          {offer.skillName}
        </p>
      </div>
      {offer.category && (
        <span className="ml-auto shrink-0 text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 font-medium">
          {offer.category}
        </span>
      )}
    </div>

    <p className="text-sm text-stone-600 dark:text-gray-400 line-clamp-2">{offer.description}</p>

    <div className="flex flex-wrap gap-3 text-xs text-stone-500 dark:text-gray-500">
      <span className="flex items-center gap-1">
        <Clock size={12} /> {offer.hoursAvail} ч/мес
      </span>
      <span className="flex items-center gap-1">
        {offer.remote ? <Wifi size={12} className="text-emerald-500" /> : <WifiOff size={12} />}
        {offer.remote ? 'Удалённо' : 'Очно'}
      </span>
      {offer.city && (
        <span className="flex items-center gap-1">
          <MapPin size={12} /> {offer.city}
        </span>
      )}
    </div>

    {isOrganizer && (
      <button
        type="button"
        onClick={() => onRequest(offer)}
        className="mt-1 w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
      >
        Запросить этот навык
      </button>
    )}
  </motion.div>
);

// ─── RequestCard ──────────────────────────────────────────────────────────────

const RequestCard: React.FC<{
  req: SkillRequest;
  isVolunteer: boolean;
  onHelp: (req: SkillRequest) => void;
}> = ({ req, isVolunteer, onHelp }) => {
  const deadlineDate = req.deadline ? new Date(req.deadline) : null;
  const isPast = deadlineDate ? deadlineDate < new Date() : false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-900 rounded-2xl border border-stone-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-stone-900 dark:text-white leading-tight">
            {req.skillName}
          </p>
          <p className="text-xs text-stone-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
            <BadgeCheck size={11} className="text-emerald-500" /> НКО #{req.orgId.slice(-6)}
          </p>
        </div>
        <span
          className={`shrink-0 text-xs px-2.5 py-0.5 rounded-full font-medium ${
            req.status === 'OPEN'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
              : 'bg-stone-100 dark:bg-gray-800 text-stone-400'
          }`}
        >
          {req.status === 'OPEN' ? 'Открыт' : 'Подобран'}
        </span>
      </div>

      <p className="text-sm text-stone-600 dark:text-gray-400 line-clamp-2">{req.description}</p>

      <div className="flex flex-wrap gap-3 text-xs text-stone-500 dark:text-gray-500">
        <span className="flex items-center gap-1">
          <Clock size={12} /> {req.hoursNeeded} часов
        </span>
        {deadlineDate && (
          <span className={`flex items-center gap-1 ${isPast ? 'text-red-400' : ''}`}>
            <Calendar size={12} />
            {isPast ? 'Истёк ' : ''}
            {deadlineDate.toLocaleDateString('ru-RU')}
          </span>
        )}
      </div>

      {isVolunteer && req.status === 'OPEN' && (
        <button
          type="button"
          onClick={() => onHelp(req)}
          className="mt-1 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
        >
          Я могу помочь
        </button>
      )}
    </motion.div>
  );
};

// ─── PostOfferModal ───────────────────────────────────────────────────────────

const PostOfferModal: React.FC<{ onClose: () => void; onCreated: () => void }> = ({
  onClose,
  onCreated,
}) => {
  const [form, setForm] = useState({
    skillName: '',
    description: '',
    hoursAvail: 10,
    remote: true,
    city: '',
    category: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/offers`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          ...form,
          hoursAvail: Number(form.hoursAvail),
          city: form.city || undefined,
          category: form.category || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message ?? 'Ошибка');
      onCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl shadow-2xl p-6 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900 dark:text-white">Предложить навык</h2>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="text-xs font-medium text-stone-500 dark:text-gray-400 mb-1 block">Навык *</label>
            <input
              required
              className={inputCls}
              value={form.skillName}
              onChange={(e) => setForm((f) => ({ ...f, skillName: e.target.value }))}
              placeholder="Дизайн, Разработка, Копирайтинг…"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-500 dark:text-gray-400 mb-1 block">Описание *</label>
            <textarea
              required
              rows={3}
              className={inputCls}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Что именно вы умеете и как можете помочь?"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-stone-500 dark:text-gray-400 mb-1 block">Часов/месяц *</label>
              <input
                type="number"
                min={1}
                max={200}
                required
                className={inputCls}
                value={form.hoursAvail}
                onChange={(e) => setForm((f) => ({ ...f, hoursAvail: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-500 dark:text-gray-400 mb-1 block">Категория</label>
              <select
                className={inputCls}
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                <option value="">—</option>
                {['design', 'tech', 'education', 'legal', 'marketing', 'finance', 'other'].map(
                  (c) => <option key={c} value={c}>{c}</option>
                )}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="text-sm text-stone-700 dark:text-gray-300">Удалённо</label>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, remote: !f.remote }))}
              className={`relative w-11 h-6 rounded-full transition-colors ${form.remote ? 'bg-indigo-500' : 'bg-stone-200 dark:bg-gray-700'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.remote ? 'translate-x-5' : ''}`}
              />
            </button>
          </div>
          {!form.remote && (
            <div>
              <label className="text-xs font-medium text-stone-500 dark:text-gray-400 mb-1 block">Город</label>
              <input
                className={inputCls}
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="Москва"
              />
            </div>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium transition-colors mt-1"
          >
            {saving ? 'Публикация…' : 'Опубликовать'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

type Tab = 'requests' | 'offers';

export const MarketplacePage: React.FC = () => {
  const { currentUser } = useAppStore();
  const isVolunteer = currentUser?.role === UserRole.VOLUNTEER;
  const isOrganizer = currentUser?.role === UserRole.ORGANIZER;

  const [tab, setTab] = useState<Tab>(isVolunteer ? 'requests' : 'offers');
  const [offers, setOffers] = useState<SkillOffer[]>([]);
  const [requests, setRequests] = useState<SkillRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPostModal, setShowPostModal] = useState(false);

  // Filters
  const [filterSkill, setFilterSkill] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterRemote, setFilterRemote] = useState<'all' | 'remote' | 'onsite'>('all');

  const fetchOffers = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterSkill) params.set('skillName', filterSkill);
    if (filterCategory) params.set('category', filterCategory);
    if (filterRemote === 'remote') params.set('remote', 'true');
    if (filterRemote === 'onsite') params.set('remote', 'false');
    const res = await fetch(`${API_BASE}/api/marketplace/offers?${params}`, { credentials: 'include' });
    if (res.ok) setOffers(await res.json());
  }, [filterSkill, filterCategory, filterRemote]);

  const fetchRequests = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterSkill) params.set('skillName', filterSkill);
    const res = await fetch(`${API_BASE}/api/marketplace/requests?${params}`, { credentials: 'include' });
    if (res.ok) setRequests(await res.json());
  }, [filterSkill]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchOffers(), fetchRequests()]).finally(() => setLoading(false));
  }, [fetchOffers, fetchRequests]);

  const handleHelp = async (req: SkillRequest) => {
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/offers`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          skillName: req.skillName,
          description: `Отклик на запрос НКО: ${req.description}`,
          hoursAvail: req.hoursNeeded,
          remote: true,
        }),
      });
      if (!res.ok) throw new Error();
      const offer = await res.json();
      await fetch(`${API_BASE}/api/marketplace/match`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ offerId: offer.id, requestId: req.id }),
      });
      await fetchRequests();
    } catch {
      // silently ignore — user sees stale data; can refresh
    }
  };

  const handleRequest = async (offer: SkillOffer) => {
    try {
      const reqRes = await fetch(`${API_BASE}/api/marketplace/requests`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          skillName: offer.skillName,
          description: `Запрос к волонтёру: ${offer.description}`,
          hoursNeeded: offer.hoursAvail,
        }),
      });
      if (!reqRes.ok) throw new Error();
      const reqData = await reqRes.json();
      await fetch(`${API_BASE}/api/marketplace/match`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ offerId: offer.id, requestId: reqData.id }),
      });
      await fetchOffers();
    } catch {
      // ignore
    }
  };

  const CATEGORIES = ['design', 'tech', 'education', 'legal', 'marketing', 'finance', 'other'];

  return (
    <main id="main-content" className="min-h-screen bg-stone-50 dark:bg-gray-950 pt-24 pb-16">
      <div className="max-w-5xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0">
              <Briefcase size={20} className="text-white" />
            </div>
            <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-white">
              Skill Market
            </h1>
          </div>
          <p className="text-stone-500 dark:text-gray-400 text-sm ml-13">
            Площадка для обмена навыками между волонтёрами и НКО
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-stone-100 dark:bg-gray-900 rounded-2xl mb-6 w-fit">
          {[
            { key: 'requests' as Tab, label: 'Запросы НКО' },
            { key: 'offers' as Tab, label: 'Предложения волонтёров' },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${
                tab === key
                  ? 'bg-white dark:bg-gray-800 shadow text-stone-900 dark:text-white'
                  : 'text-stone-500 dark:text-gray-400 hover:text-stone-700 dark:hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6 items-center">
          <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-gray-400">
            <Filter size={14} />
            <span>Фильтры:</span>
          </div>
          <input
            className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 w-44"
            placeholder="Навык…"
            value={filterSkill}
            onChange={(e) => setFilterSkill(e.target.value)}
          />
          {tab === 'offers' && (
            <>
              <select
                className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
              >
                <option value="">Все категории</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="flex gap-1">
                {([['all', 'Все'], ['remote', 'Удалённо'], ['onsite', 'Очно']] as const).map(
                  ([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilterRemote(val)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border ${
                        filterRemote === val
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'border-stone-200 dark:border-gray-700 text-stone-500 dark:text-gray-400 hover:bg-stone-50 dark:hover:bg-gray-800'
                      }`}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>
            </>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 rounded-2xl bg-stone-100 dark:bg-gray-900 animate-pulse" />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {tab === 'requests' ? (
              <motion.div key="requests" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {requests.length === 0 ? (
                  <EmptyState
                    icon={Briefcase}
                    title="Запросов пока нет"
                    subtitle={isOrganizer ? 'Станьте первыми — опубликуйте запрос на навык' : 'Организации ещё не разместили запросы'}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {requests.map((req) => (
                      <RequestCard
                        key={req.id}
                        req={req}
                        isVolunteer={isVolunteer}
                        onHelp={handleHelp}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div key="offers" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {offers.length === 0 ? (
                  <EmptyState
                    icon={HandHelping}
                    title="Предложений пока нет"
                    subtitle={isVolunteer ? 'Предложите свои навыки НКО' : 'Волонтёры ещё не разместили предложения'}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {offers.map((offer) => (
                      <OfferCard
                        key={offer.id}
                        offer={offer}
                        isOrganizer={isOrganizer}
                        onRequest={handleRequest}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* FAB — только для волонтёров */}
      {isVolunteer && (
        <button
          type="button"
          onClick={() => setShowPostModal(true)}
          className="fixed bottom-8 right-8 z-40 flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-lg shadow-indigo-500/30 transition-all hover:scale-105 active:scale-95"
          aria-label="Предложить навык"
        >
          <Plus size={18} />
          Предложить навык
        </button>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showPostModal && (
          <PostOfferModal
            onClose={() => setShowPostModal(false)}
            onCreated={fetchOffers}
          />
        )}
      </AnimatePresence>
    </main>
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
    <p className="text-lg font-semibold text-stone-700 dark:text-gray-200 mb-1">{title}</p>
    <p className="text-sm text-stone-400 dark:text-gray-500 max-w-xs">{subtitle}</p>
  </div>
  );
};

export default MarketplacePage;

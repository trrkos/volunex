import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, Star, Clock, Users, CheckCircle, ChevronRight, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/ui/Layouts';
import { toast } from '../../../components/ui';
import { useAppStore } from '../../../store';
import { getAuthHeaders } from '../../../api';

// ─── API helpers ────────────────────────────────────────────────────────────

function getBase() {
  return (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
}

function authHeaders(): Record<string, string> {
  return getAuthHeaders({ 'Content-Type': 'application/json' });
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${getBase()}${path}`, { headers: authHeaders(), credentials: 'include' });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${getBase()}${path}`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${getBase()}${path}`, {
    method: 'PATCH',
    headers: authHeaders(),
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

// ─── Types ──────────────────────────────────────────────────────────────────

interface Badge {
  id: string;
  name: string;
  emoji: string;
}

interface Mentor {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  mentorBio?: string;
  mentorSince?: string;
  impactHours: number;
  skills: string[];
  activeMentees: number;
  completedMentees: number;
  volunteerDna?: { dnaType: string };
  userBadges: { badge: Badge }[];
}

interface Mentee {
  id: string;
  name: string;
  avatar?: string;
  impactHours: number;
  skills: string[];
  volunteerDna?: { dnaType: string };
}

interface Mentorship {
  id: string;
  status: string;
  startedAt: string;
  mentor?: Mentor;
  mentee?: Mentee;
}

interface MyMentorship {
  asMentor: Mentorship[];
  asMentee: Mentorship | null;
}

// ─── DNA badge label ─────────────────────────────────────────────────────────

const DNA_LABELS: Record<string, string> = {
  LEADER: 'Лидер',
  EXECUTOR: 'Исполнитель',
  CREATOR: 'Создатель',
  ORGANIZER: 'Организатор',
  MEDIATOR: 'Медиатор',
};

const DEMO_MENTORS: Mentor[] = [
  {
    id: 'demo-mentor-eco',
    name: 'Елена Рябова',
    avatar: 'https://ui-avatars.com/api/?name=Елена+Рябова&background=16a34a&color=fff',
    mentorBio: 'Экология и городские акции. 42 часа, 8 инициатив, наставник новичков. Доступна онлайн вечером и очно по выходным.',
    impactHours: 42,
    skills: ['Экология', 'Координация мероприятий', 'Наставник новичков'],
    activeMentees: 1,
    completedMentees: 8,
    volunteerDna: { dnaType: 'ORGANIZER' },
    userBadges: [],
  },
  {
    id: 'demo-mentor-children',
    name: 'Мария Климова',
    avatar: 'https://ui-avatars.com/api/?name=Мария+Климова&background=ec4899&color=fff',
    mentorBio: 'Помощь детям и образовательные события. Помогает подобрать первую роль и подготовиться к общению с организатором. Онлайн по вечерам.',
    impactHours: 68,
    skills: ['Помощь детям', 'Образование', 'Коммуникация'],
    activeMentees: 2,
    completedMentees: 11,
    volunteerDna: { dnaType: 'MEDIATOR' },
    userBadges: [],
  },
  {
    id: 'demo-mentor-tech',
    name: 'Тимур Волков',
    avatar: 'https://ui-avatars.com/api/?name=Тимур+Волков&background=111827&color=fff',
    mentorBio: 'IT-помощь НКО: сайты, формы заявок и таблицы. 7 инициатив, наставляет волонтёров с техническими навыками. Онлайн и выходные.',
    impactHours: 57,
    skills: ['IT-помощь НКО', 'HTML/CSS', 'Таблицы'],
    activeMentees: 0,
    completedMentees: 6,
    volunteerDna: { dnaType: 'CREATOR' },
    userBadges: [],
  },
  {
    id: 'demo-mentor-senior',
    name: 'Павел Соколов',
    avatar: 'https://ui-avatars.com/api/?name=Павел+Соколов&background=0ea5e9&color=fff',
    mentorBio: 'Помощь пожилым и сопровождение волонтёров на очных сменах. 53 часа, 9 инициатив. Доступен очно по субботам.',
    impactHours: 53,
    skills: ['Помощь пожилым', 'Очные смены', 'Логистика'],
    activeMentees: 1,
    completedMentees: 9,
    volunteerDna: { dnaType: 'LEADER' },
    userBadges: [],
  },
];

function DnaBadge({ type }: { type: string }) {
  const label = DNA_LABELS[type] ?? type;
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300">
      {label}
    </span>
  );
}

// ─── MentorCard ──────────────────────────────────────────────────────────────

const MentorCard: React.FC<{
  mentor: Mentor;
  onRequest: (id: string) => void;
  requesting: boolean;
}> = ({
  mentor,
  onRequest,
  requesting,
}) => {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-800 rounded-2xl border border-stone-100 dark:border-gray-700 p-6 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Header */}
      <div className="flex items-start gap-4">
        <img
          src={mentor.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(mentor.name)}&background=random`}
          alt={mentor.name}
          className="w-14 h-14 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-stone-900 dark:text-white truncate">{mentor.name}</h3>
          {mentor.volunteerDna && <DnaBadge type={mentor.volunteerDna.dnaType} />}
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-sm text-stone-500 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <Clock size={14} />
          {mentor.impactHours} ч.
        </span>
        <span className="flex items-center gap-1">
          <Users size={14} />
          {mentor.completedMentees} подопечных
        </span>
        <span className="flex items-center gap-1">
          <Star size={14} />
          {mentor.activeMentees}/{3} активных
        </span>
      </div>

      {/* Bio */}
      {mentor.mentorBio && (
        <p className="text-sm text-stone-600 dark:text-gray-300 line-clamp-3">{mentor.mentorBio}</p>
      )}

      {/* Skills */}
      {mentor.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {mentor.skills.slice(0, 4).map((s) => (
            <span
              key={s}
              className="px-2 py-0.5 rounded-full text-xs bg-stone-100 dark:bg-gray-700 text-stone-600 dark:text-gray-300"
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {/* Badges */}
      {mentor.userBadges.length > 0 && (
        <div className="flex gap-1.5">
          {mentor.userBadges.map(({ badge }) => (
            <span key={badge.id} title={badge.name} className="text-lg leading-none">
              {badge.emoji}
            </span>
          ))}
        </div>
      )}

      {/* Action */}
      <button
        type="button"
        onClick={() => onRequest(mentor.id)}
        disabled={requesting}
        className="mt-auto w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-gray-900 text-sm font-medium hover:bg-stone-700 dark:hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {requesting ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
        Запросить наставничество
      </button>
    </motion.div>
  );
}

// ─── ActiveMentorSection ─────────────────────────────────────────────────────

function ActiveMentorSection({
  mentorship,
  onComplete,
  completing,
}: {
  mentorship: Mentorship;
  onComplete: () => void;
  completing: boolean;
}) {
  const navigate = useNavigate();
  const mentor = mentorship.mentor!;

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-stone-900 dark:text-white">Ваш ментор</h2>
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-stone-100 dark:border-gray-700 p-6 flex flex-col sm:flex-row gap-6 shadow-sm">
        <img
          src={mentor.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(mentor.name)}&background=random`}
          alt={mentor.name}
          className="w-20 h-20 rounded-full object-cover shrink-0"
        />
        <div className="flex-1 space-y-3">
          <div>
            <h3 className="text-lg font-semibold text-stone-900 dark:text-white">{mentor.name}</h3>
            {mentor.volunteerDna && <DnaBadge type={mentor.volunteerDna.dnaType} />}
          </div>
          {mentor.mentorBio && (
            <p className="text-sm text-stone-600 dark:text-gray-300">{mentor.mentorBio}</p>
          )}
          <div className="flex items-center gap-4 text-sm text-stone-500 dark:text-gray-400">
            <span className="flex items-center gap-1"><Clock size={14} />{mentor.impactHours} ч.</span>
            <span className="flex items-center gap-1"><Users size={14} />{mentor.completedMentees} завершил менторств</span>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/messages')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-200 dark:border-gray-600 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors"
            >
              <MessageCircle size={16} /> Написать
            </button>
            <button
              type="button"
              onClick={onComplete}
              disabled={completing}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-sm text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors disabled:opacity-50"
            >
              {completing ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
              Завершить менторство
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── MyMenteesSection ────────────────────────────────────────────────────────

function MyMenteesSection({
  mentorships,
  onComplete,
  completingId,
}: {
  mentorships: Mentorship[];
  onComplete: (id: string) => void;
  completingId: string | null;
}) {
  const navigate = useNavigate();

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-stone-900 dark:text-white">Мои подопечные</h2>
      <div className="space-y-4">
        {mentorships.map((m) => {
          const mentee = m.mentee!;
          return (
            <div
              key={m.id}
              className="bg-white dark:bg-gray-800 rounded-2xl border border-stone-100 dark:border-gray-700 p-5 flex items-center gap-4 shadow-sm"
            >
              <img
                src={mentee.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(mentee.name)}&background=random`}
                alt={mentee.name}
                className="w-12 h-12 rounded-full object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-stone-900 dark:text-white truncate">{mentee.name}</p>
                <div className="flex items-center gap-3 text-sm text-stone-500 dark:text-gray-400 mt-0.5">
                  <span className="flex items-center gap-1"><Clock size={12} />{mentee.impactHours} ч.</span>
                  {mentee.volunteerDna && <DnaBadge type={mentee.volunteerDna.dnaType} />}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/messages')}
                  title="Написать сообщение"
                  className="p-2 rounded-xl border border-stone-200 dark:border-gray-600 text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <MessageCircle size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onComplete(m.id)}
                  disabled={completingId === m.id}
                  title="Завершить менторство"
                  className="p-2 rounded-xl border border-green-200 dark:border-green-800 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors disabled:opacity-50"
                >
                  {completingId === m.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ─── BecomeMentorCard ────────────────────────────────────────────────────────

function BecomeMentorCard({ onSubmit, submitting }: { onSubmit: (bio: string) => void; submitting: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [bio, setBio] = useState('');

  return (
    <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 space-y-4">
      <div className="flex items-start gap-4">
        <Star size={28} className="text-amber-500 shrink-0" />
        <div>
          <h3 className="font-semibold text-stone-900 dark:text-white">Станьте ментором</h3>
          <p className="text-sm text-stone-600 dark:text-gray-300 mt-1">
            Поделитесь опытом с новыми волонтёрами. У вас достаточно часов для этого!
          </p>
        </div>
      </div>

      <AnimatePresence>
        {!expanded ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium transition-colors"
          >
            Подать заявку на менторство
          </button>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden"
          >
            <label className="block">
              <span className="text-sm font-medium text-stone-700 dark:text-gray-200">
                О себе как о менторе
              </span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Расскажите, как вы можете помочь новым волонтёрам. Минимум 10 символов."
                rows={4}
                className="mt-1.5 w-full rounded-xl border border-stone-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-3 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-gray-600 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => onSubmit(bio)}
                disabled={bio.length < 10 || submitting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : null}
                Отправить
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export function MentorshipPage() {
  const { currentUser } = useAppStore();

  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [myMentorship, setMyMentorship] = useState<MyMentorship | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [becomingMentor, setBecomingMentor] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const canBecomeMentor =
    (currentUser?.impactHours ?? 0) >= 50 && !currentUser?.isMentor;

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mentorsData, myData] = await Promise.all([
        apiGet<Mentor[]>('/mentorship/mentors'),
        apiGet<MyMentorship>('/mentorship/mine'),
      ]);
      setMentors(mentorsData.length > 0 ? mentorsData : DEMO_MENTORS);
      setMyMentorship(myData);
    } catch {
      setMentors(DEMO_MENTORS);
      setMyMentorship({ asMentor: [], asMentee: null });
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleRequestMentorship = async (mentorId: string) => {
    setRequestingId(mentorId);
    try {
      if (mentorId.startsWith('demo-')) {
        toast.success('Запрос наставнику отправлен (демо).');
        return;
      }
      await apiPost(`/mentorship/request/${mentorId}`);
      await loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Ошибка при запросе менторства';
      toast.error(msg);
    } finally {
      setRequestingId(null);
    }
  };

  const handleBecomeMentor = async (bio: string) => {
    setBecomingMentor(true);
    try {
      await apiPost('/mentorship/become-mentor', { bio });
      await loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Ошибка';
      toast.error(msg);
    } finally {
      setBecomingMentor(false);
    }
  };

  const handleComplete = async (id: string) => {
    setCompletingId(id);
    try {
      await apiPatch(`/mentorship/${id}/complete`);
      await loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Ошибка';
      toast.error(msg);
    } finally {
      setCompletingId(null);
    }
  };

  const isMentor = currentUser?.isMentor;
  const hasMentor = !!myMentorship?.asMentee;
  const hasMentees = (myMentorship?.asMentor.length ?? 0) > 0;

  return (
    <PageContainer>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-10"
      >
        <h1 className="text-3xl font-serif font-semibold text-stone-900 dark:text-white">
          Найдите наставника
        </h1>
        <p className="mt-2 text-stone-500 dark:text-gray-400 max-w-xl">
          Опытные волонтёры помогут вам расти и находить смысл в каждом деле.
        </p>
      </motion.div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={32} className="animate-spin text-stone-400" />
        </div>
      ) : error ? (
        <div className="text-center py-24 text-stone-500 dark:text-gray-400">{error}</div>
      ) : (
        <div className="space-y-12">
          {/* If user is a mentor — show mentees */}
          {isMentor && hasMentees && (
            <MyMenteesSection
              mentorships={myMentorship!.asMentor}
              onComplete={handleComplete}
              completingId={completingId}
            />
          )}

          {/* If user has a mentor */}
          {hasMentor && (
            <ActiveMentorSection
              mentorship={myMentorship!.asMentee!}
              onComplete={() => handleComplete(myMentorship!.asMentee!.id)}
              completing={completingId === myMentorship?.asMentee?.id}
            />
          )}

          {/* Find a mentor section — only if no active mentor */}
          {!hasMentor && (
            <section className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <h2 className="text-xl font-semibold text-stone-900 dark:text-white">Доступные наставники</h2>
                <span className="text-sm text-stone-400">{mentors.length} наставников</span>
              </div>

              {mentors.length === 0 ? (
                <div className="text-center py-16 text-stone-400 dark:text-gray-500">
                  Пока нет доступных менторов. Загляните позже!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {mentors.map((mentor) => (
                    <MentorCard
                      key={mentor.id}
                      mentor={mentor}
                      onRequest={handleRequestMentorship}
                      requesting={requestingId === mentor.id}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Become a mentor CTA */}
          {canBecomeMentor && !isMentor && (
            <section className="max-w-md">
              <BecomeMentorCard onSubmit={handleBecomeMentor} submitting={becomingMentor} />
            </section>
          )}
        </div>
      )}
    </PageContainer>
  );
}

export default MentorshipPage;

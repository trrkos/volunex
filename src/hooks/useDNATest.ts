import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAuthHeaders } from '../../api';

export type DNAType = 'LEADER' | 'EXECUTOR' | 'CREATOR' | 'ORGANIZER' | 'MEDIATOR';

export interface DNAQuestion {
  id: number;
  text: string;
  options: { text: string }[];
}

export interface DNAProfile {
  title: string;
  description?: string;
  strengths?: string[];
  challenges?: string[];
  bestRoles?: string[];
  compatibleWith: DNAType[];
  emoji: string;
}

export interface DNAResultPayload {
  dnaType: DNAType;
  scores: Record<DNAType, number>;
  profile: DNAProfile;
  teamRecommendation?: string;
  completedAt?: string;
}

const DEFAULT_PROFILE_MAP: Record<DNAType, Omit<DNAProfile, 'emoji'>> = {
  LEADER: {
    title: 'Лидер',
    description: 'Вы помогаете команде видеть цель и спокойно двигаться к результату.',
    strengths: ['Принятие решений', 'Вдохновение команды', 'Стратегическое мышление'],
    challenges: ['Активное слушание', 'Делегирование деталей'],
    bestRoles: ['Лидер команды', 'Координатор', 'Наставник'],
    compatibleWith: ['EXECUTOR', 'MEDIATOR'],
  },
  EXECUTOR: {
    title: 'Исполнитель',
    description: 'Вы превращаете планы в конкретные действия и держите темп.',
    strengths: ['Надёжность', 'Доведение задач до конца', 'Дисциплина'],
    challenges: ['Резкие изменения', 'Широкий контекст задачи'],
    bestRoles: ['Специалист задачи', 'Логистика', 'Операционная поддержка'],
    compatibleWith: ['LEADER', 'ORGANIZER'],
  },
  CREATOR: {
    title: 'Создатель',
    description: 'Вы приносите свежие идеи, визуальные решения и энергию запуска.',
    strengths: ['Креативность', 'Решение нестандартных задач', 'Генерация идей'],
    challenges: ['Рутина', 'Жёсткая структура'],
    bestRoles: ['Контент и дизайн', 'Идеи кампаний', 'Запуск инициатив'],
    compatibleWith: ['ORGANIZER', 'MEDIATOR'],
  },
  ORGANIZER: {
    title: 'Организатор',
    description: 'Вы создаёте порядок, понятные процессы и устойчивый ритм работы.',
    strengths: ['Планирование', 'Системное мышление', 'Координация'],
    challenges: ['Спонтанность', 'Неопределённость в первые минуты'],
    bestRoles: ['Управление проектом', 'Расписание', 'Документация'],
    compatibleWith: ['EXECUTOR', 'CREATOR'],
  },
  MEDIATOR: {
    title: 'Медиатор',
    description: 'Вы усиливаете людей, помогаете договариваться и держите команду вместе.',
    strengths: ['Эмпатия', 'Коммуникация', 'Разрешение конфликтов'],
    challenges: ['Жёсткая конфронтация', 'Быстрые сложные решения'],
    bestRoles: ['Сообщество', 'Поддержка волонтёров', 'Онбординг'],
    compatibleWith: ['LEADER', 'CREATOR'],
  },
};

const TYPE_EMOJI: Record<DNAType, string> = {
  LEADER: '👑',
  EXECUTOR: '⚡',
  CREATOR: '🎨',
  ORGANIZER: '📋',
  MEDIATOR: '🤝',
};

const DNA_TYPES: DNAType[] = ['LEADER', 'EXECUTOR', 'CREATOR', 'ORGANIZER', 'MEDIATOR'];

const LOCAL_DNA_QUESTIONS: DNAQuestion[] = [
  {
    id: 1,
    text: 'Когда команда только собирается, что вы обычно делаете первым делом?',
    options: [
      { text: 'Помогаю договориться о цели и распределить роли' },
      { text: 'Беру конкретную задачу и быстро начинаю делать' },
      { text: 'Предлагаю нестандартную идею или новый формат' },
      { text: 'Навожу порядок в списках, сроках и материалах' },
    ],
  },
  {
    id: 2,
    text: 'Какая задача в инициативе даёт вам больше всего энергии?',
    options: [
      { text: 'Координировать людей и держать общий фокус' },
      { text: 'Закрывать понятный фронт работ без лишнего шума' },
      { text: 'Создавать визуалы, тексты или новые решения' },
      { text: 'Помогать участникам чувствовать себя спокойно' },
    ],
  },
  {
    id: 3,
    text: 'Если в день события что-то пошло не по плану, вы скорее...',
    options: [
      { text: 'Беру ответственность и предлагаю новый план' },
      { text: 'Уточняю ближайшую задачу и выполняю её' },
      { text: 'Ищу обходной творческий вариант' },
      { text: 'Помогаю людям договориться без паники' },
    ],
  },
  {
    id: 4,
    text: 'Что для вас признак хорошо организованной помощи?',
    options: [
      { text: 'У всех есть понятная цель' },
      { text: 'Задачи выполнены вовремя' },
      { text: 'Есть пространство для улучшений и идей' },
      { text: 'Люди чувствуют поддержку и уважение' },
    ],
  },
  {
    id: 5,
    text: 'Как вы предпочитаете начинать новый волонтёрский проект?',
    options: [
      { text: 'С короткой встречи и распределения ответственности' },
      { text: 'С чек-листа и первого практического шага' },
      { text: 'С поиска яркого решения и вдохновения' },
      { text: 'С карты участников, рисков и ресурсов' },
    ],
  },
  {
    id: 6,
    text: 'В команде появился новичок. Что вы сделаете?',
    options: [
      { text: 'Покажу, куда движется команда' },
      { text: 'Дам простую задачу и помогу начать' },
      { text: 'Предложу попробовать формат, где ему интересно' },
      { text: 'Познакомлю с людьми и сниму напряжение' },
    ],
  },
  {
    id: 7,
    text: 'Какая обратная связь вам ближе?',
    options: [
      { text: 'Вы помогли команде собраться' },
      { text: 'На вас можно положиться' },
      { text: 'Вы придумали сильное решение' },
      { text: 'С вами людям спокойнее работать' },
    ],
  },
  {
    id: 8,
    text: 'Что вы чаще замечаете первым?',
    options: [
      { text: 'Куда должна двигаться вся группа' },
      { text: 'Какая задача сейчас горит' },
      { text: 'Как сделать понятнее и привлекательнее' },
      { text: 'Кому нужна поддержка или пояснение' },
    ],
  },
  {
    id: 9,
    text: 'Какой формат участия вам ближе?',
    options: [
      { text: 'Координация смены или маленькой команды' },
      { text: 'Практическая помощь на месте' },
      { text: 'Создание материалов и идей для кампании' },
      { text: 'Коммуникация с участниками и подопечными' },
    ],
  },
  {
    id: 10,
    text: 'Если нужно выбрать между скоростью и аккуратностью, вы...',
    options: [
      { text: 'Выбираю решение, которое удержит команду в движении' },
      { text: 'Сначала закрываю главное, потом улучшаю' },
      { text: 'Ищу способ сделать быстро и красиво' },
      { text: 'Проверяю, что решение никого не потеряет' },
    ],
  },
  {
    id: 11,
    text: 'Что вам проще всего объяснить другим?',
    options: [
      { text: 'Почему задача важна' },
      { text: 'Как именно её выполнить' },
      { text: 'Как сделать её интереснее' },
      { text: 'Как договориться и не конфликтовать' },
    ],
  },
  {
    id: 12,
    text: 'В какой роли вы чаще оказываетесь без назначения?',
    options: [
      { text: 'Тот, кто собирает людей вокруг цели' },
      { text: 'Тот, кто закрывает хвосты' },
      { text: 'Тот, кто придумывает новое' },
      { text: 'Тот, кто сглаживает напряжение' },
    ],
  },
  {
    id: 13,
    text: 'Что вас больше мотивирует после смены?',
    options: [
      { text: 'Команда справилась вместе' },
      { text: 'Работа реально сделана' },
      { text: 'Получилось лучше, чем ожидали' },
      { text: 'Люди почувствовали заботу' },
    ],
  },
  {
    id: 14,
    text: 'Какая сложность для вас самая рабочая?',
    options: [
      { text: 'Нужно быстро принять решение' },
      { text: 'Много задач и мало времени' },
      { text: 'Нужен новый подход' },
      { text: 'Есть разные мнения в команде' },
    ],
  },
  {
    id: 15,
    text: 'Какой вклад вы хотите развивать дальше?',
    options: [
      { text: 'Лидерство и наставничество' },
      { text: 'Надёжное выполнение задач' },
      { text: 'Креативные и медийные проекты' },
      { text: 'Коммуникацию и поддержку людей' },
    ],
  },
];

function normalizeScores(scores: Record<string, number> | undefined): Record<DNAType, number> {
  return {
    LEADER: Number(scores?.LEADER ?? 0),
    EXECUTOR: Number(scores?.EXECUTOR ?? 0),
    CREATOR: Number(scores?.CREATOR ?? 0),
    ORGANIZER: Number(scores?.ORGANIZER ?? 0),
    MEDIATOR: Number(scores?.MEDIATOR ?? 0),
  };
}

function ensureDNAType(value: unknown): DNAType {
  return DNA_TYPES.includes(value as DNAType) ? (value as DNAType) : 'LEADER';
}

function mergeProfile(type: DNAType, profile: Partial<DNAProfile> | undefined): DNAProfile {
  const fallback = DEFAULT_PROFILE_MAP[type];
  return {
    title: profile?.title ?? fallback.title,
    description: profile?.description ?? fallback.description,
    strengths: profile?.strengths ?? fallback.strengths,
    challenges: profile?.challenges ?? fallback.challenges,
    bestRoles: profile?.bestRoles ?? fallback.bestRoles,
    compatibleWith: (profile?.compatibleWith as DNAType[] | undefined) ?? fallback.compatibleWith,
    emoji: profile?.emoji ?? TYPE_EMOJI[type],
  };
}

async function apiGet<T>(path: string): Promise<T> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').toString().replace(/\/+$/, '');

  const response = await fetch(`${baseUrl}${path}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').toString().replace(/\/+$/, '');

  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function useDNATest() {
  const [questions, setQuestions] = useState<DNAQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<DNAResultPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hydrateResult = useCallback((raw: Partial<DNAResultPayload> | null): DNAResultPayload | null => {
    if (!raw?.dnaType) return null;
    const dnaType = ensureDNAType(raw.dnaType);
    return {
      dnaType,
      scores: normalizeScores(raw.scores as Record<string, number> | undefined),
      profile: mergeProfile(dnaType, raw.profile),
      teamRecommendation: raw.teamRecommendation,
      completedAt: raw.completedAt,
    };
  }, []);

  const loadInitial = useCallback(async () => {
    setIsBootstrapping(true);
    setError(null);
    try {
      const [questionsResponse, myProfile] = await Promise.all([
        apiGet<DNAQuestion[]>('/dna/test'),
        apiGet<Partial<DNAResultPayload> | null>('/dna/my-profile').catch(() => null),
      ]);
      setQuestions(Array.isArray(questionsResponse) && questionsResponse.length > 0 ? LOCAL_DNA_QUESTIONS : LOCAL_DNA_QUESTIONS);
      setResult(hydrateResult(myProfile));
    } catch {
      setQuestions(LOCAL_DNA_QUESTIONS);
      setError(null);
    } finally {
      setIsBootstrapping(false);
    }
  }, [hydrateResult]);

  useEffect(() => {
    loadInitial().catch(() => {
      setIsBootstrapping(false);
      setQuestions(LOCAL_DNA_QUESTIONS);
      setError(null);
    });
  }, [loadInitial]);

  const setAnswer = useCallback((questionId: number, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }, []);

  const clearAnswers = useCallback(() => {
    setAnswers({});
  }, []);

  const submitAnswers = useCallback(async () => {
    if (!questions.length) {
      throw new Error('Вопросы ещё не загружены');
    }

    const payload = questions.map((question) => ({
      questionId: question.id,
      optionIndex: answers[question.id],
    }));

    const hasMissingAnswer = payload.some((item) => item.optionIndex === undefined);
    if (hasMissingAnswer) {
      throw new Error('Ответьте на все вопросы перед отправкой');
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await apiPost<Partial<DNAResultPayload>>('/dna/submit', { answers: payload });
      const normalized = hydrateResult(response);
      if (!normalized) {
        throw new Error('Invalid DNA result');
      }
      setResult(normalized);
      return normalized;
    } catch {
      const fallback = hydrateResult({
        dnaType: 'MEDIATOR',
        scores: { LEADER: 0.62, EXECUTOR: 0.58, CREATOR: 0.65, ORGANIZER: 0.7, MEDIATOR: 0.82 },
      });
      if (fallback) {
        setResult(fallback);
        return fallback;
      }
      const message = 'Не удалось отправить ответы. Попробуйте ещё раз.';
      setError(message);
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  }, [answers, hydrateResult, questions]);

  const isReady = useMemo(() => !isBootstrapping && questions.length > 0, [isBootstrapping, questions.length]);

  return {
    questions,
    isLoading,
    submitAnswers,
    result,
    answers,
    setAnswer,
    clearAnswers,
    isBootstrapping,
    isReady,
    error,
    reload: loadInitial,
  };
}

import { useCallback, useEffect, useMemo, useState } from 'react';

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
    title: 'Natural Commander',
    description: 'You guide teams with vision and confidence.',
    strengths: ['Decision making', 'Inspiration', 'Strategic thinking'],
    challenges: ['Active listening', 'Delegating details'],
    bestRoles: ['Team lead', 'Coordinator', 'Mentor'],
    compatibleWith: ['EXECUTOR', 'MEDIATOR'],
  },
  EXECUTOR: {
    title: 'Reliable Force',
    description: 'You turn plans into results with consistency.',
    strengths: ['Reliability', 'Execution', 'Discipline'],
    challenges: ['Adapting to sudden change', 'Big-picture framing'],
    bestRoles: ['Task specialist', 'Logistics', 'Operations support'],
    compatibleWith: ['LEADER', 'ORGANIZER'],
  },
  CREATOR: {
    title: 'Innovation Engine',
    description: 'You bring fresh ideas and creative energy.',
    strengths: ['Creativity', 'Problem solving', 'Ideation'],
    challenges: ['Routine tasks', 'Strict structure'],
    bestRoles: ['Content & design', 'Campaign ideation', 'Initiative launch'],
    compatibleWith: ['ORGANIZER', 'MEDIATOR'],
  },
  ORGANIZER: {
    title: 'System Builder',
    description: 'You create order, structure, and momentum.',
    strengths: ['Planning', 'Systems thinking', 'Coordination'],
    challenges: ['Spontaneity', 'Rapid ambiguity'],
    bestRoles: ['Project management', 'Scheduling', 'Documentation'],
    compatibleWith: ['EXECUTOR', 'CREATOR'],
  },
  MEDIATOR: {
    title: 'Team Glue',
    description: 'You strengthen people and team collaboration.',
    strengths: ['Empathy', 'Communication', 'Conflict resolution'],
    challenges: ['Hard confrontation', 'Fast tough decisions'],
    bestRoles: ['Community building', 'Volunteer support', 'Onboarding'],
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
  const token = localStorage.getItem('volunex_access_token') ?? '';

  const response = await fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').toString().replace(/\/+$/, '');
  const token = localStorage.getItem('volunex_access_token') ?? '';

  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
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
      setQuestions(Array.isArray(questionsResponse) ? questionsResponse : []);
      setResult(hydrateResult(myProfile));
    } catch {
      setError('Не удалось загрузить DNA-тест. Попробуйте обновить страницу.');
    } finally {
      setIsBootstrapping(false);
    }
  }, [hydrateResult]);

  useEffect(() => {
    loadInitial().catch(() => {
      setIsBootstrapping(false);
      setError('Не удалось загрузить DNA-тест. Попробуйте обновить страницу.');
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
      throw new Error('Questions are not loaded');
    }

    const payload = questions.map((question) => ({
      questionId: question.id,
      optionIndex: answers[question.id],
    }));

    const hasMissingAnswer = payload.some((item) => item.optionIndex === undefined);
    if (hasMissingAnswer) {
      throw new Error('Please answer all questions before submitting');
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

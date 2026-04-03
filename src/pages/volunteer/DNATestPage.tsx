import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ChevronDown, Share2 } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/ui';
import { PageContainer } from '../../../components/ui/Layouts';
import { DNAType, useDNATest } from '../../hooks/useDNATest';

type Screen = 'intro' | 'test' | 'loading' | 'result';

const TYPE_META: Record<DNAType, { emoji: string; name: string; subtitle: string }> = {
  LEADER: { emoji: '👑', name: 'Leader', subtitle: 'Natural Commander' },
  EXECUTOR: { emoji: '⚡', name: 'Executor', subtitle: 'Reliable Force' },
  CREATOR: { emoji: '🎨', name: 'Creator', subtitle: 'Innovation Engine' },
  ORGANIZER: { emoji: '📋', name: 'Organizer', subtitle: 'System Builder' },
  MEDIATOR: { emoji: '🤝', name: 'Mediator', subtitle: 'Team Glue' },
};

const ORDER: DNAType[] = ['LEADER', 'EXECUTOR', 'CREATOR', 'ORGANIZER', 'MEDIATOR'];

const slideVariants = {
  enter: (direction: number) => ({ x: direction > 0 ? 120 : -120, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction > 0 ? -120 : 120, opacity: 0 }),
};

function DNALoading() {
  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center">
      <div className="text-center">
        <div className="relative mx-auto mb-8 h-24 w-24">
          <div className="absolute inset-0 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-[spin_1.6s_linear_infinite]" />
          <div className="absolute inset-3 rounded-full border-4 border-emerald-100 border-b-emerald-500 animate-[spin_1.2s_linear_infinite_reverse]" />
          <div className="absolute inset-8 rounded-full bg-emerald-500/20" />
        </div>
        <h2 className="text-2xl font-serif text-stone-900">Analyzing your volunteer profile...</h2>
        <p className="mt-2 text-stone-500">Matching with 10,000+ volunteer patterns</p>
      </div>
    </div>
  );
}

export default function DNATestPage() {
  const navigate = useNavigate();
  const {
    questions,
    isLoading,
    submitAnswers,
    result,
    answers,
    setAnswer,
    isBootstrapping,
    error,
  } = useDNATest();

  const [screen, setScreen] = useState<Screen>('intro');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isGrowthOpen, setIsGrowthOpen] = useState(false);
  const autoNextRef = useRef<number | null>(null);

  const current = questions[currentQuestion];
  const selectedOption = current ? answers[current.id] : undefined;
  const progress = questions.length ? ((currentQuestion + 1) / questions.length) * 100 : 0;

  useEffect(() => {
    if (result && screen !== 'loading') {
      setScreen('result');
    }
  }, [result, screen]);

  useEffect(() => {
    return () => {
      if (autoNextRef.current) {
        window.clearTimeout(autoNextRef.current);
      }
    };
  }, []);

  const goNext = useCallback(() => {
    if (!questions.length) return;
    if (currentQuestion < questions.length - 1) {
      setDirection(1);
      setCurrentQuestion((prev) => prev + 1);
      return;
    }
    setScreen('loading');
    submitAnswers()
      .then(() => setScreen('result'))
      .catch(() => setScreen('test'));
  }, [currentQuestion, questions.length, submitAnswers]);

  const goBack = useCallback(() => {
    if (currentQuestion === 0) return;
    if (autoNextRef.current) {
      window.clearTimeout(autoNextRef.current);
      autoNextRef.current = null;
    }
    setDirection(-1);
    setCurrentQuestion((prev) => prev - 1);
  }, [currentQuestion]);

  const handleSelect = useCallback(
    (optionIndex: number) => {
      if (!current) return;
      setAnswer(current.id, optionIndex);
      if (autoNextRef.current) window.clearTimeout(autoNextRef.current);
      autoNextRef.current = window.setTimeout(() => {
        goNext();
      }, 400);
    },
    [current, goNext, setAnswer],
  );

  const radarData = useMemo(() => {
    if (!result) return [];
    return ORDER.map((type) => ({
      axis: TYPE_META[type].name,
      score: Math.round((result.scores[type] ?? 0) * 100),
      fullMark: 100,
    }));
  }, [result]);

  const handleShare = useCallback(async () => {
    if (!result) return;
    const shareUrl = `${window.location.origin}/volunteer/dna`;
    const text = `I am ${TYPE_META[result.dnaType].emoji} ${TYPE_META[result.dnaType].name} on Dobro.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Volunteer DNA', text, url: shareUrl });
        return;
      } catch {
        // user cancelled native share
      }
    }
    await navigator.clipboard.writeText(`${text} ${shareUrl}`);
  }, [result]);

  return (
    <PageContainer>
      {screen !== 'loading' && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {isBootstrapping ? (
        <DNALoading />
      ) : (
        <>
          {screen === 'intro' && (
            <div className="min-h-[calc(100vh-12rem)] flex items-center">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-6xl mx-auto text-center"
              >
                <h1 className="text-4xl md:text-6xl font-serif text-stone-900 tracking-tight">
                  Discover Your Volunteer DNA 🧬
                </h1>
                <p className="mt-4 text-lg text-stone-500">
                  15 questions · 5 minutes · Discover your volunteer superpower
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {ORDER.map((type) => (
                    <div key={type} className="rounded-2xl border border-stone-200 bg-white px-3 py-4">
                      <div className="text-2xl">{TYPE_META[type].emoji}</div>
                      <div className="mt-2 text-sm font-semibold text-stone-800">{TYPE_META[type].name}</div>
                    </div>
                  ))}
                </div>

                <Button
                  onClick={() => setScreen('test')}
                  className="mt-8 bg-green-600 hover:bg-green-700 text-white px-10 py-3 text-lg"
                >
                  Start Discovery
                </Button>

                {result && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setScreen('result')}
                      className="text-sm text-emerald-700 hover:text-emerald-800 underline underline-offset-4"
                    >
                      Already took the test? Skip to my result
                    </button>
                  </div>
                )}
              </motion.div>
            </div>
          )}

          {screen === 'test' && current && (
            <div className="min-h-[calc(100vh-12rem)] flex items-center">
              <div className="w-full max-w-3xl mx-auto">
                <div className="mb-8">
                  <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                    <motion.div
                      className="h-full bg-green-600"
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.35 }}
                    />
                  </div>
                  <p className="mt-3 text-sm text-stone-500">
                    Question {currentQuestion + 1} of 15
                  </p>
                </div>

                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={current.id}
                    custom={direction}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.25 }}
                  >
                    <h2 className="text-center text-3xl font-serif text-stone-900 max-w-2xl mx-auto">
                      {current.text}
                    </h2>

                    <div className="mt-8 space-y-3">
                      {current.options.map((option, index) => {
                        const isSelected = selectedOption === index;
                        return (
                          <motion.button
                            key={`${current.id}-${index}`}
                            type="button"
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.995 }}
                            animate={isSelected ? { scale: [1, 1.02, 1] } : { scale: 1 }}
                            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                            onClick={() => handleSelect(index)}
                            className={`w-full rounded-2xl border-2 px-5 py-4 text-left transition-colors ${
                              isSelected
                                ? 'border-green-600 bg-green-600 text-white'
                                : 'border-stone-200 bg-white text-stone-800 hover:border-green-600'
                            }`}
                          >
                            <span className="text-base">{option.text}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-8 flex items-center justify-between">
                  <Button variant="ghost" onClick={goBack} disabled={currentQuestion === 0}>
                    Back
                  </Button>
                  <Button
                    onClick={goNext}
                    disabled={selectedOption === undefined || isLoading}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    Next <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {(screen === 'loading' || isLoading) && <DNALoading />}

          {screen === 'result' && result && (
            <div className="py-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-5xl mx-auto"
              >
                <DNAConfetti />

                <div className="text-center">
                  <motion.div
                    initial={{ y: 0 }}
                    animate={{ y: [0, -8, 0] }}
                    transition={{ repeat: Infinity, duration: 1.8 }}
                    className="text-[5rem] leading-none"
                  >
                    {TYPE_META[result.dnaType].emoji}
                  </motion.div>
                  <h1 className="mt-3 text-4xl md:text-5xl font-serif text-stone-900">
                    You are a {result.dnaType} {TYPE_META[result.dnaType].emoji}
                  </h1>
                  <p className="mt-2 text-xl text-stone-500">
                    {result.profile.title || TYPE_META[result.dnaType].subtitle}
                  </p>
                </div>

                <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-6">
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData} outerRadius="70%">
                        <defs>
                          <linearGradient id="dnaRadarFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#16a34a" stopOpacity={0.5} />
                            <stop offset="100%" stopColor="#16a34a" stopOpacity={0.12} />
                          </linearGradient>
                        </defs>
                        <PolarGrid stroke="#e7e5e4" />
                        <PolarAngleAxis dataKey="axis" tick={{ fill: '#57534e', fontSize: 12 }} />
                        <PolarRadiusAxis domain={[0, 100]} tick={{ fill: '#a8a29e', fontSize: 10 }} />
                        <Radar
                          dataKey="score"
                          stroke="#16a34a"
                          fill="url(#dnaRadarFill)"
                          fillOpacity={1}
                          strokeWidth={2}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-stone-200 bg-white p-5">
                    <h3 className="font-semibold text-stone-900">💪 Strengths</h3>
                    <ul className="mt-3 space-y-2 text-sm text-stone-600">
                      {(result.profile.strengths ?? []).slice(0, 4).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-5">
                    <h3 className="font-semibold text-stone-900">🎯 Best Roles</h3>
                    <ul className="mt-3 space-y-2 text-sm text-stone-600">
                      {(result.profile.bestRoles ?? []).slice(0, 4).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-5">
                    <h3 className="font-semibold text-stone-900">⚡ Compatible With</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(result.profile.compatibleWith ?? []).slice(0, 2).map((type) => (
                        <span
                          key={type}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700"
                        >
                          {TYPE_META[type].emoji} {TYPE_META[type].name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-stone-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsGrowthOpen((prev) => !prev)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left"
                  >
                    <span className="font-semibold text-stone-900">Areas to grow</span>
                    <ChevronDown
                      size={18}
                      className={`text-stone-500 transition-transform ${isGrowthOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isGrowthOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="px-5 pb-4"
                      >
                        <ul className="space-y-2 text-sm text-stone-600">
                          {(result.profile.challenges ?? []).map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mt-8 flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="secondary"
                    onClick={handleShare}
                    className="gap-2"
                  >
                    <Share2 size={16} /> Share my DNA
                  </Button>
                  <Button
                    className="bg-green-600 hover:bg-green-700 text-white"
                    onClick={() => navigate(`/opportunities?dna=${result.dnaType}`)}
                  >
                    Explore opportunities for {TYPE_META[result.dnaType].name}s
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/volunteer/journey')}>
                    Back to Journey
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}

function DNAConfetti() {
  useEffect(() => {
    let mounted = true;
    import('canvas-confetti')
      .then((mod) => {
        if (!mounted) return;
        mod.default({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#16a34a', '#22c55e', '#86efac', '#facc15'],
        });
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  return null;
}

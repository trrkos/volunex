import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useAppStore } from '../../../store';
import { assistantChat } from '../../../api/client';
import { getCategoryLabel } from '../../../utils/categoryLabels';

/* ─── Types ─────────────────────────────────── */

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  opportunities?: OpportunityCard[] | null;
  followUpSuggestions?: string[];
  method?: 'rag' | 'rule_based_fallback';
}

interface OpportunityCard {
  id: string;
  title: string;
  category?: string;
  location?: string;
  city?: string;
}

interface AssistantResponse {
  answer: string;
  reply?: string;
  method: 'rag' | 'rule_based_fallback';
  referencedOpportunityIds: string[];
  opportunities: OpportunityCard[] | null;
  contextCount: number;
  intent?: string;
  followUpSuggestions?: string[];
}

type QuickAction =
  | { type: 'send_query'; label: string; message: string }
  | { type: 'ask_city'; label: string }
  | { type: 'show_topics'; label: string };

type PendingClarification = 'city' | null;

interface AssistantConversationContext {
  lastMeaningfulQuery: string | null;
  lastTopicQuery: string | null;
  lastCity: string | null;
  pendingClarification: PendingClarification;
}

/* ─── Constants ─────────────────────────────── */

const STORAGE_PREFIX = 'chat_history_';
const SIZE_STORAGE_KEY = 'volunex_assistant_expanded';
const MAX_MESSAGES = 20;
const PULSE_DELAY_MS = 20_000;
const ASSISTANT_DISCOVERY_ROUTES = ['/', '/opportunities', '/search', '/map', '/recommendations'];
const CITY_SUGGESTIONS = ['Москва', 'Санкт-Петербург', 'Казань', 'Екатеринбург', 'Новосибирск'];
const TOPIC_SUGGESTIONS = ['Животные', 'Экология', 'Помощь детям', 'Пожилые', 'Онлайн', 'Здоровье', 'Культура', 'Спорт'];
const SEND_QUERY_BY_LABEL: Record<string, string> = {
  'найти на выходных': 'на выходных',
  'найти возможности': 'показать темы волонтёрства',
  'помощь детям': 'помочь детям',
  животные: 'помочь животным',
  экология: 'экология',
  пожилые: 'помочь пожилым',
  онлайн: 'онлайн-волонтёрство',
  здоровье: 'помочь в сфере здоровья',
  культура: 'культура',
  спорт: 'спорт',
  москва: 'проекты в Москве',
  'санкт-петербург': 'проекты в Санкт-Петербурге',
  казань: 'проекты в Казани',
  екатеринбург: 'проекты в Екатеринбурге',
  новосибирск: 'проекты в Новосибирске',
};

/* ─── Persistence helpers ───────────────────── */

function loadHistory(userId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as ChatMessage[]).slice(-MAX_MESSAGES) : [];
  } catch {
    return [];
  }
}

function saveHistory(userId: string, messages: ChatMessage[]): void {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${userId}`,
      JSON.stringify(messages.slice(-MAX_MESSAGES)),
    );
  } catch { /* ignore quota */ }
}

function loadExpandedPreference(): boolean {
  try {
    return localStorage.getItem(SIZE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveExpandedPreference(value: boolean): void {
  try {
    localStorage.setItem(SIZE_STORAGE_KEY, String(value));
  } catch { /* ignore storage */ }
}

function normalizeActionLabel(label: string): string {
  return label.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').trim();
}

function quickActionFromLabel(label: string): QuickAction {
  const normalized = normalizeActionLabel(label);
  if (normalized === 'уточнить город') return { type: 'ask_city', label };
  if (normalized === 'показать другие темы' || normalized === 'найти возможности') {
    return { type: 'show_topics', label };
  }
  return {
    type: 'send_query',
    label,
    message: SEND_QUERY_BY_LABEL[normalized] ?? label,
  };
}

function hasTopicCue(normalized: string): boolean {
  return /животн|собак|кош|приют|эколог|субботник|дет|школь|учен|подрост|образован|обучен|урок|настав|пожил|пенсионер|здоров|медицин|донор|культур|музей|спорт|онлайн|удален|дистанцион/i.test(normalized);
}

function extractCity(text: string): string | null {
  const normalized = normalizeActionLabel(text);
  if (/москв/i.test(normalized)) return 'Москва';
  if (/санкт|петербург|питер|спб/i.test(normalized)) return 'Санкт-Петербург';
  if (/казан/i.test(normalized)) return 'Казань';
  if (/екатеринбург/i.test(normalized)) return 'Екатеринбург';
  if (/новосибирск/i.test(normalized)) return 'Новосибирск';
  return null;
}

function extractTopicQuery(text: string): string | null {
  const normalized = normalizeActionLabel(text);
  if (/животн|собак|кош|приют/i.test(normalized)) return 'помочь животным';
  if (/эколог|субботник|раздельн|природ/i.test(normalized)) return 'экология';
  if (/дет|школь|учен|подрост|образован|обучен|урок|настав/i.test(normalized)) return 'помочь детям';
  if (/пожил|пенсионер/i.test(normalized)) return 'помочь пожилым';
  if (/здоров|медицин|донор/i.test(normalized)) return 'помочь в сфере здоровья';
  if (/культур|музей|театр|фестиваль/i.test(normalized)) return 'культура';
  if (/спорт|забег|турнир|трениров/i.test(normalized)) return 'спорт';
  if (/онлайн|удален|дистанцион/i.test(normalized)) return 'онлайн-волонтёрство';
  return null;
}

function isCityClarification(text: string): boolean {
  const normalized = normalizeActionLabel(text);
  return /(москв|санкт|петербург|питер|спб|казан|екатеринбург|новосибирск)/i.test(normalized) && !hasTopicCue(normalized);
}

function isFormatClarification(text: string): boolean {
  const normalized = normalizeActionLabel(text);
  return /(выходн|вечер|онлайн|удален|дистанцион|без опыта|нович)/i.test(normalized) && !hasTopicCue(normalized);
}

function isContextualFormatClarification(text: string): boolean {
  const normalized = normalizeActionLabel(text);
  return /(выходн|вечер|без опыта|нович)/i.test(normalized) && !hasTopicCue(normalized);
}

function buildContextualRequest(text: string, context: AssistantConversationContext): string {
  const topic = extractTopicQuery(text);
  const city = extractCity(text);
  const rememberedTopic = context.lastTopicQuery ?? context.lastMeaningfulQuery;
  const rememberedCity = context.lastCity;

  if (topic && !city && rememberedCity) {
    return `${topic} ${rememberedCity}`.trim();
  }
  if (city && !topic && rememberedTopic) {
    return `${rememberedTopic} ${city}`.trim();
  }
  if (context.pendingClarification === 'city' && city && rememberedTopic) {
    return `${rememberedTopic} ${city}`.trim();
  }
  if (isContextualFormatClarification(text) && (rememberedTopic || rememberedCity)) {
    return [rememberedTopic, rememberedCity, text].filter(Boolean).join(' ');
  }
  return text;
}

function hasAssistantContext(context: AssistantConversationContext): boolean {
  return !!context.lastTopicQuery || !!context.lastCity || !!context.lastMeaningfulQuery;
}

function shouldRememberMeaningfulQuery(requestText: string, response: AssistantResponse): boolean {
  if ((response.opportunities?.length ?? 0) === 0) return false;
  if (isCityClarification(requestText) || isFormatClarification(requestText)) return false;
  return true;
}

/* ─── API call ──────────────────────────────── */

async function sendToAssistant(
  message: string,
  history: ChatMessage[],
): Promise<AssistantResponse> {
  return assistantChat({
    message,
    conversationHistory: history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });
}

/* ─── Sub-components ────────────────────────── */

const TypingIndicator: React.FC = () => (
  <div className="flex items-center gap-1 px-4 py-3">
    {[0, 1, 2].map((i) => (
      <motion.span
        key={i}
        className="w-2 h-2 rounded-full bg-stone-400"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
      />
    ))}
  </div>
);

const OpportunityMiniCard: React.FC<{
  opp: OpportunityCard;
  onView: (id: string) => void;
}> = ({ opp, onView }) => (
  <div className="mt-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
    <p className="font-medium text-sm text-stone-800 leading-snug">{opp.title}</p>
    <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
      {opp.category && <span>{getCategoryLabel(opp.category)}</span>}
      {(opp.city || opp.location) && (
        <>
          <span>·</span>
          <span>{opp.city || opp.location}</span>
        </>
      )}
    </div>
    <button
      onClick={() => onView(opp.id)}
      className="mt-2 text-xs font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
    >
      Подробнее →
    </button>
  </div>
);

const MessageBubble: React.FC<{
  msg: ChatMessage;
  onViewOpportunity: (id: string) => void;
}> = ({ msg, onViewOpportunity }) => {
  const isUser = msg.role === 'user';
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-emerald-600 text-white rounded-br-md'
            : 'bg-white text-stone-800 border border-stone-200 rounded-bl-md shadow-sm'
        }`}
      >
        <p className="whitespace-pre-wrap">{msg.content}</p>
        {!isUser && msg.method === 'rule_based_fallback' && (
          <div className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-100">
            Ответ по найденным данным
          </div>
        )}
        {msg.opportunities && msg.opportunities.length > 0 && (
          <div className="mt-2 space-y-2">
            {msg.opportunities.map((opp) => (
              <OpportunityMiniCard
                key={opp.id}
                opp={opp}
                onView={onViewOpportunity}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

const FollowUpSuggestions: React.FC<{
  suggestions: string[];
  onSelect: (action: QuickAction) => void;
}> = ({ suggestions, onSelect }) => {
  if (!suggestions.length) return null;
  return (
    <div className="flex flex-wrap gap-2 pb-1 px-1">
      {suggestions.map((s) => (
        <button
          key={s}
          onClick={() => onSelect(quickActionFromLabel(s))}
          className="flex-shrink-0 px-3 py-1.5 text-xs font-medium rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors whitespace-nowrap"
        >
          {s}
        </button>
      ))}
    </div>
  );
};

/* ─── Icons ─────────────────────────────────── */

const ChatIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const CloseIcon: React.FC = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

const SendIcon: React.FC = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

/* ─── Main component ────────────────────────── */

export const ChatAssistant: React.FC = () => {
  const { currentUser } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [showPulse, setShowPulse] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastSuggestions, setLastSuggestions] = useState<string[]>([]);
  const [isExpanded, setIsExpanded] = useState(loadExpandedPreference);
  const [assistantContext, setAssistantContext] = useState<AssistantConversationContext>({
    lastMeaningfulQuery: null,
    lastTopicQuery: null,
    lastCity: null,
    pendingClarification: null,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasOpenedRef = useRef(false);

  const userId = currentUser?.id;
  const isAdminSurface = location.pathname.startsWith('/admin') || location.pathname.startsWith('/moderation');
  const isDiscoverySurface = ASSISTANT_DISCOVERY_ROUTES.some((route) => {
    if (route === '/') return location.pathname === '/';
    return location.pathname === route || location.pathname.startsWith(`${route}/`);
  });
  const shouldShowAssistant = !isAdminSurface && isDiscoverySurface;

  useEffect(() => {
    if (!shouldShowAssistant) {
      setIsOpen(false);
      setShowPulse(false);
    }
  }, [shouldShowAssistant]);

  useEffect(() => {
    if (userId) {
      setMessages(loadHistory(userId));
    }
  }, [userId]);

  useEffect(() => {
    if (userId && messages.length > 0) {
      saveHistory(userId, messages);
    }
  }, [messages, userId]);

  useEffect(() => {
    if (hasOpenedRef.current) return;
    const timer = setTimeout(() => {
      if (!hasOpenedRef.current) setShowPulse(true);
    }, PULSE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (isOpen) {
      textareaRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    saveExpandedPreference(isExpanded);
  }, [isExpanded]);

  useEffect(() => {
    if (!shouldShowAssistant) return;
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        setIsOpen((prev) => {
          if (!prev) {
            hasOpenedRef.current = true;
            setShowPulse(false);
          }
          return !prev;
        });
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [shouldShowAssistant, isOpen]);

  const sendMessage = useCallback(
    async (text: string, options?: { displayText?: string; requestText?: string }) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;
      if (trimmed.length < 2) {
        const validationMsg: ChatMessage = {
          role: 'assistant',
          content: 'Напишите чуть подробнее, чтобы я смог подобрать возможности.',
          method: 'rule_based_fallback',
        };
        setMessages((prev) => [...prev, validationMsg]);
        return;
      }

      const displayText = options?.displayText?.trim() || trimmed;
      if (isContextualFormatClarification(trimmed) && !hasAssistantContext(assistantContext)) {
        const userMsg: ChatMessage = { role: 'user', content: displayText };
        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: 'Сначала выберите тему или город, а потом я найду варианты на выходных.',
          followUpSuggestions: TOPIC_SUGGESTIONS,
          method: 'rule_based_fallback',
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        setInput('');
        setLastSuggestions(TOPIC_SUGGESTIONS);
        textareaRef.current?.focus();
        return;
      }

      const requestText = (options?.requestText ?? buildContextualRequest(trimmed, assistantContext)).trim();
      const userMsg: ChatMessage = { role: 'user', content: displayText };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsLoading(true);
      setLastSuggestions([]);

      try {
        const response = await sendToAssistant(requestText, [...messages, userMsg]);
        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: response.answer ?? response.reply ?? '',
          opportunities: response.opportunities ?? [],
          followUpSuggestions: response.followUpSuggestions,
          method: response.method,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setLastSuggestions(response.followUpSuggestions ?? []);
        setAssistantContext((prev) => ({
          lastMeaningfulQuery: shouldRememberMeaningfulQuery(requestText, response)
            ? requestText
            : prev.lastMeaningfulQuery,
          lastTopicQuery: extractTopicQuery(requestText) ?? prev.lastTopicQuery,
          lastCity: extractCity(requestText) ?? prev.lastCity,
          pendingClarification: null,
        }));
      } catch {
        const errorMsg: ChatMessage = {
          role: 'assistant',
          content: 'Произошла ошибка. Попробуйте ещё раз.',
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setIsLoading(false);
        textareaRef.current?.focus();
      }
    },
    [assistantContext, isLoading, messages],
  );

  const handleQuickAction = useCallback(
    (action: QuickAction) => {
      if (action.type === 'send_query') {
        void sendMessage(action.message, { displayText: action.label });
        return;
      }

      if (action.type === 'ask_city') {
        setAssistantContext((prev) => ({ ...prev, pendingClarification: 'city' }));
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: 'В каком городе вы хотите искать проекты? Например: Москва, Санкт-Петербург, Казань.',
            followUpSuggestions: CITY_SUGGESTIONS,
          },
        ]);
        setLastSuggestions(CITY_SUGGESTIONS);
        textareaRef.current?.focus();
        return;
      }

      setAssistantContext((prev) => ({ ...prev, pendingClarification: null }));
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Выберите тему, которая вам ближе:',
          followUpSuggestions: TOPIC_SUGGESTIONS,
        },
      ]);
      setLastSuggestions(TOPIC_SUGGESTIONS);
      textareaRef.current?.focus();
    },
    [sendMessage],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleViewOpportunity = (id: string) => {
    navigate(`/opportunities/${id}`);
    setIsOpen(false);
  };

  const toggleOpen = () => {
    setIsOpen((prev) => {
      if (!prev) {
        hasOpenedRef.current = true;
        setShowPulse(false);
      }
      return !prev;
    });
  };

  if (!currentUser || !shouldShowAssistant) return null;

  const panelPositionClass = isExpanded ? 'bottom-4 right-4' : 'bottom-24 right-6';
  const panelSize = isExpanded
    ? { width: 'min(760px, calc(100vw - 2rem))', height: 'min(760px, calc(100dvh - 2rem))' }
    : { width: 'min(380px, calc(100vw - 2rem))', height: 'min(520px, calc(100dvh - 8rem))' };

  return (
    <>
      {/* Chat window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`fixed ${panelPositionClass} z-50 flex flex-col bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden`}
            style={panelSize}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white flex-shrink-0">
              <div className="flex items-center gap-2">
                <ChatIcon className="w-5 h-5" />
                <span className="font-semibold text-sm">Волонтёрский ассистент</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="p-1 rounded hover:bg-white/20 transition-colors"
                  aria-label={isExpanded ? 'Уменьшить окно' : 'Увеличить окно'}
                  title={isExpanded ? 'Уменьшить окно' : 'Увеличить окно'}
                >
                  {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded hover:bg-white/20 transition-colors"
                  aria-label="Закрыть"
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 bg-stone-50">
              {messages.length === 0 && !isLoading && (
                <div className="flex flex-col items-center justify-center h-full text-center text-stone-500 px-4">
                  <ChatIcon className="w-10 h-10 mb-3 text-emerald-400" />
                  <p className="text-sm font-medium text-stone-700">
                    Привет! Я — ваш волонтёрский ассистент
                  </p>
                  <p className="text-xs mt-1 text-stone-400">
                    Расскажите, что вас интересует, и я подберу подходящие возможности.
                  </p>
                  <div className="mt-4 w-full">
                    <FollowUpSuggestions
                      suggestions={[
                        'Найти возможности',
                        'Экология',
                        'Как подать заявку?',
                      ]}
                      onSelect={handleQuickAction}
                    />
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <MessageBubble
                  key={i}
                  msg={msg}
                  onViewOpportunity={handleViewOpportunity}
                />
              ))}

              {isLoading && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>

            {/* Follow-up suggestions */}
            {lastSuggestions.length > 0 && !isLoading && (
              <div className="px-4 py-2 border-t border-stone-100 bg-white flex-shrink-0">
                <FollowUpSuggestions
                  suggestions={lastSuggestions}
                  onSelect={handleQuickAction}
                />
              </div>
            )}

            {/* Input area */}
            <div className="px-4 py-3 border-t border-stone-200 bg-white flex-shrink-0">
              <div className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Напишите сообщение..."
                  rows={1}
                  className="flex-1 resize-none rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-400 transition-all"
                  style={{ maxHeight: 100 }}
                  onInput={(e) => {
                    const el = e.currentTarget;
                    el.style.height = 'auto';
                    el.style.height = `${Math.min(el.scrollHeight, 100)}px`;
                  }}
                />
                <button
                  onClick={() => sendMessage(input)}
                  disabled={!input.trim() || isLoading}
                  className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                  aria-label="Отправить"
                >
                  <SendIcon />
                </button>
              </div>
              <p className="text-[10px] text-stone-400 mt-1.5 text-center">
                Ctrl+Space — открыть/закрыть · Enter — отправить
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FAB button */}
      {(!isOpen || !isExpanded) && (
        <motion.button
          onClick={toggleOpen}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg hover:shadow-xl hover:from-emerald-600 hover:to-emerald-700 transition-all flex items-center justify-center group"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Найти подходящую возможность"
          title="Найти подходящую возможность"
        >
          {isOpen ? (
            <CloseIcon />
          ) : (
            <ChatIcon className="w-6 h-6" />
          )}

          {/* Pulse ring */}
          {showPulse && !isOpen && (
            <span className="absolute inset-0 rounded-full animate-ping bg-emerald-400 opacity-30" />
          )}
        </motion.button>
      )}

      {/* Tooltip */}
      {!isOpen && showPulse && (
        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          className="fixed bottom-8 right-[5.5rem] z-50 bg-stone-800 text-white text-xs font-medium px-3 py-1.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          Найти подходящую возможность
          <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-stone-800 rotate-45" />
        </motion.div>
      )}
    </>
  );
};

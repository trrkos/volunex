import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, CheckCheck, Loader2 } from 'lucide-react';
import { getAuthToken } from '../api/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TagSuggestions {
  categories: string[];
  tags: string[];
  target_audience: string;
  time_commitment: 'low' | 'medium' | 'high';
  confidence: number;
  sdg_goals: string[];
}

export type SuggestionState = 'idle' | 'loading' | 'ready' | 'error';

// ---------------------------------------------------------------------------
// API call
// ---------------------------------------------------------------------------

export async function fetchTagSuggestions(
  title: string,
  description: string,
): Promise<TagSuggestions> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const token = getAuthToken();
  const res = await fetch(`${baseUrl}/opportunities/suggest-tags`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ title, description }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    throw new Error(`suggest-tags: ${res.status}`);
  }
  return res.json() as Promise<TagSuggestions>;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const TimeCommitmentBadge = ({ level }: { level: 'low' | 'medium' | 'high' }) => {
  const config = {
    low: { label: 'Low', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    medium: { label: 'Medium', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    high: { label: 'High', color: 'bg-red-100 text-red-700 border-red-200' },
  }[level];

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${config.color}`}
    >
      {config.label}
    </span>
  );
};

interface ChipProps {
  label: string;
  confirmed?: boolean;
  onClick: () => void;
}

const Chip: React.FC<ChipProps> = ({ label, confirmed, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border transition-all
      ${
        confirmed
          ? 'bg-stone-900 text-white border-stone-900 shadow-md'
          : 'bg-white text-stone-600 border-stone-200 hover:border-amber-400 hover:text-amber-700 hover:bg-amber-50'
      }`}
  >
    {confirmed && <CheckCheck size={11} />}
    {label}
  </button>
);

// ---------------------------------------------------------------------------
// Main panel
// ---------------------------------------------------------------------------

interface TagSuggestionPanelProps {
  state: SuggestionState;
  suggestions: TagSuggestions | null;
  /** Tags already present in the form (to mark confirmed chips) */
  activeTags: string[];
  /** Categories already present in the form */
  activeCategories: string[];
  onToggleTag: (tag: string) => void;
  onToggleCategory: (cat: string) => void;
  onAddAll: () => void;
  onDismiss: () => void;
}

export const TagSuggestionPanel: React.FC<TagSuggestionPanelProps> = ({
  state,
  suggestions,
  activeTags,
  activeCategories,
  onToggleTag,
  onToggleCategory,
  onAddAll,
  onDismiss,
}) => {
  const isVisible = state !== 'idle';

  const SDG_COLORS: Record<string, string> = {
    'SDG 1': 'bg-red-100 text-red-700 border-red-200',
    'SDG 2': 'bg-yellow-100 text-yellow-700 border-yellow-200',
    'SDG 3': 'bg-green-100 text-green-700 border-green-200',
    'SDG 4': 'bg-red-200 text-red-800 border-red-300',
    'SDG 5': 'bg-orange-100 text-orange-700 border-orange-200',
    'SDG 6': 'bg-sky-100 text-sky-700 border-sky-200',
    'SDG 8': 'bg-purple-100 text-purple-700 border-purple-200',
    'SDG 10': 'bg-pink-100 text-pink-700 border-pink-200',
    'SDG 11': 'bg-amber-100 text-amber-700 border-amber-200',
    'SDG 13': 'bg-lime-100 text-lime-700 border-lime-200',
    'SDG 15': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'SDG 17': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="tag-suggestion-panel"
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          <div className="mt-4 p-5 rounded-2xl border border-amber-200 bg-amber-50/60 backdrop-blur-sm shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-amber-400/20 flex items-center justify-center">
                  <Sparkles size={14} className="text-amber-600" />
                </div>
                <span className="text-sm font-bold text-stone-800 uppercase tracking-wider">
                  AI Suggestions
                </span>
                {suggestions && (
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                    {Math.round(suggestions.confidence * 100)}% confidence
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="text-[11px] font-bold uppercase tracking-wider text-stone-400 hover:text-stone-700 transition-colors flex items-center gap-1"
              >
                <X size={13} />
                Dismiss
              </button>
            </div>

            {/* Loading */}
            {state === 'loading' && (
              <div className="flex items-center gap-2 text-sm text-stone-500 py-2">
                <Loader2 size={16} className="animate-spin text-amber-500" />
                Analysing title and description…
              </div>
            )}

            {/* Error */}
            {state === 'error' && (
              <p className="text-sm text-red-600 font-medium py-1">
                ML service unavailable. Please try again later.
              </p>
            )}

            {/* Suggestions content */}
            {state === 'ready' && suggestions && (
              <div className="space-y-4">
                {/* Categories */}
                {suggestions.categories.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
                      Categories
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.categories.map((cat) => (
                        <Chip
                          key={cat}
                          label={cat}
                          confirmed={activeCategories.includes(cat)}
                          onClick={() => onToggleCategory(cat)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags */}
                {suggestions.tags.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.tags.map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          confirmed={activeTags.includes(tag)}
                          onClick={() => onToggleTag(tag)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Target audience + Time commitment */}
                <div className="flex flex-wrap items-center gap-3">
                  {suggestions.target_audience && (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                        Audience
                      </span>
                      <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200 uppercase tracking-wider">
                        {suggestions.target_audience}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                      Time
                    </span>
                    <TimeCommitmentBadge level={suggestions.time_commitment} />
                  </div>
                </div>

                {/* SDG goals */}
                {suggestions.sdg_goals.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
                      SDG Goals
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.sdg_goals.map((sdg) => (
                        <span
                          key={sdg}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${
                            SDG_COLORS[sdg] ?? 'bg-stone-100 text-stone-600 border-stone-200'
                          }`}
                        >
                          {sdg}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-4 pt-1 border-t border-amber-200/60">
                  <button
                    type="button"
                    onClick={onAddAll}
                    className="text-[11px] font-bold uppercase tracking-wider text-amber-700 hover:text-amber-900 flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCheck size={13} />
                    Add all suggestions
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

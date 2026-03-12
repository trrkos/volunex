import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Send } from 'lucide-react';
import { useAppStore } from '../../store';

interface Props {
  opportunityId: string;
  onSuccess: () => void;
}

export function ReviewForm({ opportunityId, onSuccess }: Props) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const createReview = useAppStore((s) => s.createReview);

  const submit = async () => {
    if (!rating) return;
    setLoading(true);
    try {
      const res = await createReview({ opportunityId, rating, text: text.trim() || undefined });
      if (res.ok) onSuccess();
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5"
    >
      <h3 className="text-base font-semibold text-stone-800 mb-4">Оставить отзыв</h3>

      <div className="flex gap-1 mb-4">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            className="transition-transform hover:scale-110"
          >
            <Star
              size={28}
              className={
                star <= (hover || rating) ? 'text-amber-400 fill-amber-400' : 'text-stone-300'
              }
            />
          </button>
        ))}
        {rating > 0 && (
          <span className="ml-2 text-sm text-stone-500 self-center">
            {['', 'Плохо', 'Не очень', 'Нормально', 'Хорошо', 'Отлично'][rating]}
          </span>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Расскажите о своём опыте участия..."
        rows={3}
        className="w-full text-sm text-stone-700 border border-stone-200 rounded-xl px-3 py-2.5 resize-none outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-400 transition-all"
      />

      <button
        type="button"
        onClick={submit}
        disabled={!rating || loading}
        className="mt-3 flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        <Send size={14} />
        {loading ? 'Отправляем...' : 'Отправить отзыв'}
      </button>
    </motion.div>
  );
}

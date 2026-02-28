import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, AlertCircle, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'error';

export type ToastItem = {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  createdAt: number;
  ttlMs: number;
};

type ToastState = {
  items: ToastItem[];
  push: (toast: Omit<ToastItem, 'id' | 'createdAt'>) => string;
  remove: (id: string) => void;
  clear: () => void;
};

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (toast) => {
    const id = `t_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const item: ToastItem = {
      id,
      createdAt: Date.now(),
      ...toast,
    };
    set((s) => ({ items: [...s.items, item] }));

    // auto-dismiss
    window.setTimeout(() => {
      get().remove(id);
    }, item.ttlMs);

    return id;
  },
  remove: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
  clear: () => set({ items: [] }),
}));

export const toast = {
  success(message: string, opts?: { title?: string; ttlMs?: number }) {
    useToastStore.getState().push({
      type: 'success',
      title: opts?.title,
      message,
      ttlMs: opts?.ttlMs ?? 3000,
    });
  },
  info(message: string, opts?: { title?: string; ttlMs?: number }) {
    useToastStore.getState().push({
      type: 'info',
      title: opts?.title,
      message,
      ttlMs: opts?.ttlMs ?? 3500,
    });
  },
  error(message: string, opts?: { title?: string; ttlMs?: number }) {
    useToastStore.getState().push({
      type: 'error',
      title: opts?.title,
      message,
      ttlMs: opts?.ttlMs ?? 4500,
    });
  },
};

const Icon = ({ type }: { type: ToastType }) => {
  if (type === 'success') return <CheckCircle className="text-emerald-400" size={18} />;
  if (type === 'error') return <XCircle className="text-red-400" size={18} />;
  return <AlertCircle className="text-blue-400" size={18} />;
};

export const ToastViewport = () => {
  const items = useToastStore((s) => s.items);
  const remove = useToastStore((s) => s.remove);

  return (
    <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 120 }}
            layout
            className="pointer-events-auto min-w-[300px] max-w-[420px] bg-stone-900 text-white px-5 py-4 rounded-2xl shadow-2xl border border-white/5"
          >
            <div className="flex items-start gap-3">
              <div className="pt-0.5">
                <Icon type={t.type} />
              </div>
              <div className="min-w-0 flex-1">
                {t.title && (
                  <div className="text-sm font-semibold truncate">{t.title}</div>
                )}
                <div className="text-sm text-stone-200 leading-relaxed break-words">
                  {t.message}
                </div>
              </div>
              <button
                type="button"
                aria-label="Закрыть уведомление"
                onClick={() => remove(t.id)}
                className="p-1 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};


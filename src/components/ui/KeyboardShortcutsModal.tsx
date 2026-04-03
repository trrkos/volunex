import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyBadge } from './KeyBadge';
import { useModalA11y } from '../../../components/ui/useModalA11y';

type Row = { keys: React.ReactNode; description: string };

const ROWS: Row[] = [
  {
    keys: (
      <>
        <KeyBadge>G</KeyBadge>
        <span className="mx-1 text-stone-400">→</span>
        <KeyBadge>H</KeyBadge>
      </>
    ),
    description: 'Главная',
  },
  {
    keys: (
      <>
        <KeyBadge>G</KeyBadge>
        <span className="mx-1 text-stone-400">→</span>
        <KeyBadge>O</KeyBadge>
      </>
    ),
    description: 'Каталог возможностей',
  },
  {
    keys: (
      <>
        <KeyBadge>G</KeyBadge>
        <span className="mx-1 text-stone-400">→</span>
        <KeyBadge>P</KeyBadge>
      </>
    ),
    description: 'Мой профиль',
  },
  {
    keys: (
      <>
        <KeyBadge>G</KeyBadge>
        <span className="mx-1 text-stone-400">→</span>
        <KeyBadge>M</KeyBadge>
      </>
    ),
    description: 'Сообщения',
  },
  {
    keys: (
      <>
        <KeyBadge>G</KeyBadge>
        <span className="mx-1 text-stone-400">→</span>
        <KeyBadge>L</KeyBadge>
      </>
    ),
    description: 'Таблица лидеров',
  },
  {
    keys: <KeyBadge>/</KeyBadge>,
    description: 'Фокус на поле поиска (страница умного поиска)',
  },
  {
    keys: <KeyBadge>?</KeyBadge>,
    description: 'Эта подсказка',
  },
];

const ModalLayer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useModalA11y({
    onClose,
    containerRef: panelRef,
    initialFocusRef: closeButtonRef,
  });

  return (
    <>
      <motion.button
        type="button"
        aria-hidden
        tabIndex={-1}
        className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="keyboard-shortcuts-title"
        tabIndex={-1}
        className="relative z-[1] w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-6 py-4">
          <h2 id="keyboard-shortcuts-title" className="font-serif text-xl text-stone-900">
            Keyboard Shortcuts
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            Esc
          </button>
        </div>
        <div className="max-h-[min(70vh,420px)] overflow-y-auto px-6 py-4">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-stone-100">
              {ROWS.map((row, i) => (
                <tr key={i}>
                  <td className="py-3 pr-4 align-middle whitespace-nowrap">{row.keys}</td>
                  <td className="py-3 align-middle text-stone-600">{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </>
  );
};

type Props = {
  open: boolean;
  onClose: () => void;
};

export const KeyboardShortcutsModal: React.FC<Props> = ({ open, onClose }) => {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="keyboard-shortcuts-layer"
          role="presentation"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <ModalLayer onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

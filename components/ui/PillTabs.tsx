import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

export type PillTab = { id: string; label: string };

export type PillTabsProps = {
  tabs: PillTab[];
  value: string;
  onChange: (id: string) => void;
  layoutId?: string;
  className?: string;
  /** Равномерно растянуть вкладки, без прокрутки */
  stretch?: boolean;
};

export const PillTabs: React.FC<PillTabsProps> = ({
  tabs,
  value,
  onChange,
  layoutId = 'pillTabsActive',
  className,
  stretch = false,
}) => {
  return (
    <div
      className={cn(
        'flex gap-2 bg-white p-1.5 rounded-2xl border border-stone-200 shadow-sm',
        stretch ? 'flex-1 min-w-0' : 'inline-flex max-w-full overflow-x-auto',
        className
      )}
      role="tablist"
      aria-label="Разделы"
    >
      {tabs.map((tab) => {
        const isActive = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'px-4 py-3 rounded-xl text-sm font-bold transition-all relative',
              stretch ? 'flex-1 min-w-[85px] text-center whitespace-normal break-words leading-tight' : 'whitespace-nowrap px-6',
              isActive ? 'text-stone-900' : 'text-stone-500 hover:text-stone-900'
            )}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 bg-stone-100 rounded-xl mix-blend-multiply"
                transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export type SelectOption = string | { value: string; label: React.ReactNode };

export type SelectFieldProps = {
  label?: string;
  ariaLabel?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  icon?: React.ElementType;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  optionClassName?: string;
  labelClassName?: string;
};

export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  options,
  value,
  onChange,
  icon: Icon,
  className,
  ariaLabel,
  buttonClassName,
  menuClassName,
  optionClassName,
  labelClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const normalizedOptions = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option
  );
  const activeOption = normalizedOptions.find((option) => option.value === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={cn('relative group', className)} ref={containerRef}>
      {label && (
        <label className={cn('block text-xs font-bold uppercase text-stone-400 mb-2 ml-1', labelClassName)}>
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-stone-900 transition-colors pointer-events-none"
            size={20}
          />
        )}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            'w-full text-left bg-stone-50 border border-stone-200 rounded-2xl py-4 pr-10 focus:outline-none focus:border-stone-900 transition-all text-stone-900 font-medium',
            Icon ? 'pl-12' : 'pl-6',
            buttonClassName,
            isOpen ? 'border-stone-900 ring-1 ring-stone-900 bg-white' : ''
          )}
          aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
        >
          <span className="block truncate">{activeOption?.label ?? value}</span>
          <ChevronDown
            size={20}
            className={cn(
              'absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 transition-transform duration-300',
              isOpen ? 'rotate-180 text-stone-900' : ''
            )}
          />
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 4, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={cn(
                'absolute left-0 top-full z-50 mt-1 min-w-full w-max max-w-[min(20rem,calc(100vw-2rem))] bg-white border border-stone-100 rounded-2xl shadow-2xl overflow-hidden',
                menuClassName
              )}
              role="listbox"
            >
              <div className="max-h-60 overflow-y-auto custom-scrollbar py-2">
                {normalizedOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange(option.value);
                      setIsOpen(false);
                    }}
                    className={cn(
                      'w-full text-left px-6 py-3 text-sm transition-colors flex items-center justify-between gap-3 group whitespace-nowrap',
                      value === option.value
                        ? 'bg-stone-50 text-stone-900 font-bold'
                        : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900',
                      optionClassName
                    )}
                    role="option"
                    aria-selected={value === option.value}
                  >
                    <span className="min-w-0">{option.label}</span>
                    {value === option.value && <div className="w-2 h-2 rounded-full bg-amber-500" />}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

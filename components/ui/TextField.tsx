import React from 'react';
import { cn } from '../../utils/cn';

type BaseProps = {
  label: string;
  icon?: React.ElementType;
  hint?: string;
  error?: string | null;
  containerClassName?: string;
};

type TextFieldProps = BaseProps &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>;

export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  (
    {
      label,
      icon: Icon,
      hint,
      error,
      containerClassName,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id ?? `tf_${label.toLowerCase().replace(/\s+/g, '_')}`;
    const describedBy = error ? `${inputId}_error` : hint ? `${inputId}_hint` : undefined;

    return (
      <div className={cn('mb-5', containerClassName)}>
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-stone-500 uppercase tracking-wider mb-2 ml-1"
        >
          {label}
        </label>
        <div className="relative group">
          {Icon && (
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-stone-900 transition-colors">
              <Icon size={20} />
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(
              'w-full bg-white border border-stone-200 text-stone-900 rounded-xl py-3.5 pr-4 focus:outline-none focus:border-stone-800 focus:ring-1 focus:ring-stone-800 transition-all placeholder:text-stone-300',
              Icon ? 'pl-12' : 'pl-4',
              error ? 'border-red-200 focus:border-red-500 focus:ring-red-500' : '',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <div id={`${inputId}_error`} className="mt-2 text-xs text-red-600">
            {error}
          </div>
        ) : hint ? (
          <div id={`${inputId}_hint`} className="mt-2 text-xs text-stone-400">
            {hint}
          </div>
        ) : null}
      </div>
    );
  }
);
TextField.displayName = 'TextField';

